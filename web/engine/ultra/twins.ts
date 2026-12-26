// Ultra's twin of each of the field's materials, made the first time it is drawn. The WebGL materials say what they are
// in
// `userData.ultra` (a recipe), so the WebGL presets never load any of this.
import { Material, type MeshLambertMaterial, type NodeMaterial } from 'three/webgpu';
import type { Ctx, Maker, Recipe } from './context.ts';
import { dayStatic, litMaterial, nightStatic } from './field.ts';
import { skyMaterial } from './sky.ts';
import { makers as water } from './water.ts';
import { makers as props } from './props.ts';
import { makers as night } from './night.ts';
import { makers as outdoors } from './outdoors.ts';
import { makers as far } from './far.ts';

const makers: Record<string, Maker> = {
  day: (_, r, c) => dayStatic(c, r.opts as Parameters<typeof dayStatic>[1]),
  night: (_, r, c) => nightStatic(c, r.opts as Parameters<typeof nightStatic>[1]),
  lit: (m, r, c) => litMaterial(c.lights, litOptions(m as MeshLambertMaterial, r)),
  sky: (_, r, c) => skyMaterial(r as unknown as Parameters<typeof skyMaterial>[0], c),
  ...water,
  ...props,
  ...night,
  ...outdoors,
  ...far,
};

/** The options of a Lambert material that `litMaterial` follows. */
export function litOptions(m: MeshLambertMaterial, r: Recipe) {
  return {
    bounce: !!r.bounce,
    fog: m.fog,
    transparent: m.transparent,
    opacity: m.opacity,
    depthWrite: m.depthWrite,
    vertexColors: m.vertexColors,
    polygonOffset: m.polygonOffset ? ([m.polygonOffsetFactor, m.polygonOffsetUnits] as [number, number]) : undefined,
  };
}

/** Copies what three's materials share: blending, sides, depth and colour. */
function alike(twin: NodeMaterial, m: Material) {
  twin.side = m.side;
  twin.blending = m.blending;
  twin.depthTest = m.depthTest;
  twin.depthWrite = m.depthWrite;
  twin.transparent = m.transparent;
  twin.opacity = m.opacity;
  twin.visible = m.visible;
  twin.colorWrite = m.colorWrite;
  twin.polygonOffset = m.polygonOffset;
  twin.polygonOffsetFactor = m.polygonOffsetFactor;
  twin.polygonOffsetUnits = m.polygonOffsetUnits;
  const c = (m as MeshLambertMaterial).color;
  const tc = (twin as unknown as MeshLambertMaterial).color;
  if (c && tc) tc.copy(c);
}

/** Twins live as long as the material, or the map when they read the map. */
const twins = new WeakMap<Material, NodeMaterial>();
const plain = Material.prototype.onBeforeCompile;

/**
 * Ultra's twin of `m`; `m` itself if three can draw it as it is; null to leave it out; undefined if Ultra has none yet.
 */
export function twinOf(m: Material, ctx: Ctx): Material | null | undefined {
  const known = twins.get(m);
  if (known) {
    sync(known, m);
    return known;
  }
  const r = m.userData.ultra as Recipe | undefined;
  if (!r) return m.onBeforeCompile === plain && !(m as { isShaderMaterial?: boolean }).isShaderMaterial ? m : undefined;
  if (r.kind === 'hide') return null;
  // Only WebGL has anything to add to it, for under water, which Ultra leaves to WebGL.
  if (r.kind === 'plain') return m;
  const make = makers[r.kind];
  if (!make) return undefined;
  const twin = make(m, r, ctx);
  alike(twin, m);
  twins.set(m, twin);
  const drop = () => {
    twins.delete(m);
    twin.dispose();
    m.removeEventListener('dispose', drop);
  };
  m.addEventListener('dispose', drop);
  ctx.place?.dispose.push(drop);
  return twin;
}

/** Some of the field's materials change as it plays: fades, and colours set by vision. */
function sync(twin: NodeMaterial, m: Material) {
  twin.opacity = m.opacity;
  twin.visible = m.visible;
  const c = (m as MeshLambertMaterial).color;
  const tc = (twin as unknown as MeshLambertMaterial).color;
  if (c && tc && !tc.equals(c)) tc.copy(c);
}
