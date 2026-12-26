// What a step of the wave looks like, worked out for drawing it: how high it stands, where it is steep enough to break
// and which way it leans there, and the foam that lies on it and goes along with it.
import { DataUtils } from 'three';
import { CELL } from './water.ts';
import { DRY, type Still } from './tide.ts';

const half = DataUtils.toHalfFloat;
/** How fast the surface has to rise before it breaks, in metres a step, and once it is all foam. */
const BREAKS = 0.07;
const BROKEN = 0.3;
/** How much foam is left after a step, at sea and on land. */
const LINGERS = 0.98;
const SEEPS = 0.965;
/** How many cells off the top and the foot of a breaking front are looked for. */
const REACH = 2;

/**
 * One step, as three pictures of four numbers a cell, in half floats. `rise` has how high it stands over the sea's
 * level times how wet it is, how wet, how foamy, and how deep.
 * `lean` has the way a breaking front near there goes, as long as it is breaking hard, up to 1, and before that how
 * high its foot and its top stand, times the same. `run` has how fast the water goes and how high the ground is.
 */
export type Frame = { rise: Uint16Array; lean: Uint16Array; run: Uint16Array };
export const frame = (cells: number): Frame => ({
  rise: new Uint16Array(cells * 4),
  lean: new Uint16Array(cells * 4),
  run: new Uint16Array(cells * 4),
});
/**
 * Somewhere it is breaking: where, the way it goes, and how high the front is. A `wall` is something it has run into
 * and can't climb.
 */
export type Break = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  foot: number;
  top: number;
  hard: number;
  wall?: boolean;
};

/** How things stand after a step (tide.ts), as far as it matters here. */
type Step = Pick<Still, 'level' | 'vx' | 'vz'>;
/**
 * What the water lies on: how high the ground is, the level of the sea at rest, how deep that is in each cell, and
 * where the first corner is. Of the open sea there is only water, and no `still`.
 */
export type Ground = {
  high: ArrayLike<number>;
  sea: number;
  still: ArrayLike<number> | null;
  x0: number;
  z0: number;
};
/** Water runs into something it can't climb if it goes this fast, is this deep, and has that much more ground ahead. */
const RAMS = { fast: 3.2, deep: 0.35, high: 0.7 };
/** Water thinner than this that goes faster than this is churned up to foam, in metres and metres a second. */
const THIN = 2.5;
const CHURNS = 1.8;
/** 1 as a half float, for what is wet. */
const WET = 15360;

