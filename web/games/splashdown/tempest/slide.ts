// How an avalanche stands at any tick, for whoever asks: the match, each browser guessing ahead, and whatever draws it.
// Each is worked out once, a little ahead of whoever is furthest on, and what it leaves lies there until the match is
// over.
import type { World } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import { CELL, FILM, Flow, STEP } from './flow.ts';
import { bareOf } from './great.ts';
import { SLAB, hillOf, type Face, type Hill } from './hill.ts';

/** For whoever is about while there is one: which it is, and how many ticks ago the face cracked. */
export type Slip = { readonly id: number; readonly face: number; readonly t: number };
/** Ticks in a step of the flow, and from the crack until it goes. */
export const EVERY = Math.round(STEP / TICK);
export const CRACK = 150;
/** Steps until all of it lies still, and the tick by which it does. */
export const STEPS = 780;
export const LASTS = CRACK + STEPS * EVERY;
/**
 * Cells along each side of the piece of the hill it is worked out on, and how far below the face's middle that is
 * centred, in metres.
 */
export const SIDE = 116;
const BELOW = 44;
/**
 * How many steps back it can still be asked about, as a browser goes back to what the server last said and on from
 * there.
 */
const KEPT = 20;
/**
 * Slower than this, in metres a second, it has as good as set, and can be stood on. Less of it than this, in metres, is
 * only a dusting.
 */
const SETS = 0.55;
const DUSTING = 0.14;
/** Loose snow lies on the ground in steps this high, in metres, as the ground itself does. */
const LAYER = 0.25;

/** After one step: how deep it is, and how fast it goes in the middle of each cell. */
export type Still = { n: number; deep: Float32Array; vx: Float32Array; vz: Float32Array };

export class Slide {
  readonly hill: Hill;
  readonly face: Face;
  readonly flow: Flow;
  /** Its own first column and row on the hill, and where its northwest corner is. */
  readonly i0: number;
  readonly k0: number;
  readonly x0: number;
  readonly z0: number;
  /** Which cells were the face. */
  readonly slab: Uint8Array;
  n = 0;
  private readonly kept: Still[] = [];
  constructor(w: World, which: number) {
    const hill = hillOf(w);
    const face = hill.faces[which];
    this.hill = hill;
    this.face = face;
    const first = (middle: number, corner: number, all: number) =>
      Math.max(0, Math.min(all - SIDE, Math.floor((middle - corner) / CELL) - SIDE / 2));
    this.i0 = first(face.x + face.dx * BELOW, hill.x0, hill.nx);
    this.k0 = first(face.z + face.dz * BELOW, hill.z0, hill.nz);
    this.x0 = hill.x0 + this.i0 * CELL;
    this.z0 = hill.z0 + this.k0 * CELL;
    const n = SIDE * SIDE;
    const bed = new Float64Array(n);
    const fresh = new Float64Array(n);
    const deep = new Float64Array(n);
    this.slab = this.cellsOfFace();
    const { slab } = this;
    for (let k = 0; k < SIDE; k++) {
      for (let i = 0; i < SIDE; i++) {
        const c = k * SIDE + i;
        const onHill = (k + this.k0) * hill.nx + i + this.i0;
        bed[c] = hill.bed[onHill];
        fresh[c] = hill.fresh[onHill];
      }
    }
    for (let c = 0; c < n; c++) {
      if (slab[c]) {
        // It thins out toward its edges.
        let round = 0;
        for (let q = -1; q <= 1; q++) {
          for (let p = -1; p <= 1; p++) round += slab[c + q * SIDE + p];
        }
        deep[c] = SLAB * (0.25 + (0.75 * round) / 9);
        fresh[c] = 0;
      }
    }
    this.flow = new Flow(SIDE, SIDE, bed, deep, fresh);
    this.keep();
  }
  /** 1 for each cell of the piece that is on the face, but for those at the very edge of the piece. */
  private cellsOfFace() {
    const on = new Uint8Array(SIDE * SIDE);
    const { nx } = this.hill;
    for (const c of this.face.cells) {
      const i = (c % nx) - this.i0;
      const k = Math.floor(c / nx) - this.k0;
      if (i > 1 && k > 1 && i < SIDE - 2 && k < SIDE - 2) on[k * SIDE + i] = 1;
    }
    return on;
  }
  get done() {
    return this.n >= STEPS;
  }
  /** Works it out as far as a step, or for about `ms` milliseconds. Whether it got there. */
  reach(step: number, ms = Infinity): boolean {
    const to = Math.min(step, STEPS);
    const until = ms === Infinity ? ms : performance.now() + ms;
    while (this.n < to) {
      this.step();
      if (ms !== Infinity && performance.now() > until) return this.n >= to;
    }
    return true;
  }
  private step() {
    this.flow.step();
    this.n++;
    if (this.done) {
      this.flow.east.fill(0);
      this.flow.south.fill(0);
    }
    this.keep();
  }
  private keep() {
    const {
      flow: { deep, east, south, i0, i1, k0, k1 },
      n,
    } = this;
    const m = SIDE * SIDE;
    const s: Still =
      this.kept.length < KEPT
        ? { n, deep: new Float32Array(m), vx: new Float32Array(m), vz: new Float32Array(m) }
        : this.kept.shift()!;
    s.n = n;
    this.kept.push(s);
    // Nothing ever goes back out of the cells it has got to, so those are all there is to write.
    for (let k = k0; k < k1; k++) {
      for (let i = i0; i < i1; i++) {
        const c = k * SIDE + i;
        const f = c + k;
        s.deep[c] = deep[c];
        s.vx[c] = (east[f] + east[f + 1]) / 2;
        s.vz[c] = (south[c] + south[c + SIDE]) / 2;
      }
    }
  }
  /** As it was after a step, or null if that is too long ago or not worked out yet. */
  after(step: number): Still | null {
    return this.kept[Math.min(step, STEPS) - this.kept[0].n] ?? null;
  }
}

