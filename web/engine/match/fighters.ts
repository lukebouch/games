// Everyone in a match as the server keeps them, whatever the game, and where each of them lately was, as balls are
// tested against what whoever fired saw.
import { clamp, toward } from '../../kit/math.ts';
import type { Body } from '../body.ts';
import type { Inbox, Step } from '../inbox.ts';
import { ticks } from '../numbers.ts';
import type { Someone } from '../robots/someone.ts';

/** Ticks that anyone's lag can have others drawn behind. */
export const MOST_REWIND = ticks(0.25);
/**
 * How far one control can move a player's rewind, in ticks. They say what it should be, so it only follows slowly: what
 * they say with a shot hardly counts for that shot, and one late control doesn't throw the rest out. From least to most
 * takes 3 seconds, as long as the countdown.
 */
export const FOLLOW = 0.05;

export type Seen = { x: number; y: number; z: number; crouch: boolean; shield: boolean };
export type Fighter = Omit<Someone, 'team'> & {
  team: number;
  color: number;
  /** A robot's name, or ''. */
  bot: string;
  away: boolean;
  inbox: Inbox;
  pitch: number;
  /** Where they were at the end of the last few ticks of this life, latest last. */
  trail: Seen[];
  /**
   * Ticks between when they saw what they shoot at and when the server gets their controls. Between the least there is,
   * as robots' always is, and MOST_REWIND.
   */
  rewind: number;
  /** They have fired since everyone was last told. */
  fired: boolean;
  /** Who else's paint hit or went close by them lately, by id, and on which tick. */
  near: Map<number, number>;
  /** Ticks that they can still go on without their player. */
  grace: number;
};

/** What everyone starts out as, but for their body, weapon and inbox. `rewind` is the least there is. */
export const startAs = (id: number, color: number, rewind: number) => ({
  id,
  color,
  bot: '',
  splats: 0,
  alive: false,
  away: false,
  life: 0,
  shield: 0,
  by: 0,
  yaw: 0,
  pitch: 0,
  trail: [] as Seen[],
  rewind,
  fired: false,
  streak: 0,
  grenades: 0,
  sentries: 0,
  near: new Map<number, number>(),
  busy: 0,
  grace: 0,
});

/** Where someone was that many ticks ago, or as long ago as is still known. */
export const ago = ({ trail }: { trail: readonly Seen[] }, back: number): Seen | undefined =>
  trail[Math.max(0, trail.length - 1 - back)];
/** Keeps where they have got to this tick. */
export function leaveTrail(p: { body: Body; shield: number; trail: Seen[] }) {
  const { x, y, z, crouch } = p.body;
  p.trail.push({ x, y, z, crouch, shield: p.shield > 0 });
  if (p.trail.length > MOST_REWIND + 1) p.trail.shift();
}

/** What a person does this tick: what their browser sent, or once they are gone what they last did. */
export const stepsOf = (p: Fighter): Step[] => (p.away ? [{ seq: 0, k: p.inbox.held }] : p.inbox.next());
/** Whether a control says that whoever sent it is there: it does something, or looks round. `buttons` are those that count. */
export const isStirring = (p: Fighter, { k }: Step, buttons: number) =>
  !!(k.side || k.fwd || k.b & buttons || k.yaw !== p.yaw || k.pitch !== p.pitch);
/** Has them look where a control says, and takes what it says of how far behind they see others. `least` is the least that is. */
export function look(p: Fighter, { seq, k, t }: Step, now: number, least: number) {
  if (seq) {
    p.yaw = k.yaw;
    p.pitch = k.pitch;
  }
  if (typeof t === 'number') p.rewind = toward(p.rewind, clamp(now - t, least, MOST_REWIND), FOLLOW);
}
