// The plane everyone comes in on, and the hold they walk about in: a straight line over the island, worked out from
// ticks alone, so the server and every browser agree on where it is.
import { TICK } from '../../shared/protocol.ts';

/** The way it goes: from `x0`, `z0` to `x1`, `z1` in metres, with its floor `y` up. */
export type Flight = {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  /** Which way the wind carries whoever jumps out, along the field's axes in metres a second, if there is enough to feel. */ wind?: readonly [
    x: number,
    z: number,
  ];
};
/** How fast it goes, in metres a second, and how high its floor is. */
export const PACE = 34;
export const HEIGHT = 230;
/**
 * The hold, in metres, along and across the way it goes, and up. Only its back opens, onto a ramp let down level with
 * its floor, which reaches `RAMP` further.
 */
export const HOLD_L = 20;
export const HOLD_W = 6;
export const HOLD_H = 3.8;
export const RAMP = 4.6;
/** How far behind the middle of the hold the end of its ramp is. */
export const LIP = HOLD_L / 2 + RAMP;
/**
 * What stands in the hold: the middle of each across it and along it, then its size. All of the freight is up against
 * the front, so that the way back from anywhere is clear.
 */
export const FREIGHT: readonly (readonly [x: number, z: number, w: number, h: number, d: number])[] = [
  [-1.05, -8.8, 1.9, 1.5, 2.2],
  [1.05, -9.1, 1.9, 1.1, 1.6],
  [-1.3, -9.2, 1.2, 2.4, 1.2],
];
/** Benches along both sides: how far they stand out, how high they are, and where they end. */
export const BENCH = { w: 0.6, h: 0.48, z0: -HOLD_L / 2 + 0.6, z1: HOLD_L / 2 - 1.4 };
/** How far short of the island it starts and how far past it goes on, before it is out of sight. */
export const BEYOND = 110;
/**
 * Where each of 24 first stands in the hold: across it, along it (ahead is below 0, as for anyone's yaw), and how far
 * their yaw is turned from its own, which is toward the ramp. Longest gaps first, so a small crew spreads out.
 */
export const STANDS: readonly (readonly [x: number, z: number, yaw: number])[] = [3, 0, 4, 1, 5, 2].flatMap(i =>
  [-0.7, 0.7, 2, -2].map(x => [x, -5.6 + i * 2.3 + (Math.abs(x) > 1 ? 0.9 : 0), Math.PI + x * 0.12] as const),
);
/** The way it heads, as a yaw. */
export const headingOf = (f: Flight) => Math.atan2(f.x0 - f.x1, f.z0 - f.z1);
export const secondsOf = (f: Flight) => Math.hypot(f.x1 - f.x0, f.z1 - f.z0) / PACE;
/** The middle of its floor, `t` seconds after it set off, or before that if `t` is below 0. */
export function planeAt(f: Flight, t: number) {
  const l = Math.hypot(f.x1 - f.x0, f.z1 - f.z0) || 1;
  const s = (t * PACE) / l;
  return { x: f.x0 + (f.x1 - f.x0) * s, y: f.y, z: f.z0 + (f.z1 - f.z0) * s, yaw: headingOf(f) };
}
/** From the hold, `x` across it and `z` along it, to the field. */
export function fromHold(f: Flight, t: number, x: number, y: number, z: number) {
  const b = planeAt(f, t);
  const s = Math.sin(b.yaw);
  const c = Math.cos(b.yaw);
  return { x: b.x + x * c + z * s, y: b.y + y, z: b.z - x * s + z * c };
}
/** Seconds the ramp takes to come down, and when it is down: once all of it is over the island. */
const LOWER = 2.6;
const DOWN = (BEYOND + LIP + 6) / PACE;
/** How far down the ramp is, from 0 to 1. Nobody gets out until it is all the way. */
export const rampAt = (t: number) => {
  const u = Math.max(0, Math.min(1, 1 + (t - DOWN) / LOWER));
  return u * u * (3 - 2 * u);
};
/** A line across a field of `w` by `d`, from edge to edge through somewhere near its middle, different each match. */
export function flightOver(w: number, d: number, rnd: () => number): Flight {
  const a = rnd() * Math.PI * 2;
  const dx = Math.sin(a);
  const dz = Math.cos(a);
  const off = (rnd() - 0.5) * 0.35 * Math.min(w, d);
  const cx = dz * off;
  const cz = -dx * off;
  const reach = (s: number) =>
    Math.min(
      ...[
        [cx, dx * s, w / 2],
        [cz, dz * s, d / 2],
      ].map(([at, v, half]) => (Math.abs(v) < 1e-9 ? Infinity : (Math.sign(v) * half - at) / v)),
    ) + BEYOND;
  const back = reach(-1);
  const on = reach(1);
  const r = (n: number) => Math.round(n * 100) / 100;
  return { x0: r(cx - dx * back), z0: r(cz - dz * back), x1: r(cx + dx * on), z1: r(cz + dz * on), y: HEIGHT };
}
/** Ticks for the whole way. */
export const ticksOf = (f: Flight) => Math.ceil(secondsOf(f) / TICK);
