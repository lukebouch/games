// The ring closes in stages, holding still between them (closing.ts deals one out).
// The server and browsers work out the radius from the time left, so only the circles and their times are sent.
import { clamp, lerp } from '../../../kit/math.ts';

/**
 * `x` and `z` are its middle, `r` how far out it starts, and `s` the seconds at the end of the match over which it
 * closes.
 */
export type Ring = {
  x: number;
  z: number;
  r: number;
  s: number;
  /** The circle it starts as, then each it closes to, all of them round `x`, `z`. */
  stages: Stage[];
};
export type Circle = { x: number; z: number; r: number };
/** It closes to this circle between `from` and `to` seconds left, and holds still until the next one's `from`. */
export type Stage = Circle & { from: number; to: number };

/** The stage it closes to next, or is closing to, or -1 once there are no more. */
const nextIn = (stages: Stage[], left: number) => stages.findIndex((s, i) => i > 0 && left > s.to);
/** Where it is with `left` seconds of the match to go. */
export function circleOf(q: Ring, left: number): Circle {
  const i = nextIn(q.stages, left);
  if (i < 0) {
    const { x, z, r } = q.stages.at(-1)!;
    return { x, z, r };
  }
  const a = q.stages[i - 1];
  const b = q.stages[i];
  const k = left === Infinity ? 0 : clamp((b.from - left) / (b.from - b.to), 0, 1);
  return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), r: lerp(a.r, b.r, k) };
}
/** Whether it is on the move then. */
export const isClosing = ({ stages }: Ring, left: number) => {
  const i = nextIn(stages, left);
  return i > 0 && left <= stages[i].from;
};
/**
 * Seconds before it first closes that the circle it closes to is shown. Each after that shows as soon as the one before
 * is reached.
 */
export const FORETOLD = 60;
/** The circle it closes to next, once that is shown, and how long until it starts to: 0 while it does. */
export function aheadOf(q: Ring, left: number): (Circle & { n: number; wait: number }) | null {
  const i = nextIn(q.stages, left);
  if (i < 0 || left > q.s + FORETOLD) return null;
  const { x, z, r, from } = q.stages[i];
  return { x, z, r, n: i, wait: Math.max(0, left - from) };
}
/** How far from its `x`, `z` everywhere is inside it, all the way round. */
export const radiusOf = (q: Ring, left: number) => {
  const c = circleOf(q, left);
  return Math.max(0, c.r - Math.hypot(c.x - q.x, c.z - q.z));
};
/** Whether a place is inside it then. Height doesn't count: it reaches the sky and the deepest tunnel. */
export const inRing = (q: Ring, left: number, x: number, z: number) => {
  const c = circleOf(q, left);
  return Math.hypot(x - c.x, z - c.z) < c.r;
};
