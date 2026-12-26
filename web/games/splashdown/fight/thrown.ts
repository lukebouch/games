// Grenades, which are water balloons here, and sentries. How they fly, turn and fire is the engine's
// (engine/thrown.ts); this is how far, how hard and how often here, and where one may go.
import * as G from './numbers.ts';
import type { Control } from './messages.ts';
import type { Body } from '../../../engine/body.ts';
import * as Thrown from '../../../engine/thrown.ts';
import type { World } from '../../../engine/world.ts';

export { placeFor, type Nade } from '../../../engine/thrown.ts';

export const GRENADES: Thrown.NadeSpec = { speed: G.TOSS, gravity: G.NADE_GRAVITY, fuse: G.FUSE, blast: G.BLAST };
const BALLS = G.specOf(G.RIFLE);
export const SENTRIES: Thrown.SentrySpec = {
  range: G.SENTRY_RANGE,
  arc: G.SENTRY_ARC,
  turn: G.SENTRY_TURN,
  fire: G.SENTRY_FIRE,
  speed: BALLS.speed,
  gravity: BALLS.gravity,
  behind: G.BEHIND,
};

/** A grenade leaving a player's hand, a little above where they look. */
export const toss = (b: Body, k: Control, id: number, by: number) => Thrown.toss(b, k, id, by, GRENADES);
/** Flies and bounces for a tick. True once it goes off. */
export const stepNade = (w: World, n: Thrown.Nade) => Thrown.stepNade(w, n, G.NADE_GRAVITY);

/** Whether another of that side's own, given as `mine`, is too near to put one down there. Height doesn't count. */
export function crowded(x: number, z: number, mine: Iterable<{ x: number; z: number }>): boolean {
  for (const s of mine) if (Math.hypot(s.x - x, s.z - z) < G.SENTRY_GAP) return true;
  return false;
}