/** Follows one body of water from step to step: the sea round the island, or the strip of open sea. */
export class Look {
  private foam: Float32Array;
  private foam2: Float32Array;
  /** Whether it breaks near a cell, and how much each has risen in the last step. */
  private readonly near: Uint8Array;
  private readonly rising: Float32Array;
  /** Wherever it is breaking after the last step. */
  readonly breaks: Break[] = [];
  private was: Pick<Still, 'level'> | null = null;
  private readonly nx: number;
  private readonly nz: number;
  constructor(nx: number, nz: number) {
    this.nx = nx;
    this.nz = nz;
    this.foam = new Float32Array(nx * nz);
    this.foam2 = new Float32Array(nx * nz);
    this.near = new Uint8Array(nx * nz);
    this.rising = new Float32Array(nx * nz);
  }
  /** Goes on from the step it was last given, and draws the new one into `out`. */
  dress(step: Step, ground: Ground, out: Frame) {
    this.near.fill(0);
    this.breaks.length = 0;
    this.follow(step, ground);
    this.was = step;
    this.paint(step, ground, out);
  }
  /** Foam goes along with the water, and there is more wherever it breaks. */
  private follow({ level, vx, vz }: Step, { high, still, x0, z0 }: Ground) {
    const { nx, nz, rising, breaks, foam, foam2, was } = this;
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const c = k * nx + i;
        const l = level[c];
        if (l === DRY) {
          foam2[c] = 0;
          rising[c] = 0;
          continue;
        }
        const before = was ? (was.level[c] === DRY ? high[c] : was.level[c]) : l;
        const up = l - before;
        const u = vx[c];
        const v = vz[c];
        rising[c] = up;
        const land = !!still && still[c] <= 0;
        const f =
          (u || v ? this.foamFrom(i - (u * 0.1) / CELL, k - (v * 0.1) / CELL) : foam[c]) * (land ? SEEPS : LINGERS);
        const fast = Math.hypot(u, v);
        const deep = l - high[c];
        const churned = deep < THIN && fast > CHURNS ? Math.min(0.9, (fast - CHURNS) * 0.35) : 0;
        const broken = up > BREAKS ? Math.min(1, (up - BREAKS) / (BROKEN - BREAKS)) : 0;
        foam2[c] = Math.max(f, churned, broken);
        if (fast > RAMS.fast && deep > RAMS.deep) {
          const on = this.ahead(i, k, u, v);
          if (on && level[c + on] === DRY && high[c + on] > l + RAMS.high) {
            const hard = Math.min(1, (fast - 2.6) / 3);
            const x = x0 + (i + 0.5) * CELL;
            const z = z0 + (k + 0.5) * CELL;
            breaks.push({ x, z, vx: u, vz: v, foot: l, top: l + 1.5, hard, wall: true });
            foam2[c] = Math.max(foam2[c], 0.8);
          }
        }
        if (broken > 0) this.marks(i, k);
      }
    }
    this.foam = foam2;
    this.foam2 = foam;
  }
  /** The foam as it was at a place between cells, held to the grid. */
  private foamFrom(x: number, z: number) {
    const { nx, nz, foam } = this;
    const p = Math.max(0, Math.min(nx - 1.001, x));
    const q = Math.max(0, Math.min(nz - 1.001, z));
    const a = Math.floor(p);
    const b = Math.floor(q);
    const m = p - a;
    const n = q - b;
    const o = b * nx + a;
    const d = nz > 1 ? nx : 0;
    return (foam[o] * (1 - m) + foam[o + 1] * m) * (1 - n) + (foam[o + d] * (1 - m) + foam[o + d + 1] * m) * n;
  }
  /** How many cells on the next one is, the way the water in this one goes, or 0 at the edge. */
  private ahead(i: number, k: number, u: number, v: number) {
    const { nx, nz } = this;
    if (Math.abs(u) > Math.abs(v)) {
      if (u > 0) return i + 1 < nx ? 1 : 0;
      return i > 0 ? -1 : 0;
    }
    if (nz === 1) return 0;
    if (v > 0) return k + 1 < nz ? nx : 0;
    return k > 0 ? -nx : 0;
  }
  /** Marks the cells round one as near where it breaks. */
  private marks(i: number, k: number) {
    const { nx, nz, near } = this;
    for (let e = Math.max(0, k - REACH); e <= Math.min(nz - 1, k + REACH); e++)
      near.fill(1, e * nx + Math.max(0, i - REACH), e * nx + Math.min(nx, i + REACH + 1));
  }
  private paint(step: Step, ground: Ground, { rise, lean, run }: Frame) {
    const { near, foam } = this;
    const { level, vx, vz } = step;
    const { high, sea } = ground;
    for (let c = 0, o = 0; c < level.length; c++, o += 4) {
      const l = level[c];
      const wet = l !== DRY;
      rise[o] = wet ? half(l - sea) : 0;
      rise[o + 1] = wet ? WET : 0;
      rise[o + 2] = wet ? half(foam[c]) : 0;
      rise[o + 3] = wet ? half(l - high[c]) : 0;
      run[o] = wet ? half(vx[c]) : 0;
      run[o + 1] = wet ? half(vz[c]) : 0;
      run[o + 2] = half(Math.max(-20, high[c] - sea));
      run[o + 3] = 0;
      lean[o] = lean[o + 1] = lean[o + 2] = lean[o + 3] = 0;
      if (near[c]) this.front(c, step, ground, lean, o);
    }
  }
  /** The foot and the top of the front round a cell, and the way what is behind it goes, into `lean` from `o` on. */
  private front(c: number, { level, vx, vz }: Step, ground: Ground, lean: Uint16Array, o: number) {
    const { nx, nz, rising } = this;
    const { high, sea, x0, z0 } = ground;
    const i = c % nx;
    const k = (c - i) / nx;
    let foot = 99;
    let top = -99;
    let up = 0;
    const k0 = Math.max(0, k - REACH);
    const k1 = Math.min(nz - 1, k + REACH);
    const i0 = Math.max(0, i - REACH);
    const i1 = Math.min(nx - 1, i + REACH);
    for (let e = k0; e <= k1; e++) {
      for (let a = i0; a <= i1; a++) {
        const q = e * nx + a;
        const wet = level[q] !== DRY;
        const y = wet ? level[q] : high[q];
        if (wet) {
          if (y > top) top = y;
          if (rising[q] > up) up = rising[q];
        }
        if (y < foot) foot = y;
      }
    }
    let u = 0;
    let v = 0;
    let of = 0;
    for (let e = k0; e <= k1; e++) {
      for (let a = i0; a <= i1; a++) {
        const q = e * nx + a;
        if (level[q] === DRY) continue;
        const share = Math.max(0, level[q] - foot - (top - foot) * 0.4);
        u += vx[q] * share;
        v += vz[q] * share;
        of += share;
      }
    }
    const speed = Math.hypot(u, v);
    const tall = top - foot;
    if (!of || speed < 0.01 * of) return;
    const hard =
      Math.min(1, Math.max(0, (tall - 0.7) / 1.6)) * Math.min(1, (up / BROKEN) * 1.4) * Math.min(1, speed / of / 2.5);
    if (hard <= 0.01) return;
    lean[o] = half((foot - sea) * hard);
    lean[o + 1] = half((top - sea) * hard);
    lean[o + 2] = half((u / speed) * hard);
    lean[o + 3] = half((v / speed) * hard);
    // Its lip, for the spray that comes off it.
    const y = level[c];
    const isLip = y !== DRY && y > foot + tall * 0.55 && rising[c] > BREAKS;
    if (hard > 0.15 && isLip)
      this.breaks.push({ x: x0 + (i + 0.5) * CELL, z: z0 + (k + 0.5) * CELL, vx: u / of, vz: v / of, foot, top, hard });
  }
}
