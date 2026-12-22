// The balloon everyone comes in on: a straight line over the island, worked out from ticks alone, so the server and every browser agree on where it is.
import { TICK } from '../../shared/protocol.ts';

/** The way it goes: from `x0`, `z0` to `x1`, `z1` in metres, with its basket's floor `y` up. */
export type Flight = { x0: number; z0: number; x1: number; z1: number; y: number };
/** How fast it drifts, in metres a second, and how high its floor is. */
export const PACE = 14, HEIGHT = 105;
/** The basket inside its rim, in metres, along and across the way it goes, and how high the rim is above the floor. */
export const BASKET_L = 10, BASKET_W = 6, RIM = 1;
/** How far short of the island it starts and how far past it goes on, before it is out of sight. */
export const BEYOND = 25;
/** Where each of 24 stands in the basket, facing out over the rim: across it, along it (ahead is below 0, as for anyone's yaw), and how far their yaw is turned from its own. Longest gaps first, so a small crew spreads out. */
export const STANDS: readonly (readonly [x: number, z: number, yaw: number])[] = (() => {
  const all: [number, number, number][] = [];
  for (const i of [3, 0, 6, 2, 5, 1, 7, 4]) for (const s of [1, -1]) all.push([s * (BASKET_W / 2 - 0.5), -BASKET_L / 2 + 1.15 + i * 1.1, -s * Math.PI / 2]);
  for (const i of [1, 2, 0, 3]) for (const s of [-1, 1]) all.push([-1.5 + i, s * (BASKET_L / 2 - 0.45), s < 0 ? 0 : Math.PI]);
  return all;
})();
/** The way it heads, as a yaw. */
export const headingOf = (f: Flight) => Math.atan2(f.x0 - f.x1, f.z0 - f.z1);
export const secondsOf = (f: Flight) => Math.hypot(f.x1 - f.x0, f.z1 - f.z0) / PACE;
/** The middle of its floor, `t` seconds after it set off. It bobs a little. */
export function balloonAt(f: Flight, t: number) {
  const l = Math.hypot(f.x1 - f.x0, f.z1 - f.z0) || 1, s = t * PACE / l;
  return { x: f.x0 + (f.x1 - f.x0) * s, y: f.y + 0.5 * Math.sin(t * 0.6), z: f.z0 + (f.z1 - f.z0) * s, yaw: headingOf(f) };
}
/** Where whoever stands `n`th in it is, and which way they first look. */
export function standAt(f: Flight, n: number, t: number) {
  const b = balloonAt(f, t), [x, z, yaw] = STANDS[n % STANDS.length], s = Math.sin(b.yaw), c = Math.cos(b.yaw);
  return { x: b.x + x * c + z * s, y: b.y, z: b.z - x * s + z * c, yaw: b.yaw + yaw };
}
/** A line across a field of `w` by `d`, from edge to edge through somewhere near its middle, different each match. */
export function flightOver(w: number, d: number, rnd: () => number): Flight {
  const a = rnd() * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), off = (rnd() - 0.5) * 0.35 * Math.min(w, d), cx = dz * off, cz = -dx * off;
  const reach = (s: number) => Math.min(...[[cx, dx * s, w / 2], [cz, dz * s, d / 2]].map(([at, v, half]) => Math.abs(v) < 1e-9 ? Infinity : (Math.sign(v) * half - at) / v)) + BEYOND;
  const back = reach(-1), on = reach(1), r = (n: number) => Math.round(n * 100) / 100;
  return { x0: r(cx - dx * back), z0: r(cz - dz * back), x1: r(cx + dx * on), z1: r(cz + dz * on), y: HEIGHT };
}
/** Ticks for the whole way. */
export const ticksOf = (f: Flight) => Math.ceil(secondsOf(f) / TICK);
