// The island and the seabed round it as a wave meets them: how high the ground is on a coarse grid, and how much it
// holds the water back.
import type { World } from '../../../engine/world.ts';
import { CELL } from './water.ts';

/**
 * How far past the map's edge the grid goes on each side, in metres: room for a wave to bend round the island and for
 * what the shore throws back to get clear.
 */
const ROOM = 80;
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

/** How far past the map's edge the ground takes to go down to the floor of the open sea, in metres. */
const GOES_DOWN = 40;

const beds = new WeakMap<World['terrain'], Bed>();
/** Worked out once for the lie of the land, whatever stands about on it, and never changed. */
export function bedOf(w: World): Bed {
  const had = beds.get(w.terrain);
  if (had) return had;
  // Forecasts can start during low tide. Cache the island at rest, even on that first visit.
  const stillWorld = w.under ?? w;
  const sea = seaOf(stillWorld);
  const nx = (w.w + 2 * ROOM) / CELL;
  const nz = (w.d + 2 * ROOM) / CELL;
  const high = new Float64Array(nx * nz);
  const rough = new Float64Array(nx * nz);
  const top = withWaters(stillWorld, sea);
  for (let k = 0; k < nz; k++) {
    for (let i = 0; i < nx; i++) {
      let sum = 0;
      for (let b = 0; b < CELL; b++) {
        for (let a = 0; a < CELL; a++) sum += heightAt(w, top, i * CELL + a - ROOM, k * CELL + b - ROOM);
      }
      const c = k * nx + i;
      const y = sum / (CELL * CELL);
      high[c] = y;
      rough[c] = y > sea + 1.6 ? LAND : SAND;
    }
  }
  const still = seaOver(high, nx, nz, sea);
  const bed = { nx, nz, x0: -w.w / 2 - ROOM, z0: -w.d / 2 - ROOM, high, rough, sea, still };
  beds.set(w.terrain, bed);
  return bed;
}
/** How high every square metre of the map is, where water that stands or runs above the sea is ground to it. */
function withWaters(w: World, sea: number) {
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
  return top;
}
/** The same `x` and `z` metres from the map's corner. Past its edge the ground carries on, going down to FLOOR. */
function heightAt(w: World, top: ArrayLike<number>, x: number, z: number) {
  const nearX = Math.max(0, Math.min(w.w - 1, x));
  const nearZ = Math.max(0, Math.min(w.d - 1, z));
  const off = Math.max(Math.abs(x - nearX), Math.abs(z - nearZ));
  if (off >= GOES_DOWN) return FLOOR;
  const edge = top[nearZ * w.w + nearX];
  return edge + ((FLOOR - edge) * off) / GOES_DOWN;
}
/** How deep the sea is in each cell: it is whatever can be reached from the edge below its level. A hollow inland is dry. */
function seaOver(high: Float64Array, nx: number, nz: number, sea: number) {
  const still = new Float64Array(nx * nz);
  const seen = new Uint8Array(nx * nz);
  const next = [0];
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
  return still;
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
