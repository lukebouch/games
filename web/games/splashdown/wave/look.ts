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
export type Frame = { n: number; rise: Uint16Array; lean: Uint16Array; run: Uint16Array };
export const frame = (cells: number): Frame => ({
  n: -1,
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

/** Follows one body of water from step to step: the sea round the island, or the strip of open sea. */
export class Look {
  foam: Float32Array;
  private foam2: Float32Array;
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
  /**
   * `high` is the ground, `sea` the level at rest, and `x0`, `z0` the first corner. Goes on from the step it was last
   * given.
   */
  dress(
    s: Pick<Still, 'n' | 'level' | 'vx' | 'vz'>,
    high: ArrayLike<number>,
    sea: number,
    still: ArrayLike<number> | null,
    out: Frame,
    x0 = 0,
    z0 = 0,
  ) {
    const { nx, nz, near, rising, breaks, foam, foam2 } = this;
    const was = this.was;
    const { level, vx, vz } = s;
    near.fill(0);
    breaks.length = 0;
    // Foam goes along with the water, and there is more wherever it breaks.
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
        let f = foam[c];
        if (u || v) {
          const p = Math.max(0, Math.min(nx - 1.001, i - (u * 0.1) / CELL));
          const q = Math.max(0, Math.min(nz - 1.001, k - (v * 0.1) / CELL));
          const a = Math.floor(p);
          const b = Math.floor(q);
          const m = p - a;
          const n = q - b;
          const o = b * nx + a;
          const d = nz > 1 ? nx : 0;
          f = (foam[o] * (1 - m) + foam[o + 1] * m) * (1 - n) + (foam[o + d] * (1 - m) + foam[o + d + 1] * m) * n;
        }
        const land = !!still && still[c] <= 0;
        f *= land ? SEEPS : LINGERS;
        const fast = Math.hypot(u, v);
        const deep = l - high[c];
        const churned = deep < 2.5 && fast > 1.8 ? Math.min(0.9, (fast - 1.8) * 0.35) : 0;
        const broken = up > BREAKS ? Math.min(1, (up - BREAKS) / (BROKEN - BREAKS)) : 0;
        foam2[c] = Math.max(f, churned, broken);
        if (fast > 3.2 && deep > 0.35) {
          const on =
            Math.abs(u) > Math.abs(v)
              ? u > 0
                ? i + 1 < nx
                  ? 1
                  : 0
                : i > 0
                  ? -1
                  : 0
              : nz === 1
                ? 0
                : v > 0
                  ? k + 1 < nz
                    ? nx
                    : 0
                  : k > 0
                    ? -nx
                    : 0;
          if (on && level[c + on] === DRY && high[c + on] > l + 0.7) {
            breaks.push({
              x: x0 + (i + 0.5) * CELL,
              z: z0 + (k + 0.5) * CELL,
              vx: u,
              vz: v,
              foot: l,
              top: l + 1.5,
              hard: Math.min(1, (fast - 2.6) / 3),
              wall: true,
            });
            foam2[c] = Math.max(foam2[c], 0.8);
          }
        }
        if (broken > 0) {
          for (let e = Math.max(0, k - REACH); e <= Math.min(nz - 1, k + REACH); e++)
            near.fill(1, e * nx + Math.max(0, i - REACH), e * nx + Math.min(nx, i + REACH + 1));
        }
      }
    }
    this.foam = foam2;
    this.foam2 = foam;
    this.was = s;
    const { rise, lean, run } = out;
    out.n = s.n;
    for (let c = 0, o = 0; c < nx * nz; c++, o += 4) {
      const l = level[c];
      const wet = l !== DRY;
      rise[o] = wet ? half(l - sea) : 0;
      rise[o + 1] = wet ? 15360 : 0;
      rise[o + 2] = wet ? half(foam2[c]) : 0;
      rise[o + 3] = wet ? half(l - high[c]) : 0;
      run[o] = wet ? half(vx[c]) : 0;
      run[o + 1] = wet ? half(vz[c]) : 0;
      run[o + 2] = half(Math.max(-20, high[c] - sea));
      run[o + 3] = 0;
      lean[o] = lean[o + 1] = lean[o + 2] = lean[o + 3] = 0;
      if (near[c]) this.front(c, level, vx, vz, high, sea, lean, o, x0, z0);
    }
  }
  /** The foot and the top of the front round a cell, and the way what is behind it goes. */
  private front(
    c: number,
    level: Float32Array,
    vx: Float32Array,
    vz: Float32Array,
    high: ArrayLike<number>,
    sea: number,
    lean: Uint16Array,
    o: number,
    x0: number,
    z0: number,
  ) {
    const { nx, nz } = this;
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
          if (this.rising[q] > up) up = this.rising[q];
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
    const y = level[c];
    // Its lip, for the spray that comes off it.
    if (hard > 0.15 && y !== DRY && y > foot + tall * 0.55 && this.rising[c] > BREAKS)
      this.breaks.push({ x: x0 + (i + 0.5) * CELL, z: z0 + (k + 0.5) * CELL, vx: u / of, vz: v / of, foot, top, hard });
  }
}
