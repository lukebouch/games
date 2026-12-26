// Whether a ball has met an animal. The server goes by it, and browsers to stop a ball of yours without waiting for
// word.
import { BALL_R } from '../../../engine/numbers.ts';
import type { Kind } from './kinds.ts';
import type { Legend } from './legends.ts';
import type { At } from './way.ts';

/** How far along a ball's way, 0 to 1, it meets an animal's body, turned as it faces, or null. */
export const meets = (
  at: At,
  k: Kind,
  size: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null => through(at, k.size[0] * size, k.size[1] * size, k.size[2] * size, 0, 0, 0, ox, oy, oz, dx, dy, dz);
/**
 * The same for a box `l` long, `w` wide and `h` high whose bottom is `up` over where it is, `ahead` of it and `side` to
 * its right.
 */
export function through(
  at: At,
  l: number,
  w: number,
  h: number,
  ahead: number,
  side: number,
  up: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  const x = ox - at.x;
  const z = oz - at.z;
  const reach = (l + w) / 2 + BALL_R + Math.abs(ahead) + Math.abs(side);
  if (
    Math.min(x, x + dx) > reach ||
    Math.max(x, x + dx) < -reach ||
    Math.min(z, z + dz) > reach ||
    Math.max(z, z + dz) < -reach
  )
    return null;
  l = l / 2 + BALL_R;
  w = w / 2 + BALL_R;
  const y = oy - at.y - up;
  let a = 0;
  let e = 1;
  // Along it, across it and up it.
  const o0 = x * at.dx + z * at.dz - ahead;
  const d0 = dx * at.dx + dz * at.dz;
  const o1 = z * at.dx - x * at.dz - side;
  const d1 = dz * at.dx - dx * at.dz;
  for (let i = 0; i < 3; i++) {
    const o = i === 0 ? o0 : i === 1 ? o1 : y;
    const d = i === 0 ? d0 : i === 1 ? d1 : dy;
    const lo = i === 0 ? -l : i === 1 ? -w : 0;
    const hi = i === 0 ? l : i === 1 ? w : h;
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return null;
      continue;
    }
    const p = (lo - o) / d;
    const q = (hi - o) / d;
    a = Math.max(a, Math.min(p, q));
    e = Math.min(e, Math.max(p, q));
    if (a > e) return null;
  }
  return a;
}
/** How far along a ball's way it meets any part of a legend, standing or going as `at` has it. */
export function meetsAny(
  at: At,
  { bulk }: Legend,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let near: number | null = null;
  for (const [l, w, h, ahead, side, up] of bulk) {
    const f = through(at, l, w, h, ahead, side, up, ox, oy, oz, dx, dy, dz);
    if (f !== null && (near === null || f < near)) near = f;
  }
  return near;
}
