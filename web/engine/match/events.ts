// What browsers are told of guns, grenades and sentries, which every game of ours with them says alike.
import type { Vec } from '../control.ts';

/** A ball in flight. `at` and `v` are as fired, at the end of server tick `tick`. It flies exactly as ball.ts stepBall does. */
export type BallView<Gun extends number = number> = {
  b: number;
  by: number;
  seq: number;
  tick: number;
  at: Vec;
  v: Vec;
  gun: Gun;
  /** A sentry's of theirs fired it, so no control of theirs did. */
  sentry?: 1;
};
/**
 * A mark left on the world. `by` gives the colour, and `c` is that colour's index: team with sides, else room colour,
 * so it outlives a player who left. `gun` is there if it leaves a mark of its own.
 */
export type Paint<Odd extends number = never> = { b: number; by: number; c: number; at: Vec; n: Vec; gun?: Odd };

export type FightEvent<Gun extends number = number, Odd extends number = never> =
  /**
   * A ball was fired by the control numbered `seq` of player `by`. Their own browser has already drawn it: match it up
   * by `seq` and take on its id `b`.
   */
  | ({ e: 'shot' } & BallView<Gun>)
  /**
   * Ball `b` hit the world. Water splashes instead of keeping paint. `n` is the face's normal. Draw it here even if your
   * own copy of the ball hit something else. `quiet` is part of a blast, which makes its own noise.
   */
  | ({ e: 'paint'; quiet?: 1 } & Paint<Odd>)
  | { e: 'toss'; by: number; at: Vec }
  /**
   * A grenade went off, or with `rocket` an RPG's rocket, whose blast is another size, or what `gun` fires. What it
   * painted and hit have events of their own.
   */
  | { e: 'boom'; by: number; at: Vec; rocket?: 1; gun?: Odd }
  | { e: 'placed'; by: number; at: Vec }
  /** Ball `b` of `by`'s hit a sentry of the other side. `n` faces back along its flight. */
  | { e: 'ding'; b: number; by: number; at: Vec; n: Vec }
  /** A sentry of `of`'s was broken by `by`. */
  | { e: 'wreck'; of: number; by: number; at: Vec }
  /** Ball `b` vanished without hitting anything. */
  | { e: 'gone'; b: number };

export type NadeView = { id: number; by: number; p: Vec };
/** `yaw` is the middle of its arc, `aim` and `pitch` are where it points, and `end` is there once it is nearly broken. */
export type SentryView = NadeView & { yaw: number; aim: number; pitch: number; end?: 1 };

/**
 * Everything that otherwise only arrives as events. Sent to everyone in the next view after join() or watch(): replace
 * what you have with it.
 */
export type Full<Mark, Ball, Splat> = {
  /** The highest event id this already includes. Events in the same view with a higher id still apply. */
  last: number;
  /** Oldest first, up to PAINT_KEPT. Already yours if you have the ball's id in `b`. */
  paint: Mark[];
  balls: Ball[];
  feed: Splat[];
};
