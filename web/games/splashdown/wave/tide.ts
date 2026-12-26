// How a great wave stands at any tick, for whoever asks: the match, each browser guessing ahead, and whatever draws it.
// Each wave is worked out once, a little ahead of whoever is furthest on.
import { groundAt, type World } from '../../../engine/world.ts';
import type { Surface, Tide } from '../sea/surface.ts';
import { bedOf, type Bed } from './bed.ts';
import { CELL, FILM } from './water.ts';
import { EVERY, LONG, STEPS, Surge } from './wave.ts';

/**
 * How many steps back it can still be asked about, as a browser goes back to what the server last said and on from
 * there.
 */
const KEPT = 20;
/** The water after one step: how high it stands in each cell, or DRY, and which way it runs in the middle of it. */
export type Still = {
  n: number;
  level: Float32Array;
  vx: Float32Array;
  vz: Float32Array;
  /** The same of the strip of open sea along the way it goes. */ open: Float32Array;
  go: Float32Array;
};
/** Lower than any sea. */
export const DRY = -1000;
/** The surface at a spot just now, or null where it is dry. */
export type WaterAt = (x: number, z: number) => Surface | null;

export class Run {
  readonly bed: Bed;
  readonly surge: Surge;
  private readonly kept: Still[] = [];
  constructor(w: World, from: number, size: number) {
    this.bed = bedOf(w);
    this.surge = new Surge(this.bed, from, size);
    this.keep();
  }
  /** Works it out as far as a step and the one after it, or for about `ms` milliseconds. Whether it got there. */
  reach(step: number, ms = Infinity): boolean {
    const to = Math.min(step + 1, STEPS);
    if (this.surge.n >= to) return true;
    for (const until = ms === Infinity ? ms : performance.now() + ms; this.surge.n < to;) {
      this.surge.step();
      this.keep();
      if (ms !== Infinity && performance.now() > until) return this.surge.n >= to;
    }
    return true;
  }
  /** Does `share` of the work of the step after `step`, or what is left of it, so that `reach` finds it done. */
  some(step: number, share: number) {
    const { surge } = this;
    if (surge.n > step || surge.n >= STEPS) return;
    if (surge.water.ready) {
      surge.step();
      this.keep();
    } else {
      surge.water.ahead(share);
    }
  }
  private keep() {
    const {
      surge: {
        n,
        strip,
        water: { deep, east, south, awake },
      },
      bed: { nx, nz, high },
    } = this;
    const fresh = this.kept.length < KEPT;
    // What is asleep is as it was the last time this was written to.
    const all = fresh ? [0, nz, 0, nx] : awake;
    const s: Still = fresh
      ? {
          n,
          level: new Float32Array(nx * nz),
          vx: new Float32Array(nx * nz),
          vz: new Float32Array(nx * nz),
          open: new Float32Array(LONG),
          go: new Float32Array(LONG),
        }
      : this.kept.shift()!;
    s.n = n;
    this.kept.push(s);
    for (let i = 0; i < LONG; i++) {
      s.open[i] = strip.bed[i] + strip.deep[i];
      s.go[i] = (strip.east[i] + strip.east[i + 1]) / 2;
    }
    for (let b = 0; b < all.length; b += 4) {
      for (let k = all[b]; k < all[b + 1]; k++) {
        for (let i = all[b + 2]; i < all[b + 3]; i++) {
          const c = k * nx + i;
          const d = deep[c];
          if (d <= FILM * 5) {
            if (s.level[c] !== DRY) {
              s.level[c] = DRY;
              s.vx[c] = s.vz[c] = 0;
            }
            continue;
          }
          const f = c + k;
          s.level[c] = high[c] + d;
          s.vx[c] = (east[f] + east[f + 1]) / 2;
          s.vz[c] = (south[c] + south[c + nx]) / 2;
        }
      }
    }
  }
  /** As it was after a step, or null if that is too long ago or not worked out yet. */
  after(step: number): Still | null {
    return this.kept[step - this.kept[0].n] ?? null;
  }
}

/** By the lie of the land, which is one and the same however many matches put things of their own on it. */
const runs = new WeakMap<World['terrain'], Map<number, Run>>();
/** How many waves are kept at once, one for each match going on here. */
const MOST = 12;
export function runOf(
  w: World,
  { id, from, size }: Tide,
  /** Begun already, by whoever saw it coming. */ begun?: Run,
): Run {
  let all = runs.get(w.terrain);
  if (!all) runs.set(w.terrain, (all = new Map()));
  let r = all.get(id);
  if (!r) {
    all.set(id, (r = begun ?? new Run(w, from, size)));
    if (all.size > MOST) all.delete(all.keys().next().value!);
  }
  return r;
}
/** It is over, and can be let go. */
export function forget(w: World, id: number) {
  runs.get(w.terrain)?.delete(id);
}

