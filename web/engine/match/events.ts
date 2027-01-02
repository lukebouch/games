// What browsers are told of a match with guns, grenades and sentries, 30 times a second. Each game adds its own.
// Positions are metres, y up, `y` of a player is their feet. Yaw 0 looks along -z and grows to the left, pitch grows
// upward, like a three.js camera with rotation order YXZ.
import type { Vec } from '../control.ts';
import type { Stance } from './wire.ts';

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

/** The rest of what every match tells of. */
export type LifeEvent<Splat> =
  /** For the splat feed. */
  | ({ e: 'out' } & Splat)
  /** Someone came in, or back. */
  | { e: 'back'; on: number; at: Vec }
  | { e: 'reload'; by: number };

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

export type PlayerView = {
  /** The coaster car they are in. */
  car?: number;
  /** Below 0 for a robot, which also has its name here. */
  id: number;
  bot?: string;
  /** The sort of player a robot is, such as Rusher or Marksman. */
  style?: string;
  /** Their room colour, an index into COLORS. Teams wear TEAM_COLORS instead. */
  color: number;
  /** RED, BLUE, or SOLO (-1). */
  team: number;
  splats: number;
  /** states.ts, and the game's own bits. */
  f: number;
  /** Left out when not ALIVE. AWAY players are ALIVE for a while. */
  p?: Stance;
  /** Goes up each time they come in, so nobody is interpolated from where they last were. */
  life: number;
};
export type MatchView<Phase, Player, Event, Before> = {
  /** Counts server ticks from 0. One view is usually 2 after the last. */
  tick: number;
  /** The music clock. */
  clock: number;
  phase: Phase;
  /** Seconds left in this phase. */
  left: number;
  /** In join order. */
  players: Player[];
  /** Grenades in the air. Left out if there are none. */
  nades?: NadeView[];
  /** Left out if there are none. */
  sentries?: SentryView[];
  /** Since the last view, in order. */
  events: Event[];
  full?: Before;
  /**
   * Who won, decided once, in the "over" phase. Several is a tie, or where
   * nobody comes back and there are no sides, the robots still in when the last person went out.
   */
  won?: string[];
};
/** A spot to look at, who pointed it out, and at which server tick. */
export type Ping = { by: number; at: number; p: Vec };

/** What only one player is told, from viewFor(). For SPECTATOR `ack` is 0 and the rest is left out. */
export type OwnView<Me, Fate> = {
  /** The latest call to your side, held in place for a few seconds. */
  ping?: Ping;
  /** The last control the server has used. Replay those after it on top of `me`. */
  ack: number;
  /**
   * Exact, unrounded state to carry on predicting from. Left out while out. It is only stepped in the `play` phase: in
   * others show it as it is, free to look around.
   */
  me?: Me;
  /** Matches PlayerView.life. When it changes, take `me` as it is and forget any smoothing. */
  life?: number;
  /** Splats since they last came in, and what they carry. */
  kit?: { streak: number; grenades: number; sentries: number };
  /** Ticks of protection left. */
  shield?: number;
  /** Who splatted them, or 0 if nobody did. Only while out. */
  by?: number;
  /** Ticks left to get back inside the ring, while outside it. */
  outside?: number;
  /** How they went out, for the rest of the match. */
  out?: Fate;
};
