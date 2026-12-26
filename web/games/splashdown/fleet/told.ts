// What the server tells of the fleet, and what both sides work out from it in the same way.
import { SPEC } from './craft.ts';
import type { Craft } from './drive.ts';
import { into, struck, type Pose } from './solid.ts';

/** How many numbers each has in Told.fleet, and the most who ever fit in one. */
export const EACH = 14;
export const SEATS = 4;
export type Told = {
  /**
   * Every one there is, EACH numbers each: its place in CRAFT, x, y, z, yaw, pitch, roll, how fast it goes forward, how
   * its wheel is turned and its motor works (see `helm`),
   * the bits of Drive.on, then who is in each seat, the driver's first, or 0. A still one stays the same, so nothing of
   * it is sent.
   */
  fleet: number[];
};
/** Two numbers from -1 to 1 as one, in eighths, as that is all anyone else needs of them. */
export const helm = (steer: number, gas: number) => (Math.round(steer * 8) + 8) * 17 + Math.round(gas * 8) + 8;
export const unhelm = (n: number) => ({ steer: Math.floor(n / 17) / 8 - 1, gas: (n % 17) / 8 - 1 });

/** How far from its side someone can still get in, in metres. */
export const REACH = 1.8;

/** How far a point is from the side of one, on the level: 0 inside it. */
export function besideOf(q: Pose & { kind: Craft }, x: number, z: number): number {
  const s = SPEC[q.kind];
  const sn = Math.sin(q.yaw);
  const cs = Math.cos(q.yaw);
  const dx = x - q.x;
  const dz = z - q.z;
  return Math.hypot(
    Math.max(0, Math.abs(dx * cs - dz * sn) - s.wide),
    Math.max(0, Math.abs(dx * sn + dz * cs) - s.long),
  );
}
/** Whether feet at `y` are level enough with it to climb in. */
export const levelWith = (q: { kind: Craft; y: number }, y: number) =>
  y > q.y + SPEC[q.kind].low - 2.2 && y < q.y + Math.min(2.4, SPEC[q.kind].high);
/**
 * Whether a point is in it, where only those in it can be, so that what they fire doesn't stop on their own side of it.
 */
const within = (p: Pose, kind: Craft, x: number, y: number, z: number) => {
  const s = SPEC[kind];
  const a = into(p, x - p.x, y - p.y, z - p.z);
  return Math.abs(a.x) < s.wide + 0.1 && Math.abs(a.z) < s.long + 0.1 && a.y > s.low && a.y < 2.4;
};
/**
 * How far along a ball's way this tick the first of them is, or null. `poses` gives each and its kind, as whoever fired
 * saw it.
 */
export function stopped(
  poses: Iterable<readonly [Pose, Craft]>,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  let best: number | null = null;
  for (const [p, kind] of poses) {
    const far = 4 + Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
    if (Math.abs(p.x - ox) > far || Math.abs(p.z - oz) > far || Math.abs(p.y - oy) > far || within(p, kind, ox, oy, oz))
      continue;
    const at = struck(p, SPEC[kind].body, ox, oy, oz, dx, dy, dz, 0.05);
    if (at !== null && (best === null || at < best)) best = at;
  }
  return best;
}
/**
 * Where on one, by its own measure, water lies that stopped at `at`, `n` being the way back to whoever fired. Null if
 * its way never met this one: what stopped on something beside it would hang in the air there, and go about with it.
 */
export function lies(
  p: Pose,
  kind: Craft,
  at: readonly number[],
  n: readonly number[],
): { x: number; y: number; z: number } | null {
  const [x, y, z] = [0, 1, 2].map(i => at[i] + n[i]);
  const f = struck(p, SPEC[kind].body, x, y, z, -2 * n[0], -2 * n[1], -2 * n[2]);
  const on = f === null ? 0 : -2 * f;
  return f === null ? null : into(p, x + n[0] * on - p.x, y + n[1] * on - p.y, z + n[2] * on - p.z);
}
