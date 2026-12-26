// Elimination's ring holds still, then closes at a walk. A level can suggest places for the final few metres.
// The server and browsers work out the radius from the time left, so only the starting circle and duration are sent.
import { defenseField } from './maps/defense.ts';
import { ATTACK_DEFEND, EXPLORE, HALF, RING_PACE, TALL, isElimination } from './rules.ts';
import { groundAt, overlaps, type World } from '../../engine/world.ts';

/**
 * `x` and `z` are its middle, `r` how far out it starts, and `s` the seconds at the end of the match over which it
 * closes.
 */
export type Ring = { x: number; z: number; r: number; s: number };

/** Keep half the matches on open ground in the middle half, even on fields with special endings. */
export function ringFor(w: World, minutes: number, rnd: () => number): Ring {
  const ends = w.ringEnds;
  const pick = ends?.length ? 2 * rnd() : 0;
  const { x, z } =
    ends && pick >= 1 ? ends[Math.min(ends.length - 1, Math.floor((pick - 1) * ends.length))] : openGround(w, rnd);
  const r = Math.hypot(w.w / 2 + Math.abs(x), w.d / 2 + Math.abs(z));
  return { x, z, r, s: Math.min(minutes * 60, r / RING_PACE) };
}
/** Somewhere in the middle half with room to stand, so the last of a ring there isn't inside a wall. */
function openGround(w: World, rnd: () => number) {
  for (let i = 0; i < 60; i++) {
    const x = ((rnd() - 0.5) * w.w) / 2;
    const z = ((rnd() - 0.5) * w.d) / 2;
    const y = groundAt(w, x, z);
    if (!overlaps(w, x - HALF, y + 0.05, z - HALF, x + HALF, y + TALL, z + HALF)) return { x, z };
  }
  return { x: 0, z: 0 };
}
/** How far out it reaches with `left` seconds of the match to go. */
export const radiusOf = (q: Ring, left: number) => (left >= q.s ? q.r : (q.r * Math.max(0, left)) / q.s);
/** Whether a place is inside it then. Height doesn't count: it reaches the sky and the deepest tunnel. */
export const inRing = (q: Ring, left: number, x: number, z: number) => Math.hypot(x - q.x, z - q.z) < radiusOf(q, left);

const open = new WeakMap<World, World>();
/**
 * The map as a mode plays it: in Elimination and Explore its bases are ordinary ground, open to all. The same each
 * time, so what is worked out from a map is kept.
 */
export function fieldFor(w: World, mode: number): World {
  if (mode === ATTACK_DEFEND) return defenseField(w);
  if ((!isElimination(mode) && mode !== EXPLORE) || !w.bases.length) return w;
  let f = open.get(w);
  if (!f) open.set(w, (f = { ...w, bases: [] }));
  return f;
}
