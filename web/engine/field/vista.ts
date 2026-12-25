// The country beyond the fence, as meshes. Only the nearest of it is in the sun's shadows.
import { BufferAttribute, BufferGeometry, type Color, Mesh } from 'three';
import type { Scene as Shot } from '../bake.ts';
import { farMeshes } from '../far/look.ts';
import { type DayBake, shape } from '../patches.ts';
import type { Parts } from './parts.ts';
import type { Wardrobe } from './wardrobe.ts';
import type { Waters } from './waters.ts';

type Vista = Shot['vista'];

/** One flat sheet of water, with none of what the finer water inside the fence says of its shores. */
function openWater({ pos, idx }: NonNullable<Vista['water']>) {
  const n = pos.length / 3;
  const g = new BufferGeometry();
  const normal = new Int8Array(n * 4);
  const light = new Uint8Array(n * 4);
  g.setAttribute('shallows', new BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('channel', new BufferAttribute(new Uint8Array(n * 4), 4));
  for (let i = 0; i < n; i++) {
    normal[i * 4 + 1] = 127;
    light[i * 4 + 3] = 255;
  }
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 4, true));
  g.setAttribute('light', new BufferAttribute(light, 4, true));
  g.setIndex(new BufferAttribute(n <= 65535 ? new Uint16Array(idx) : idx, 1));
  return g;
}

/** Builds it a piece at a time, and stops after each. `reach` is how far the sun casts shadows, in metres. */
export function* buildVista(
  v: Vista,
  parts: Parts,
  {
    wardrobe,
    waters,
    sky,
    reach,
    day,
  }: { wardrobe: Wardrobe; waters: Waters; sky: Color; reach: number; day?: DayBake },
) {
  const dayNear = day && { ...day, bounce: false, shadows: true };
  const dayFar = day && { ...day, bounce: false, shadows: false };
  const nearCut = { field: false, shadows: true };
  const farCut = { field: false, shadows: false };
  const nearFull = wardrobe.full(nearCut);
  const farFull = wardrobe.full(farCut);
  const near = { full: nearFull, low: wardrobe.low(nearCut) };
  const far = { full: farFull, low: wardrobe.low(farCut) };

  const add = (g: BufferGeometry, inShadow: boolean, ring: Mesh[]) => {
    const m = new Mesh(g, inShadow ? nearFull : farFull);
    if (inShadow) wardrobe.vistaNear = near;
    else wardrobe.vistaFar = far;
    m.receiveShadow = inShadow;
    m.renderOrder = 1;
    parts.extras.push(m);
    parts.inHaze.push(m);
    ring.push(m);
  };
  const within = ({ min, max }: NonNullable<BufferGeometry['boundingBox']>) =>
    min.x <= reach && max.x >= -reach && min.z <= reach && max.z >= -reach;

  for (const [i, part] of v.parts.entries()) {
    const g = shape(part, v.near === undefined || i < v.near ? dayNear : dayFar);
    const inShadow = v.near === undefined ? within(g.boundingBox!) : i < v.near;
    const farther = i < (v.mid ?? v.parts.length) ? parts.vistaMid : parts.vistaFar;
    add(g, inShadow, inShadow ? parts.vistaNear : farther);
    yield;
  }
  for (const part of v.trees ?? []) {
    add(shape(part, dayFar), false, parts.vistaTrees);
    yield;
  }
  if (v.water) {
    const m = new Mesh(openWater(v.water), waters.plain);
    m.renderOrder = 1;
    parts.extras.push(m);
    waters.beyond(m, !!v.far);
  }
  if (v.far) parts.extras.push(...farMeshes(v.far, sky));
}
