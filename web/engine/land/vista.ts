// The country beyond the fence, as meshes. It is all blocks, in rings whose blocks get bigger with distance: one metre
// along the fence, sixteen at the horizon.
import { rgb } from '../../kit/three/color.ts';
import type { Baked, Motion, Moving } from '../bake/model.ts';
import { during } from '../../kit/steps.ts';
import { farOf } from '../far/far.ts';
import type { Far } from '../far/sheet.ts';
import { C, spin } from '../kit.ts';
import type { World } from '../world.ts';
import { boxesOf } from './build.ts';
import { Coarse } from './coarse.ts';
import { countryOf, type Country } from './country.ts';
import type { Ready } from './features.ts';
import { LandMesh } from './mesh.ts';
import { Ring, type Setting } from './ring.ts';
import { Sheets } from './sheets.ts';
import { middleOf, plantTrees } from './trees.ts';

/**
 * The country as meshes that can be left undrawn when out of sight, and its water. `near` is how many leading parts lie
 * inside shadow reach, `mid` includes the middle ring (within 190 m).
 */
export type Vista = {
  parts: Baked[];
  moving: Moving[];
  near?: number;
  mid?: number;
  trees?: Baked[];
  water: { pos: Float32Array; idx: Uint32Array } | null;
  /** What is out at sea beyond it all. */
  far?: Far[];
};

/** How far round the field each size of block goes, beyond the one before. */
type Rings = [size: number, more: number][];
const RINGS: Rings = [
  [2, 48],
  [4, 112],
  [8, 256],
  [16, 512],
];
const QUICK_RINGS: Rings = [
  [2, 32],
  [4, 64],
  [8, 160],
  [16, 384],
];
/** How far off the horizon is, and where there is something out at sea. */
const EDGE = 2400;
const FAR_EDGE = 9000;

/** The last few, so that a map played again costs nothing. */
const kept: { key: string; vista: Vista }[] = [];
const KEEP = 3;

/**
 * Yields how far along it is, 0 to 1. With a finite `bound`, how far from the middle the camera gets, it is a quicker
 * job: what faces away from there is left out, and the distance is plainer.
 */
export function* vistaOf(w: World, bound = Infinity): Generator<number, Vista> {
  const country = countryOf(w);
  if (!country) return { parts: [], moving: [], water: null };
  const { ground, features } = country;
  const quick = bound < Infinity;
  const key = JSON.stringify([
    w.w,
    w.d,
    w.sun,
    w.backdrop.ground,
    ground,
    features,
    country.openSea,
    quick ? bound : 0,
  ]);
  const had = kept.find(k => k.key === key);
  if (had) return had.vista;

  const rings = quick ? QUICK_RINGS : RINGS;
  const reach = rings.reduce((sum, [, more]) => sum + more, 0);
  // Every ring but the first begins on the grid of the biggest blocks. A quick one's begins nearer the fence.
  const from = (half: number, grid: number) => Math.ceil((half + 4) / grid) * grid;
  let outX = from(w.w / 2, 16);
  let outZ = from(w.d / 2, 16);
  const coarse = new Coarse(country, w.sun, outX + reach, outZ + reach, quick);
  yield 0.25;
  const sheets = new Sheets(country, quick);
  const set: Setting = { world: w, country, coarse, sheets, bound, quick };
  let inX = quick ? from(w.w / 2, 4) : outX;
  let inZ = quick ? from(w.d / 2, 4) : outZ;
  new Ring(set, { size: 1, inX: w.w / 2, inZ: w.d / 2, outX: inX, outZ: inZ }).draw();
  let done = 0.4;
  yield done;
  for (const [size, more] of rings) {
    outX += more;
    outZ += more;
    new Ring(set, { size, inX, inZ, outX, outZ }).draw();
    inX = outX;
    inZ = outZ;
    done += 0.12;
    yield done;
  }
  drawHorizon(set, outX, outZ);
  plantTrees(set);
  yield 0.9;
  const moving = drawBuildings(set);
  const far = ground.far && (yield* during(0.95, farOf(ground, w.sun)));
  const vista: Vista = { ...sheets.done(), moving, ...(far ? { far } : {}) };
  kept.push({ key, vista });
  if (kept.length > KEEP) kept.shift();
  return vista;
}

/** On to the horizon, where it is all haze. Each side in its own outer wedge, so near ones stay tightly bounded. */
function drawHorizon({ country: { ground }, sheets }: Setting, inX: number, inZ: number) {
  const sea = ground.base === 'coast';
  const y = sea ? ground.water - 4 : 0;
  const colour = rgb(sea ? ground.shore : (ground.floor ?? C.grass));
  const edge = ground.far ? FAR_EDGE : EDGE;
  for (const [x0, z0, x1, z1] of [
    [-edge, -edge, edge, -inZ],
    [-edge, inZ, edge, edge],
    [-edge, -inZ, -inX, inZ],
    [inX, -inZ, edge, inZ],
  ]) {
    if (y < ground.water) sheets.flood(x0, z0, x1, z1);
    else sheets.outermost((x0 + x1) / 2, (z0 + z1) / 2).top(x0, z0, x1, z1, y, colour);
  }
}

/** All that is built, and apart from it what of that moves. */
function drawBuildings({ country, sheets, bound }: Setting): Moving[] {
  const { water, models } = country.ground;
  const moving = new Map<Motion, LandMesh>();
  for (const f of country.features) {
    const base = baseOf(country, f);
    const sheet = sheets.at(f.x, f.z);
    const ground = (x: number, z: number) => {
      const [dx, dz] = spin(x, z, f.turn);
      return Math.max(groundAt(country, f.x + dx, f.z + dz), water) - base;
    };
    for (const b of boxesOf(f, models, base, ground)) {
      const [x, z] = spin(b.x, b.z, f.turn);
      const [w, d] = f.turn % 2 ? [b.d, b.w] : [b.w, b.d];
      let mesh = sheet;
      if (b.motion) {
        mesh = moving.get(b.motion) ?? new LandMesh();
        moving.set(b.motion, mesh);
      }
      const y = base + b.y;
      const under = b.y > 0.05 && y > water;
      const box = { w, h: b.h, d, x: f.x + x, y, z: f.z + z, glow: b.glow };
      mesh.box(box, rgb(b.c), under, b.motion ? Infinity : bound);
    }
  }
  return Array.from(moving, ([motion, mesh]) => ({ ...mesh.done(), motion }));
}
/** How high a feature's own ground is: the land's, the water's, or that of the map. */
function baseOf(country: Country, f: Ready) {
  const { water } = country.ground;
  switch (f.kind === 'landmark' ? f.anchor : ANCHORS[f.kind]) {
    case 'water':
      return water;
    case 'level':
      return 0;
    default:
      return Math.max(groundAt(country, f.x, f.z), water);
  }
}
const ANCHORS: Partial<Record<Ready['kind'], 'water' | 'level'>> = {
  boat: 'water',
  pier: 'water',
  viaduct: 'level',
  bridge: 'level',
  train: 'level',
};
/** How high the block there stands, by the size of block that far out. */
function groundAt(country: Country, x: number, z: number) {
  const size = sizeAt(country.out(x, z));
  return country.block(middleOf(x, size), middleOf(z, size), size);
}
function sizeAt(out: number) {
  if (out < 14) return 1;
  if (out < 60) return 2;
  if (out < 160) return 4;
  return out < 420 ? 8 : 16;
}
