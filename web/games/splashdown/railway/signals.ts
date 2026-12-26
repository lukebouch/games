// What the train and the line say for themselves: which places it whistles for, which crossings are shut to let it by,
// and when its bell rings. All of it follows from where the train is, so nothing is sent.
import type { Now } from './plan.ts';
import { NOSE, TAIL, ahead } from './cars.ts';
import { CROSSES, LENGTH, wrap } from './line.ts';
import { TUNNELS } from './route.ts';
import type { Call } from './sounds.ts';

/**
 * How far before a crossing and a tunnel it whistles, in metres from its front, and how far on from one crossing
 * another needs no whistle of its own.
 */
const BOARD = 58;
const WARN = 46;
const SOON = 60;
/**
 * Seconds a crossing is shut for before the train gets there, how far off that can be at the most, and how far behind
 * it opens again.
 */
const AHEAD = 8;
const FAR = 75;
const CLEAR = 2;
/** How near it is to a train that is about to set off for that to shut it, in metres. */
const NEAR = 40;
/** How much further its middle goes on this run, or on the one it is about to begin. */
const left = (t: Now) =>
  t.v || !t.run || t.at < 0 ? (t.run ? t.run.leg.long - wrap((t.s - t.run.leg.s) * t.run.leg.d) : 0) : Infinity;
/** Whether it will get as far as a place `far` metres ahead of its front before it next stops. */
const reaches = (t: Now, far: number) => far <= left(t) + 0.5;
/**
 * What it whistles for in going from `was` to `now`, if anything. `from` is how far its front was from a place, and
 * `to` how far it is.
 */
const passes = (was: Now, now: Now, s: number, far: number) => {
  const from = ahead(was, s);
  const to = ahead(now, s);
  return from > far && to <= far && from - to < 12;
};
export function callFor(was: Now, now: Now): Call | null {
  if (!now.v || was.d !== now.d) return null;
  for (const q of CROSSES) {
    if (passes(was, now, q.at, BOARD) && reaches(now, BOARD)) {
      const before = CROSSES.some(o => o !== q && wrap((q.at - o.at) * now.d) < SOON);
      if (!before) return q.gates ? 'crossing' : 'long';
    }
  }
  for (const [at, l] of TUNNELS) {
    if (passes(was, now, now.d > 0 ? at : at + l, WARN) && reaches(now, WARN)) return 'long';
  }
  return null;
}
/**
 * Whether the crossing at `s` is shut. `tick` is the match's, and `was` whether it was shut right before, as it doesn't
 * open for a train that comes on slowly.
 */
export function shut(t: Now, s: number, tick: number, was = false): boolean {
  const far = ahead(t, s);
  if (far <= 0) return far > -(NOSE + TAIL + CLEAR);
  if (far > FAR || !reaches(t, far)) return false;
  const v = Math.abs(t.v);
  if (!v) return t.leaves - tick < 240 && far < NEAR;
  return far < Math.max(v * AHEAD, was ? NEAR : 14);
}
/** Its bell rings as it comes into a station, and as it leaves one. */
export function rings(t: Now): boolean {
  const v = Math.abs(t.v);
  const on = t.run ? wrap((t.s - t.run.leg.s) * t.run.leg.d) : 0;
  return v > 0.05 && (left(t) < 24 || (on < 20 && on < LENGTH / 2));
}
