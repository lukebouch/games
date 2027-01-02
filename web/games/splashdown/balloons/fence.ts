// The ring as a balloon in the air feels it: the wind turns back near its edge, which takes along whatever it reaches.
// It goes with the balloon, and how fast it closes with it, so that the browser of whoever is in it can work it out
// between one word from the server and the next. Only sums that come out the same everywhere, as in fly.ts.
import { round } from '../../../kit/math.ts';
import { TICK } from '../../../shared/protocol.ts';
import { circleOf, type Ring } from '../fight/ring.ts';

/** Its middle and how far out it is, and how fast each of those changes, in metres a second. */
export type Fence = {
  x: number;
  z: number;
  r: number;
  vx: number;
  vz: number;
  vr: number;
};
type Moving = { x: number; z: number; vx: number; vz: number };

/** How far inside the ring a balloon is kept, and over how many metres before that the wind turns, in metres. */
const INSIDE = 4;
const TURNS = 20;
/** Neither is more than these shares of how far out the ring is. */
const MOST_INSIDE = 0.25;
const MOST_TURNS = 0.5;
/** How much faster than the edge the wind there blows inward, in metres a second. */
const AHEAD = 1.5;
/** How fast one that went up outside the ring is blown back in, and how hard that wind takes hold of it. */
const HOMEWARD = 10;
export const SEIZES = 1.2;
/** Over how many metres one that is a little too far out is put back, and how far in a tick. */
const NEAR = 1.5;
const STEP = 0.3;

export function fenceOf(ring: Ring, left: number): Fence {
  const a = circleOf(ring, left);
  const b = circleOf(ring, left - TICK);
  const rate = (from: number, to: number) => round((to - from) / TICK, 1e4);
  return {
    x: round(a.x, 1000),
    z: round(a.z, 1000),
    r: round(a.r, 1000),
    vx: rate(a.x, b.x),
    vz: rate(a.z, b.z),
    vr: rate(a.r, b.r),
  };
}
/** The same a tick later. */
export const closes = (f: Fence): Fence => ({
  ...f,
  x: f.x + f.vx * TICK,
  z: f.z + f.vz * TICK,
  r: f.r + f.vr * TICK,
});

/** Which way out it is from the middle, how far past where it is kept, and how fast that edge goes outward there. */
const at = { x: 0, z: 0, past: 0, v: 0 };
function look(f: Fence, q: { x: number; z: number }) {
  const dx = q.x - f.x;
  const dz = q.z - f.z;
  const d = Math.sqrt(dx * dx + dz * dz);
  at.x = d ? dx / d : 0;
  at.z = d ? dz / d : 0;
  at.past = d - f.r + Math.min(INSIDE, f.r * MOST_INSIDE);
  at.v = f.vx * at.x + f.vz * at.z + f.vr;
  return at;
}
/** Turns the wind where it is back from the edge. True if it is well outside, and is to be blown home. */
export function turnBack(f: Fence, q: Moving, air: { x: number; z: number }): boolean {
  const { x, z, past, v } = look(f, q);
  const wide = Math.min(TURNS, f.r * MOST_TURNS);
  if (past <= -wide) return false;
  const isOut = past > NEAR;
  const most = isOut ? -HOMEWARD : v - AHEAD;
  const blows = air.x * x + air.z * z;
  if (blows > most) {
    const by = (most - blows) * Math.min(1, 1 + past / wide);
    air.x += x * by;
    air.z += z * by;
  }
  return isOut;
}
const back = { x: 0, z: 0 };
/**
 * How far to put it back to stay inside, or null if it needn't be, or is too far out for that. It goes no slower than
 * the edge from then on.
 */
export function putBack(f: Fence, q: Moving): typeof back | null {
  const { x, z, past, v } = look(f, q);
  if (past <= 0 || past > NEAR) return null;
  const goes = q.vx * x + q.vz * z;
  if (goes > v) {
    q.vx += x * (v - goes);
    q.vz += z * (v - goes);
  }
  const by = Math.min(past, STEP);
  back.x = -x * by;
  back.z = -z * by;
  return back;
}
