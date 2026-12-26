// Looks ahead at one great wave, before it comes: how high it will stand everywhere it gets to and when it gets there,
// and which of the sea bed it lays bare first. For the map, for robots, and for what is left lying out there.
import type { World } from '../../../engine/world.ts';
import { bedOf, type Bed } from './bed.ts';
import { CELL, FILM } from './water.ts';
import { Surge } from './wave.ts';

/** Steps looked at. Nothing gets any higher after that. */
const LOOKS = 900;
/** How deep water on land has to be to matter, in metres. */
const MATTERS = 0.25;

export class Scout {
  readonly bed: Bed;
  /**
   * The highest it stands in each cell that is dry land otherwise, or -Infinity where it never gets, and the first step
   * it is there.
   */
  readonly top: Float32Array;
  readonly when: Int16Array;
  /** For how many steps each cell of the sea bed lies bare, and from which. */
  readonly bare: Int16Array;
  readonly from: Int16Array;
  private surge: Surge | null;
  constructor(w: World, from: number, size: number) {
    const b = (this.bed = bedOf(w));
    const n = b.nx * b.nz;
    this.surge = new Surge(b, from, size);
    this.top = new Float32Array(n).fill(-Infinity);
    this.when = new Int16Array(n).fill(-1);
    this.bare = new Int16Array(n);
    this.from = new Int16Array(n).fill(-1);
  }
  get done() {
    return !this.surge || this.surge.n >= LOOKS;
  }
  /** Goes on by so many steps, or for about `ms` milliseconds if that is less. Whether it is done. */
  go(steps: number, ms = Infinity) {
    const surge = this.surge;
    if (!surge) return true;
    const {
      bed: { nx, high, still },
      top,
      when,
      bare,
      from,
    } = this;
    const until = ms === Infinity ? ms : performance.now() + ms;
    for (let i = 0; i < steps && surge.n < LOOKS; i++) {
      surge.step();
      const {
        water: { deep, awake },
        n,
      } = surge;
      for (let b = 0; b < awake.length; b += 4) {
        for (let k = awake[b]; k < awake[b + 1]; k++) {
          for (let c = k * nx + awake[b + 2], to = k * nx + awake[b + 3]; c < to; c++) {
            const d = deep[c];
            if (d <= FILM * 5) {
              if (still[c] > 0.3) {
                bare[c]++;
                if (from[c] < 0) from[c] = n;
              }
              continue;
            }
            if (d < MATTERS || still[c] > 0) continue;
            const h = high[c] + d;
            if (h > top[c]) top[c] = h;
            if (when[c] < 0) when[c] = n;
          }
        }
      }
      if (ms !== Infinity && performance.now() > until) break;
    }
    if (surge.n >= LOOKS) this.surge = null;
    return this.done;
  }
  /** Goes on by `share` of a step, or by what is left of one. Whether it is done. */
  some(share: number) {
    if (this.done) return true;
    if (this.surge!.water.ready) return this.go(1);
    this.surge!.water.ahead(share);
    return false;
  }
  /** Which cell a spot is in, or -1 off the grid. */
  cell(x: number, z: number) {
    const { nx, nz, x0, z0 } = this.bed;
    const i = Math.floor((x - x0) / CELL);
    const k = Math.floor((z - z0) / CELL);
    return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : k * nx + i;
  }
  /** Whether it gets to feet there, or within a few steps of them. */
  reaches(x: number, y: number, z: number) {
    for (let n = 0; n < 5; n++) {
      const c = this.cell(x + (n === 1 ? CELL : n === 2 ? -CELL : 0), z + (n === 3 ? CELL : n === 4 ? -CELL : 0));
      if (c >= 0 && this.top[c] > y + MATTERS) return true;
    }
    return false;
  }
}

const scouts = new WeakMap<Bed, Map<string, Scout>>();
const MOST_SCOUTS = 32;
/**
 * Reuses a cached Scout for the same bed, direction and size once built, so repeat waves skip the 900-step look-ahead.
 */
export function scoutOf(w: World, from: number, size: number): Scout {
  const b = bedOf(w);
  const key = `${from}:${size}`;
  let all = scouts.get(b);
  if (!all) scouts.set(b, (all = new Map()));
  let s = all.get(key);
  if (!s) {
    all.set(key, (s = new Scout(w, from, size)));
    if (all.size > MOST_SCOUTS) all.delete(all.keys().next().value!);
  }
  return s;
}

/** Somewhere along the shore, and which of WAYS a wave has to go to come straight in at it. */
export type Shore = { x: number; z: number; open: number };
const shores = new WeakMap<Bed, Shore[]>();
/** The shore all round the island. `ways` is WAYS. */
export function shoreOf(b: Bed, ways: readonly (readonly [number, number])[]): Shore[] {
  let all = shores.get(b);
  if (all) return all;
  shores.set(b, (all = []));
  const { nx, nz, x0, z0, high, sea, still } = b;
  for (let k = 1; k < nz - 1; k++) {
    for (let i = 1; i < nx - 1; i++) {
      const c = k * nx + i;
      if (
        still[c] > 0 ||
        high[c] > sea + 6 ||
        !(still[c - 1] > 0 || still[c + 1] > 0 || still[c - nx] > 0 || still[c + nx] > 0)
      )
        continue;
      let open = 0;
      ways.forEach(([dx, dz], n) => {
        const l = Math.sqrt(dx * dx + dz * dz);
        for (let s = 2; s < 45; s++) {
          const p = Math.round(i - (dx / l) * s);
          const q = Math.round(k - (dz / l) * s);
          if (p < 0 || q < 0 || p >= nx || q >= nz) break;
          if (still[q * nx + p] <= 0) return;
        }
        open |= 1 << n;
      });
      if (open) all.push({ x: x0 + (i + 0.5) * CELL, z: z0 + (k + 0.5) * CELL, open });
    }
  }
  return all;
}