/** The step an avalanche is at, so many ticks after the crack. */
export const stepAt = (t: number) => (t <= CRACK ? 0 : Math.min(STEPS, Math.floor((t - CRACK) / EVERY)));

const slides = new WeakMap<World['terrain'], Map<number, Slide>>();
/** How many are kept at once, one for each match going on here. */
const MOST = 12;
export function slideOf(w: World, { id, face }: { id: number; face: number }): Slide {
  const { terrain } = bareOf(w);
  let all = slides.get(terrain);
  if (!all) slides.set(terrain, (all = new Map()));
  let s = all.get(id);
  if (s && s.face !== s.hill.faces[face]) s = undefined;
  // Whichever was asked about last is kept longest.
  if (s && all.size > MOST / 2) {
    all.delete(id);
    all.set(id, s);
  }
  if (!s) {
    all.set(id, (s = new Slide(w, face)));
    if (all.size > MOST) all.delete(all.keys().next().value!);
  }
  return s;
}
/** It is over, and can be let go. */
export function letGo(w: World, id: number) {
  slides.get(bareOf(w).terrain)?.delete(id);
}

export type Snow = {
  /** How high its top is, how deep it is, and how fast it goes. */ y: number;
  deep: number;
  vx: number;
  vz: number;
};
const out: Snow = { y: 0, deep: 0, vx: 0, vz: 0 };
/**
 * The snow at a spot after a step, from the four cells round it, or null where there is none. What it gives is the same
 * object every time.
 */
export function sample(s: Slide, a: Still, x: number, z: number): Snow | null {
  const p = (x - s.x0) / CELL - 0.5;
  const q = (z - s.z0) / CELL - 0.5;
  const i = Math.floor(p);
  const k = Math.floor(q);
  const u = p - i;
  const v = q - k;
  if (i < 0 || k < 0 || i >= SIDE - 1 || k >= SIDE - 1) return null;
  let y = 0;
  let deep = 0;
  let vx = 0;
  let vz = 0;
  for (let n = 0; n < 4; n++) {
    const e = n & 1;
    const f = n >> 1;
    const c = (k + f) * SIDE + i + e;
    const share = (e ? u : 1 - u) * (f ? v : 1 - v);
    const d = a.deep[c];
    y += (s.flow.bed[c] + d) * share;
    deep += d * share;
    vx += a.vx[c] * d * share;
    vz += a.vz[c] * d * share;
  }
  if (deep < FILM) return null;
  out.y = y;
  out.deep = deep;
  out.vx = vx / deep;
  out.vz = vz / deep;
  return out;
}
/**
 * The snow at `x`, `z` for someone. `undefined` until whatever draws it has caught up, for someone who joined halfway.
 */
export function snowAt(w: World, x: number, z: number, slip: Slip): Snow | null | undefined {
  const s = slideOf(w, slip);
  const n = stepAt(slip.t);
  if (s.n < n && s.n >= n - 6) s.reach(n);
  const a = s.after(n);
  return a ? sample(s, a, x, z) : undefined;
}

/**
 * How high snow that has set stands on one square metre of ground `g` high, in whole layers, or `g` itself where there
 * is next to none.
 */
function layered(y: number, deep: number, g: number) {
  if (deep < DUSTING) return g;
  const up = y - g;
  const most = deep * 1.8 + 0.1;
  const d = up < most ? up : most;
  return d < LAYER * 0.6 ? g : g + Math.round(d / LAYER) * LAYER;
}
/**
 * Makes ground of whatever has set, and none of what still moves, in `high`, which is the ground of the whole field as
 * it stands, over `terrain` as it is without. For the cells a step's flow has got to, or only for one row in `parts` of
 * them, as all at once is a good deal of work.
 */
export function lay(w: World, s: Slide, a: Still, high: Float64Array, part = 0, parts = 1) {
  const {
    terrain: { h },
  } = w;
  const {
    flow: { i0, i1, k0, k1 },
  } = s;
  const x = Math.round(s.x0 + w.w / 2);
  const z = Math.round(s.z0 + w.d / 2);
  for (let k = k0 + ((((part - k0) % parts) + parts) % parts); k < k1; k += parts) {
    for (let i = i0; i < i1; i++) {
      const c = k * SIDE + i;
      const loose = a.deep[c] > DUSTING && a.vx[c] * a.vx[c] + a.vz[c] * a.vz[c] > SETS * SETS;
      for (let q = 0; q < CELL; q++) {
        for (let p = 0; p < CELL; p++) {
          const o = (z + k * CELL + q) * w.w + x + i * CELL + p;
          const g = h[o];
          if (loose) {
            high[o] = g;
            continue;
          }
          const d = sample(s, a, s.x0 + i * CELL + p + 0.5, s.z0 + k * CELL + q + 0.5);
          high[o] = d ? layered(d.y, d.deep, g) : g;
        }
      }
    }
  }
}
/** Up onto whatever snow lies there, for an animal that would stand on the ground under it. */
export function onto(w: World, o: { x: number; y: number; z: number }) {
  const {
    high,
    terrain: { h },
  } = w;
  const i = Math.floor(o.x + w.w / 2);
  const k = Math.floor(o.z + w.d / 2);
  if (!high || i < 0 || k < 0 || i >= w.w || k >= w.d) return;
  const c = k * w.w + i;
  if (high[c] > h[c] && o.y < high[c] && o.y > h[c] - 1) o.y = high[c];
}
