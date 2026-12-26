// The way out of deep water from every metre of it, worked out once for a map: from wherever robots can climb out, back
// over all the water that leads there.
import { fits } from '../../../engine/body.ts';
import { AFLOAT, type World } from '../../../engine/world.ts';
import { nodeAt, type Guide } from '../../../engine/nav.ts';
import { SPEC, isBoat } from '../fleet/craft.ts';
import type { Craft } from '../fleet/drive.ts';
import { REACH } from './swim.ts';

/**
 * `next` is the metre to swim to from each, itself where they can get out, and -1 where there is no way. `out` is what
 * to make for there. `low` is the same for whoever is beneath a dock, out into the open again. `shoal` is where they
 * can stand, but the bank is more than a step up, so that they climb out as from the deep.
 */
export type Ashore = {
  next: Int32Array;
  low: Int32Array;
  shoal: Uint8Array;
  out: Map<number, readonly [x: number, z: number]>;
};
/**
 * How far down whoever is beneath a dock keeps, in metres from the surface to their feet: clear of the boards along its
 * edges, which hang lower than the rest of it.
 */
export const BELOW = 1.95;
/** The number of the metre that a spot is in, or -1 off the field. */
export const cellOf = (w: World, x: number, z: number): number => {
  const i = Math.floor(x + w.w / 2);
  const k = Math.floor(z + w.d / 2);
  return i < 0 || k < 0 || i >= w.w || k >= w.d ? -1 : k * w.w + i;
};
/** The middle of a metre. */
export const middleOf = (w: World, c: number): { x: number; z: number } => ({
  x: (c % w.w) + 0.5 - w.w / 2,
  z: Math.floor(c / w.w) + 0.5 - w.d / 2,
});
export const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** Only onto places that robots can go on from, by `guide`. */
export const chart = (w: World, guide: Guide): Ashore => new Chart(w, guide).made();

class Chart {
  private readonly w: World;
  private readonly guide: Guide;
  private readonly next: Int32Array;
  private readonly low: Int32Array;
  private readonly shoal: Uint8Array;
  private readonly out: Ashore['out'] = new Map();
  /** The metres that are swum over at the surface, and those only beneath something. */
  private readonly open: Uint8Array;
  private readonly under: Uint8Array;
  /** Those reached so far, to go on from. */
  private queue: number[] = [];

  constructor(w: World, guide: Guide) {
    const n = w.w * w.d;
    this.w = w;
    this.guide = guide;
    this.next = new Int32Array(n).fill(-1);
    this.low = new Int32Array(n).fill(-1);
    this.shoal = new Uint8Array(n);
    this.open = new Uint8Array(n);
    this.under = new Uint8Array(n);
  }

  made(): Ashore {
    const { next, low, shoal, out } = this;
    this.markWater();
    this.markShoals();
    this.markBoats();
    this.startFromShores();
    this.startFromLadders();
    this.spread(this.open, next);
    this.startFromDocks();
    this.spread(this.under, low);
    return { next, low, shoal, out };
  }

