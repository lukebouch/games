// Elimination's ring holds still, then closes at a walk. A level can suggest places for the final few metres.
// The server and browsers work out the radius from the time left, so only the starting circle and duration are sent.
import { defenseField } from './maps/defense.ts';
import * as G from './rules.ts';
import { groundAt, overlaps, type World } from '../../engine/world.ts';

/**
 * `x` and `z` are its middle, `r` how far out it starts, and `s` the seconds at the end of the match over which it
 * closes.
 */
export type Ring = { x: number; z: number; r: number; s: number };

/** Keep half the matches on open ground in the middle half, even on fields with special endings. */
export function ringFor(w: World, minutes: number, rnd: () => number): Ring {
  let x = 0;
  let z = 0;
  const ends = w.ringEnds;
  const pick = ends?.length ? 2 * rnd() : 0;
  if (ends && pick >= 1) {
    const end = ends[Math.min(ends.length - 1, Math.floor((pick - 1) * ends.length))];
    x = end.x;
    z = end.z;
  } else {
    for (let i = 0; i < 60; i++) {
      const tx = ((rnd() - 0.5) * w.w) / 2;
      const tz = ((rnd() - 0.5) * w.d) / 2;
      const y = groundAt(w, tx, tz);
      // Room to stand, so the last of it isn't inside a wall.
      if (!overlaps(w, tx - G.HALF, y + 0.05, tz - G.HALF, tx + G.HALF, y + G.TALL, tz + G.HALF)) {
        x = tx;
        z = tz;
        break;
      }
    }
  }
  const r = Math.hypot(w.w / 2 + Math.abs(x), w.d / 2 + Math.abs(z));
  return { x, z, r, s: Math.min(minutes * 60, r / G.RING_PACE) };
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
  if (mode === G.ATTACK_DEFEND) return defenseField(w);
  if ((!G.isElimination(mode) && mode !== G.EXPLORE) || !w.bases.length) return w;
  let f = open.get(w);
  if (!f) open.set(w, (f = { ...w, bases: [] }));
  return f;
}
