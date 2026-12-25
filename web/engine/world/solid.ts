// What stops people: whether a box fits somewhere, and how far it can go.
import type { World } from '../world.ts';

/** Things this near each other only touch. */
const EPS = 1e-6;
const clampIndex = (n: number, last: number) => (n < 0 ? 0 : n > last ? last : n);

/** Whether anything that stops players reaches into this box. Touching doesn't count. */
export function overlaps(w: World, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
  x0 += EPS;
  y0 += EPS;
  z0 += EPS;
  x1 -= EPS;
  y1 -= EPS;
  z1 -= EPS;
  const { start, ids, b } = w.grid;
  const ground = w.high ?? w.terrain.h;
  const i0 = clampIndex(Math.floor(x0 + w.w / 2), w.w - 1);
  const i1 = clampIndex(Math.floor(x1 + w.w / 2), w.w - 1);
  const k0 = clampIndex(Math.floor(z0 + w.d / 2), w.d - 1);
  const k1 = clampIndex(Math.floor(z1 + w.d / 2), w.d - 1);
  for (let k = k0; k <= k1; k++) {
    for (let i = i0; i <= i1; i++) {
      const c = k * w.w + i;
      if (y0 < ground[c]) return true;
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        if (x0 < b[o + 3] && x1 > b[o] && y0 < b[o + 4] && y1 > b[o + 1] && z0 < b[o + 5] && z1 > b[o + 2]) return true;
      }
    }
  }
  return false;
}

/**
 * How far a box can slide along an axis (0 x, 1 y, 2 z) before something that stops players is in the way. Whatever it
 * is already inside is ignored.
 */
export function slide(
  w: World,
  axis: 0 | 1 | 2,
  d: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): number {
  if (!d) return 0;
  const { start, ids, b } = w.grid;
  const hw = w.w / 2;
  const hd = w.d / 2;
  const ground = w.high ?? w.terrain.h;
  const back = Math.min(d, 0);
  const on = Math.max(d, 0);
  const i0 = clampIndex(Math.floor(x0 + hw + (axis === 0 ? back : 0)), w.w - 1);
  const i1 = clampIndex(Math.floor(x1 + hw + (axis === 0 ? on : 0)), w.w - 1);
  const k0 = clampIndex(Math.floor(z0 + hd + (axis === 2 ? back : 0)), w.d - 1);
  const k1 = clampIndex(Math.floor(z1 + hd + (axis === 2 ? on : 0)), w.d - 1);
  /** Stops at a box if it is in the way. */
  const meet = (bx0: number, by0: number, bz0: number, bx1: number, by1: number, bz1: number) => {
    if (axis !== 0 && (x0 >= bx1 - EPS || x1 <= bx0 + EPS)) return;
    if (axis !== 1 && (y0 >= by1 - EPS || y1 <= by0 + EPS)) return;
    if (axis !== 2 && (z0 >= bz1 - EPS || z1 <= bz0 + EPS)) return;
    if (d > 0) {
      const gap = axis === 0 ? bx0 - x1 : axis === 1 ? by0 - y1 : bz0 - z1;
      if (gap >= -EPS && gap < d) d = Math.max(0, gap);
    } else {
      const gap = axis === 0 ? bx1 - x0 : axis === 1 ? by1 - y0 : bz1 - z0;
      if (gap <= EPS && gap > d) d = Math.min(0, gap);
    }
  };
  for (let k = k0; k <= k1; k++) {
    for (let i = i0; i <= i1; i++) {
      const c = k * w.w + i;
      meet(i - hw, -1e9, k - hd, i + 1 - hw, ground[c], k + 1 - hd);
      for (let j = start[c]; j < start[c + 1]; j++) {
        const o = ids[j] * 6;
        meet(b[o], b[o + 1], b[o + 2], b[o + 3], b[o + 4], b[o + 5]);
      }
      if (!d) return 0;
    }
  }
  return d;
}