  private markWater() {
    const { w } = this;
    for (const q of w.deeps ?? []) {
      for (let z = Math.max(q.z0, -w.d / 2); z < Math.min(q.z1, w.d / 2); z++) {
        for (let x = Math.max(q.x0, -w.w / 2); x < Math.min(q.x1, w.w / 2); x++) this.markMetre(cellOf(w, x, z), q.y);
      }
    }
  }
  /** `y` is how high the sea stands there. */
  private markMetre(c: number, y: number) {
    const { w } = this;
    const { h } = w.terrain;
    const { start } = w.grid;
    if (h[c] >= y - AFLOAT) return;
    const { x, z } = middleOf(w, c);
    if (start[c] === start[c + 1] || fits(w, x, y - 1.25, z, 1.7)) this.open[c] = 1;
    else if (fits(w, x, Math.max(y - BELOW, h[c] + 0.05), z, 1.2)) this.under[c] = 1;
  }
  /** Where robots could stand in the water, but not walk on from anywhere in that metre. They swim there too. */
  private markShoals() {
    const { nav, good } = this.guide;
    const { shoal, open } = this;
    for (const walked of [false, true]) {
      for (let i = 0; i < nav.x.length; i++) {
        if (!nav.wet[i] || nav.low[i] || !!good[i] !== walked) continue;
        const c = cellOf(this.w, nav.x[i], nav.z[i]);
        if (!open[c] && !this.under[c]) shoal[c] = walked ? 0 : 1;
      }
    }
    for (let c = 0; c < shoal.length; c++) {
      if (shoal[c]) open[c] = 1;
    }
  }
  /** Round whatever is moored there, too. */
  private markBoats() {
    const { w, open, under } = this;
    for (const m of w.marks ?? []) {
      if (m.kind !== 'craft' || !(isBoat(m.is as Craft) || m.is === 'sub')) continue;
      const { wide, long } = SPEC[m.is as Craft];
      const s = Math.sin(m.yaw);
      const k = Math.cos(m.yaw);
      for (let j = -4; j <= 4; j++) {
        for (let i = -4; i <= 4; i++) {
          const c = cellOf(w, m.x + i, m.z + j);
          if (c < 0) continue;
          const { x, z } = middleOf(w, c);
          const dx = x - m.x;
          const dz = z - m.z;
          if (Math.abs(dx * k - dz * s) < wide + 0.4 && Math.abs(dx * s + dz * k) < long + 0.4) open[c] = under[c] = 0;
        }
      }
    }
  }

  /** The sea is level, so any of it says how high it is by a shore. */
  private get level() {
    return this.w.deeps?.[0]?.y ?? 0;
  }
  private startFrom(c: number, x: number, z: number) {
    if (c < 0 || this.next[c] >= 0) return;
    this.next[c] = c;
    this.out.set(c, [x, z]);
    this.queue.push(c);
  }
  private startFromShores() {
    const { w, open, level } = this;
    const { nav, good } = this.guide;
    const isByWater = (c: number) => AROUND.some(([i, k]) => open[c + k * w.w + i]);
    for (let i = 0; i < nav.x.length; i++) {
      if (!good[i] || nav.y[i] <= level - AFLOAT - 0.05 || nav.y[i] > level + REACH) continue;
      const c = cellOf(w, nav.x[i], nav.z[i]);
      if (isByWater(c)) this.startFrom(c, nav.x[i], nav.z[i]);
    }
  }
  private startFromLadders() {
    const { w, level } = this;
    const { nav, good } = this.guide;
    for (const l of w.ladders) {
      if (l.y0 >= level || l.y1 <= level) continue;
      const x = (l.x0 + l.x1) / 2;
      const z = (l.z0 + l.z1) / 2;
      if (nodeAt(nav, x - l.nx, l.y1, z - l.nz, 1.5, good) >= 0)
        this.startFrom(cellOf(w, x, z), x - l.nx * 2, z - l.nz * 2);
    }
  }
  /** From the metres beneath something that are right beside open water with a way out. */
  private startFromDocks() {
    const { w, open, under, next, low } = this;
    this.queue = [];
    for (let c = 0; c < under.length; c++) {
      if (!under[c]) continue;
      for (const [i, k] of AROUND) {
        const e = c + k * w.w + i;
        if ((i && k) || !open[e] || next[e] < 0) continue;
        low[c] = e;
        this.queue.push(c);
        break;
      }
    }
  }

  /** On from those in the queue over all of `over` that joins on, each metre noting in `to` which it was reached from. */
  private spread(over: Uint8Array, to: Int32Array) {
    const { queue } = this;
    const W = this.w.w;
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q];
      const x = c % W;
      for (const [i, k] of AROUND) {
        const e = c + k * W + i;
        if (x + i < 0 || x + i >= W || !over[e] || to[e] >= 0) continue;
        // Never past a corner.
        if (i && k && !(over[c + i] && over[c + k * W])) continue;
        to[e] = c;
        queue.push(e);
      }
    }
  }
}
