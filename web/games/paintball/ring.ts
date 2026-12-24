// Elimination's ring holds still, then closes at a walk. A level can suggest places for the final few metres.
// The server and browsers work out the radius from the time left, so only the starting circle and duration are sent.
import { defenseField } from './maps/defense.ts';
import * as G from './rules.ts';
import { clamp, lerp } from '../../kit/math.ts';
import { groundAt, overlaps, type World } from './world.ts';

/** `x` and `z` are its middle, `r` how far out it starts, and `s` the seconds at the end of the match over which it closes. */
export type Ring = { x: number; z: number; r: number; s: number; /** For a ring that stops on its way in: the circle it starts as, then each it closes to, all of them round `x`, `z`. */ stages?: Stage[] };
export type Circle = { x: number; z: number; r: number };
/** It closes to this circle between `from` and `to` seconds left, and holds still until the next one's `from`. */
export type Stage = Circle & { from: number; to: number };

/** Keep half the matches on open ground in the middle half, even on fields with special endings. */
export function ringFor(w: World, minutes: number, rnd: () => number): Ring {
  let x = 0, z = 0;
  const ends = w.ringEnds, pick = ends?.length ? 2 * rnd() : 0;
  if (ends && pick >= 1) {
    const end = ends[Math.min(ends.length - 1, Math.floor((pick - 1) * ends.length))];
    x = end.x; z = end.z;
  } else for (let i = 0; i < 60; i++) {
    const tx = (rnd() - 0.5) * w.w / 2, tz = (rnd() - 0.5) * w.d / 2, y = groundAt(w, tx, tz);
    // Room to stand, so the last of it isn't inside a wall.
    if (!overlaps(w, tx - G.HALF, y + 0.05, tz - G.HALF, tx + G.HALF, y + G.TALL, tz + G.HALF)) { x = tx; z = tz; break; }
  }
  const r = Math.hypot(w.w / 2 + Math.abs(x), w.d / 2 + Math.abs(z));
  return { x, z, r, s: Math.min(minutes * 60, r / G.RING_PACE) };
}
/** The stage it closes to next, or is closing to, or -1 once there are no more. */
const nextIn = (stages: Stage[], left: number) => stages.findIndex((s, i) => i > 0 && left > s.to);
/** Where it is with `left` seconds of the match to go. */
export function circleOf(q: Ring, left: number): Circle {
  if (!q.stages) return { x: q.x, z: q.z, r: left >= q.s ? q.r : q.r * Math.max(0, left) / q.s };
  const i = nextIn(q.stages, left);
  if (i < 0) { const { x, z, r } = q.stages.at(-1)!; return { x, z, r }; }
  const a = q.stages[i - 1], b = q.stages[i], k = left === Infinity ? 0 : clamp((b.from - left) / (b.from - b.to), 0, 1);
  return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), r: lerp(a.r, b.r, k) };
}
/** Whether it is on the move then. */
export const isClosing = (q: Ring, left: number) => q.stages ? (i => i > 0 && left <= q.stages[i].from)(nextIn(q.stages, left)) : left <= q.s;
/** Seconds before a ring in stages first closes that the circle it closes to is shown. Each after that shows as soon as the one before is reached. */
export const FORETOLD = 60;
/** For a ring in stages, the circle it closes to next, once that is shown, and how long until it starts to: 0 while it does. */
export function aheadOf(q: Ring, left: number): Circle & { n: number; wait: number } | null {
  const i = q.stages ? nextIn(q.stages, left) : -1;
  if (i < 0 || left > q.s + FORETOLD) return null;
  const { x, z, r, from } = q.stages![i];
  return { x, z, r, n: i, wait: Math.max(0, left - from) };
}
/** How far from its `x`, `z` everywhere is inside it, all the way round. */
export const radiusOf = (q: Ring, left: number) => { const c = circleOf(q, left); return Math.max(0, c.r - Math.hypot(c.x - q.x, c.z - q.z)); };
/** Whether a place is inside it then. Height doesn't count: it reaches the sky and the deepest tunnel. */
export const inRing = (q: Ring, left: number, x: number, z: number) => { const c = circleOf(q, left); return Math.hypot(x - c.x, z - c.z) < c.r; };

const open = new WeakMap<World, World>();
/** The map as a mode plays it: in Elimination and Explore its bases are ordinary ground, open to all. The same each time, so what is worked out from a map is kept. */
export function fieldFor(w: World, mode: number): World {
  if (mode === G.ATTACK_DEFEND) return defenseField(w);
  if ((!G.isElimination(mode) && mode !== G.EXPLORE) || !w.bases.length) return w;
  let f = open.get(w);
  if (!f) open.set(w, f = { ...w, bases: [] });
  return f;
}
