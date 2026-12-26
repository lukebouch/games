// Everyone in a match as the server keeps them, and what the robots and sentries they face go by.
import { Inbox } from '../../../engine/inbox.ts';
import * as G from './numbers.ts';
import * as K from './messages.ts';
import * as P from './guns.ts';

/**
 * Ticks that others are drawn behind with no lag, so balls are tested against where everyone was at least that long
 * ago.
 */
export const REWIND = G.ticks(G.BEHIND);
/** Ticks that anyone's lag can make that. */
export const MOST_REWIND = G.ticks(0.25);
/**
 * How far one control can move a player's rewind, in ticks. They say what it should be, so it only follows slowly: what
 * they say with a shot hardly counts for that shot, and one late control doesn't throw the rest out. From least to most
 * takes 3 seconds, as long as the countdown.
 */
export const FOLLOW = 0.05;

/**
 * What of a control goes on when a tick is made up without its player, what is kept when their browser starts counting
 * again, and what says that something changed slots.
 */
const BITS = { held: K.CROUCH | K.ITEM | K.ZOOM, kept: K.ITEM, moves: K.MOVE };

export type Seen = { x: number; y: number; z: number; crouch: boolean; shield: boolean };
export type Player = {
  id: number;
  color: number;
  /** A robot's name, or ''. */ bot: string;
  team: number;
  /** How many they have soaked through. */ splats: number;
  alive: boolean;
  away: boolean;
  life: number;
  shield: number;
  by: number;
  body: P.Body;
  weapon: P.Weapon;
  inbox: Inbox;
  yaw: number;
  pitch: number;
  /** Where they were at the end of the last few ticks, latest last. */
  trail: Seen[];
  /**
   * Ticks between when they saw what they shoot at and when the server gets their controls. Between REWIND, as robots'
   * always is, and MOST_REWIND.
   */
  rewind: number;
  fired: boolean;
  /** Splats since they came in, which only music and robots go by, and what they carry. */
  streak: number;
  grenades: number;
  sentries: number;
  /** Who else's water hit or went close by them lately, by id, and on which tick. */
  near: Map<number, number>;
  /** Ticks until they can throw or place again. */
  busy: number;
  /** Ticks that they can still go on without their player. */
  grace: number;
  /**
   * Ticks they have been outside the ring, and how they went out and on which tick, or `''` and -1 while they are still
   * in.
   */
  outside: number;
  fate: K.Fate | '';
  lasted: number;
};
/** Where something stands, and whose it is. */
export type Bait = { id: number; by: number; x: number; y: number; z: number };
export type Flying = P.Ball & {
  view: K.BallView;
  team: number;
  c: number;
  /** Its owner's when it was fired, all the way. */ rewind: number;
  /** Robots it has gone past close enough to feel. */ felt?: number[];
};

export const newPlayer = (id: number, color: number): Player => ({
  id,
  color,
  bot: '',
  team: G.SOLO,
  splats: 0,
  alive: false,
  away: false,
  life: 0,
  shield: 0,
  by: 0,
  body: P.newBody(0, 0, 0),
  weapon: P.newWeapon(),
  inbox: new Inbox(BITS),
  yaw: 0,
  pitch: 0,
  trail: [],
  rewind: REWIND,
  fired: false,
  streak: 0,
  grenades: 0,
  sentries: 0,
  near: new Map(),
  busy: 0,
  grace: 0,
  outside: 0,
  fate: '',
  lasted: -1,
});
/** Where someone was that many ticks ago, or as long ago as is still known. */
export const ago = (p: Player, ticks: number): Seen | undefined => p.trail[Math.max(0, p.trail.length - 1 - ticks)];
