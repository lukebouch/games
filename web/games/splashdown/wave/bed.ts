// The island and the seabed round it as a wave meets them: how high the ground is on a coarse grid, and how much it
// holds the water back.
import type { World } from '../../../engine/world.ts';
import { CELL } from './water.ts';

/**
 * How far past the map's edge the grid goes on each side, in metres: room for a wave to bend round the island and for
 * what the shore throws back to get clear.
 */
export const ROOM = 80;
/** How far down the open sea's bed is there, in metres. */
export const FLOOR = -13.6;
/** How rough the seabed and bare sand are, and land with grass, trees and houses on it. */
const SAND = 0.004;
const LAND = 0.018;

export type Bed = {
  nx: number;
  nz: number;
  /** The northwest corner. */ x0: number;
  z0: number;
  high: Float64Array;
  rough: Float64Array;
  /** The level of the sea at rest, and how deep it is in each cell then. */ sea: number;
  still: Float64Array;
};

const beds = new WeakMap<World['terrain'], Bed>();
/** Worked out once for the lie of the land, whatever stands about on it, and never changed. */
export function bedOf(w: World): Bed {
  const had = beds.get(w.terrain);
  if (had) return had;
  const sea = seaOf(w);
  const nx = (w.w + 2 * ROOM) / CELL;
  const nz = (w.d + 2 * ROOM) / CELL;
  const x0 = -w.w / 2 - ROOM;
  const z0 = -w.d / 2 - ROOM;
  const high = new Float64Array(nx * nz);
  const rough = new Float64Array(nx * nz);
  const still = new Float64Array(nx * nz);
  // Water that stands or runs above the sea is ground to it.
  const top = w.terrain.h.slice();
  for (const q of w.water) {
    if (q.y < sea + 0.2) continue;
    for (let z = Math.max(0, Math.floor(q.z0 + w.d / 2)); z < Math.min(w.d, q.z1 + w.d / 2); z++) {
      for (let x = Math.max(0, Math.floor(q.x0 + w.w / 2)); x < Math.min(w.w, q.x1 + w.w / 2); x++) {
        const c = z * w.w + x;
        if (top[c] < q.y) top[c] = q.y;
      }
    }
  }
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      let sum = 0;
      for (let b = 0; b < CELL; b++) {
        for (let a = 0; a < CELL; a++) {
          const x = i * CELL + a - ROOM;
          const z = k * CELL + b - ROOM;
          const ex = x < 0 ? -x : x >= w.w ? x - w.w + 1 : 0;
          const ez = z < 0 ? -z : z >= w.d ? z - w.d + 1 : 0;
          const off = ex > ez ? ex : ez;
          const edge = top[(z < 0 ? 0 : z >= w.d ? w.d - 1 : z) * w.w + (x < 0 ? 0 : x >= w.w ? w.w - 1 : x)];
          // Past the edge it carries on, going down to the floor of the open sea.
          sum += off >= 40 ? FLOOR : edge + ((FLOOR - edge) * off) / 40;
        }
      }
      const c = k * nx + i;
      const y = sum / (CELL * CELL);
      high[c] = y;
      rough[c] = y > sea + 1.6 ? LAND : SAND;
    }
  }
  // The sea is whatever can be reached from the edge below its level. A hollow inland is dry.
  const next = [0];
  const seen = new Uint8Array(nx * nz);
  seen[0] = 1;
  for (let c = next.pop(); c !== undefined; c = next.pop()) {
    still[c] = sea - high[c];
    const i = c % nx;
    for (const [to, on] of [
      [c - 1, i > 0],
      [c + 1, i < nx - 1],
      [c - nx, c >= nx],
      [c + nx, c < nx * nz - nx],
    ] as const) {
      if (on && !seen[to] && high[to] < sea) {
        seen[to] = 1;
        next.push(to);
      }
    }
  }
  const bed = { nx, nz, x0, z0, high, rough, sea, still };
  beds.set(w.terrain, bed);
  return bed;
}
/** The level of the sea round the island: that of the widest water there is. */
export function seaOf(w: World): number {
  let y = 0;
  let most = 0;
  for (const q of w.water) {
    const n = (q.x1 - q.x0) * (q.z1 - q.z0);
    if (n > most) {
      most = n;
      y = q.y;
    }
  }
  return y;
}
