// The hills a level raises in the country, and the rivers and lakes it cuts.
import type { Surroundings } from '../surroundings.ts';
import { localX, localZ, offCourse, type Kind, type Ready } from './features.ts';
import { noise, ridged, smooth } from './noise.ts';

export type Raise = Kind<'hill' | 'ridge' | 'mountain' | 'mesa'>;
type Round = Kind<'hill' | 'mountain'>;
export type Carve = Kind<'river' | 'lake'>;
export const raises = (f: Ready): f is Raise =>
  f.kind === 'hill' || f.kind === 'ridge' || f.kind === 'mountain' || f.kind === 'mesa';
export const carves = (f: Ready): f is Carve => f.kind === 'river' || f.kind === 'lake';

/** Land `h` high with a feature raised on it. */
export function raised(f: Raise, x: number, z: number, h: number, seed: number) {
  switch (f.kind) {
    case 'hill':
      return hill(f, x, z, h, seed);
    case 'ridge':
      return ridge(f, x, z, h, seed);
    case 'mountain':
      return mountain(f, x, z, h, seed);
    case 'mesa':
      return mesa(f, x, z, h, seed);
  }
}
function hill(f: Round, x: number, z: number, h: number, seed: number) {
  const dx = x - f.x;
  const dz = z - f.z;
  const q = (Math.sqrt(dx * dx + dz * dz) / f.r) * (0.86 + 0.28 * noise(x / 18, z / 18, seed + 6));
  return q < 1 ? h + f.h * (1 - smooth(0, 1, q)) : h;
}
function ridge(f: Kind<'ridge'>, x: number, z: number, h: number, seed: number) {
  const along = localX(f, x, z);
  const half = f.w / 2;
  const u = Math.max(0, Math.abs(along) - f.l / 2 + half) / half;
  const v = (localZ(f, x, z) + (noise(along / 30, 3, seed) - 0.5) * half * 0.7) / half;
  const q = Math.sqrt(u * u + v * v);
  return q < 1 ? h + f.h * (0.75 + 0.25 * noise(x / 22, z / 22, seed)) * (1 - smooth(0, 1, q)) : h;
}
function mountain(f: Round, x: number, z: number, h: number, seed: number) {
  const dx = x - f.x;
  const dz = z - f.z;
  const q = Math.sqrt(dx * dx + dz * dz) / f.r + (noise(x / 40, z / 40, seed + 4) - 0.5) * 0.22;
  if (q >= 1) return h;
  return Math.max(h, h * 0.4 + f.h * Math.max(0, (1 - q) ** 1.25 * (0.72 + 0.5 * ridged(x / 70, z / 70, seed + 7))));
}
/** Up in three steps. */
function mesa(f: Kind<'mesa'>, x: number, z: number, h: number, seed: number) {
  const inside = Math.min(f.w / 2 - Math.abs(localX(f, x, z)), f.d / 2 - Math.abs(localZ(f, x, z)));
  const q = inside + (noise(x / 13, z / 13, seed + 8) - 0.5) * 12;
  if (q <= -6) return h;
  return Math.max(h, f.h * (0.34 * smooth(-6, 2, q) + 0.46 * smooth(3, 6, q) + 0.2 * smooth(12, 15, q)));
}

/** Water this low has cut itself a canyon. */
const DEEP = -2;
/** The water of a map with creeks, which are shallower than rivers. */
const CREEK = -0.6;
type Ground = Pick<Surroundings, 'base' | 'water' | 'seed'>;

/** Land `h` high, `out` from the fence, with a river or a lake cut into it. */
export function carved(f: Carve, x: number, z: number, out: number, h: number, ground: Ground) {
  if (f.kind === 'lake') return lake(f, x, z, h, ground);
  if (ground.base === 'city') return offCourse(f, x, z) < f.w / 2 ? Math.min(h, ground.water - 1.6) : h;
  // As the creek pieces cut theirs, so one runs on into the other at the fence.
  const wander = out > 10 ? (noise(x / 11, z / 11, ground.seed) - 0.5) * 5 * smooth(10, 40, out) : 0;
  return Math.min(h, bank(offCourse(f, x, z) + wander, f.w / 2, ground.water));
}
/** How high the land may be at most, `q` from the middle of a river `w` wide to each side. */
function bank(q: number, w: number, water: number) {
  if (water < DEEP) {
    if (q < w) return water - 1.6;
    if (q >= w + 26) return Infinity;
    return (
      water -
      1 +
      (q - w) * 0.35 +
      smooth(w + 3, w + 5, q) * 5 +
      smooth(w + 9, w + 11, q) * 5 +
      smooth(w + 17, w + 26, q) * 30
    );
  }
  if (q < w + 0.5) return -Math.min(water === CREEK ? 1.8 : 4, 0.1 + (w + 0.5 - q) * 0.4);
  if (q < w + 60) return Math.max(0, (q - w - 3) * 0.32) + 40 * smooth(w + 30, w + 60, q);
  return Infinity;
}
function lake(f: Kind<'lake'>, x: number, z: number, h: number, { water, seed }: Ground) {
  const u = localX(f, x, z) / f.w;
  const v = localZ(f, x, z) / f.d;
  const q = ((Math.sqrt(u * u + v * v) * 2 - 1) * Math.min(f.w, f.d)) / 2 + (noise(x / 14, z / 14, seed + 1) - 0.5) * 9;
  if (q < 0) return Math.min(h, water - 0.4 - Math.min(4, -q * 0.3));
  if (q < 50) return Math.min(h, water + 0.6 + Math.max(0, q - 3) * 0.3 + 30 * smooth(28, 50, q));
  return h;
}
