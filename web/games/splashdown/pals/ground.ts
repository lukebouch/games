// The ground as a small animal finds it under its feet: how high it is to stand on, or to swim at, and whether there is
// a way straight over it.
import { cast, type World } from '../../../engine/world.ts';
import { seaAt, type Tide } from '../sea/surface.ts';
import { cellAt, landOf } from '../wildlife/land.ts';
import type { Kind } from './kinds.ts';
import type { Pal } from './pal.ts';

/** The highest step it takes, and the furthest down it just hops, in metres. */
export const STEP = 0.62;
const DROP = 1.4;
/** Water further down than that is nothing to jump to, and nor is any so far over its head, in metres. */
const DEEP_DOWN = 6;
const OVERHEAD = 2.6;
/** Where there is no water at all, as a height. */
const NO_WATER = -1000;
/** How far apart it looks at the ground on its way, in metres. */
const STRIDE = 0.3;

/**
 * What `tread` found besides how high the floor is: how deep the water is there, and whether it is afloat in that. It
 * is filled in over and over, as it is asked for several times by each of them every tick.
 */
export const found = { wet: 0, swims: false };

/**
 * How high its feet are there, from about `y`, on whatever is under them or afloat, or NaN where there is no room or
 * nothing to stand on.
 */
export function tread(w: World, kind: Kind, x: number, z: number, y: number, tide?: Tide): number {
  const hit = cast(w, x, y + STEP, z, 0, -1, 0, STEP + DROP);
  const land = landOf(w);
  const cell = cellAt(land, x, z);
  const top = waterAt(w, x, z, tide, cell < 0 ? NO_WATER : land.water[cell]);
  const floats = kind.float ?? kind.hip * 1.15;
  found.wet = 0;
  found.swims = false;
  if (cell < 0 || (hit && hit.dist < 1e-6)) return NaN;
  const floor = hit ? hit.y : -Infinity;
  if (top > floor + 0.02 && top < y + OVERHEAD && top > y - DEEP_DOWN) {
    found.wet = Math.min(top - floor, floats);
    if (top - floats > floor) {
      found.swims = true;
      return top - floats;
    }
  }
  return hit ? floor : NaN;
}
const waterAt = (w: World, x: number, z: number, tide: Tide | undefined, atRest: number) =>
  tide ? (seaAt(w, x, z, tide)?.y ?? NO_WATER) : atRest;

/** Whether it is of a kind that keeps out of the water. */
export const hatesWater = (p: Pal) => p.kind.float === undefined;

/** Whether it can go straight there, on foot, or in the water for one that swims, from where it is. */
export function clear(w: World, p: Pal, x: number, z: number, tide?: Tide): boolean {
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  const n = Math.ceil(d / STRIDE);
  const dry = hatesWater(p) && !p.swims;
  let y = p.y;
  for (let i = 1; i <= n; i++) {
    const next = tread(w, p.kind, p.x + (dx * i) / n, p.z + (dz * i) / n, y, tide);
    if (!(Math.abs(next - y) <= STEP) || (found.swims && dry)) return false;
    // Nor through anything thinner than that.
    if (i % 2 === 0 || i === n) {
      const back = i === n && n % 2 ? 1 : Math.min(2, i);
      const ax = p.x + (dx * (i - back)) / n;
      const az = p.z + (dz * (i - back)) / n;
      const l = (d * back) / n;
      const h = l > 0 ? cast(w, ax, Math.max(y, next) + 0.3, az, dx / d, 0, dz / d, l) : null;
      if (h && h.box >= -1 && h.dist < l - 0.02) return false;
    }
    y = next;
  }
  return true;
}
