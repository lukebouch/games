// Grenades, which are water balloons here, and sentries. How they fly, turn and fire is the engine's
// (engine/thrown.ts); this is how far, how hard and how often here, and where one may go.
import * as G from './numbers.ts';
import type { Control } from './messages.ts';
import type { Target } from '../../../engine/ball.ts';
import type { Body } from '../../../engine/body.ts';
import * as Thrown from '../../../engine/thrown.ts';
import type { World } from '../../../engine/world.ts';

export {
  placeFor,
  SENTRY_EYE,
  SENTRY_TALL,
  SENTRY_WIDE,
  strikes,
  type Nade,
  type Sentry,
} from '../../../engine/thrown.ts';
type Spot = { x: number; y: number; z: number };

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
/** Whether a blast of `reach` metres reaches someone: near enough, and not behind something. */
export const blasts = (w: World, n: Spot, p: Target, reach = G.BLAST) => Thrown.blasts(w, n, p, reach);
/** Where a blast of `reach` metres leaves water, flung `marks` ways spread evenly all round. */
export const sprayed = (w: World, n: Spot, reach = G.BLAST, marks = 14) => Thrown.sprayed(w, n, reach, marks);
/** Turns a sentry to the nearest of these it can see in its arc. True if it fires now. */
export const stepSentry = (w: World, s: Thrown.Sentry, foes: Iterable<Body>) => Thrown.stepSentry(w, s, foes, SENTRIES);

/** Whether another of that side's own, given as `mine`, is too near to put one down there. Height doesn't count. */
export function crowded(x: number, z: number, mine: Iterable<{ x: number; z: number }>): boolean {
  for (const s of mine) if (Math.hypot(s.x - x, s.z - z) < G.SENTRY_GAP) return true;
  return false;
}