/** What the four cells round a spot say, those that are dry having no say. */
export function sample(b: Bed, s: Still, x: number, z: number): Surface | null {
  const p = (x - b.x0) / CELL - 0.5;
  const q = (z - b.z0) / CELL - 0.5;
  const i = Math.floor(p);
  const k = Math.floor(q);
  const u = p - i;
  const v = q - k;
  if (i < 0 || k < 0 || i >= b.nx - 1 || k >= b.nz - 1) return null;
  let y = 0;
  let vx = 0;
  let vz = 0;
  let of = 0;
  for (let n = 0; n < 4; n++) {
    const a = n & 1;
    const e = n >> 1;
    const c = (k + e) * b.nx + i + a;
    const l = s.level[c];
    if (l === DRY) continue;
    const share = (a ? u : 1 - u) * (e ? v : 1 - v);
    y += l * share;
    vx += s.vx[c] * share;
    vz += s.vz[c] * share;
    of += share;
  }
  return of < 0.001 ? null : { y: y / of, vx: vx / of, vz: vz / of };
}
/**
 * How high the water stands in the cell a spot is in after a step, for balls, eyes and ears, which are many and needn't
 * have it any finer.
 */
export const surgeOf =
  (b: Bed, s: Still | null) =>
  (x: number, z: number): number | null | undefined => {
    const i = Math.floor((x - b.x0) / CELL);
    const k = Math.floor((z - b.z0) / CELL);
    if (!s || i < 0 || k < 0 || i >= b.nx || k >= b.nz) return undefined;
    const l = s.level[k * b.nx + i];
    return l === DRY ? null : l;
  };
/** Whether the great wave has actually reached or disturbed the water within a cell of `x`, `z`. */
export function stirred(w: World, tide: Tide, x: number, z: number): boolean {
  const r = runOf(w, tide);
  const s = r.after(Math.min(STEPS - 1, Math.floor(tide.t / EVERY)));
  if (!s) return true;
  const b = r.bed;
  const i = Math.floor((x - b.x0) / CELL);
  const k = Math.floor((z - b.z0) / CELL);
  const { nx, nz, sea, still } = b;
  const { level, vx, vz } = s;
  for (let n = 0; n < 5; n++) {
    const ci = i + (n === 1 ? 1 : n === 2 ? -1 : 0);
    const ck = k + (n === 3 ? 1 : n === 4 ? -1 : 0);
    if (ci < 0 || ck < 0 || ci >= nx || ck >= nz) continue;
    const c = ck * nx + ci;
    const l = level[c];
    if (l !== DRY && (still[c] <= 0 || Math.abs(l - sea) > 0.005 || vx[c] !== 0 || vz[c] !== 0)) return true;
  }
  return false;
}
/** How many steps whoever asks may have to wait for, a millisecond or so each. */
const WAIT = 4;
/**
 * The surface at `x`, `z` while there is a wave: null where it is dry. For someone who joined halfway, `undefined`
 * until whatever draws it has caught up.
 */
export function tideAt(w: World, x: number, z: number, tide: Tide): Surface | null | undefined {
  const r = runOf(w, tide);
  const step = Math.min(STEPS - 1, Math.floor(tide.t / EVERY));
  const at = r.surge.n;
  if (at <= step && at > step - WAIT) r.reach(step);
  const a = r.after(step);
  const b = r.after(step + 1);
  if (!a || !b) return undefined;
  const p = sample(r.bed, a, x, z);
  const q = sample(r.bed, b, x, z);
  if (!p && !q) return null;
  const f = Math.min(1, tide.t / EVERY - step);
  const g = groundAt(w, x, z);
  // It comes up out of the ground and sinks into it, rather than being there all at once.
  const from = p ?? { y: g, vx: q!.vx, vz: q!.vz };
  const to = q ?? { y: g, vx: p!.vx, vz: p!.vz };
  const y = from.y + (to.y - from.y) * f;
  return y <= g ? null : { y, vx: from.vx + (to.vx - from.vx) * f, vz: from.vz + (to.vz - from.vz) * f };
}
