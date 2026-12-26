// What a fight has the match and the browser say to each other, which protocol.ts adds everything else on the island
// to. Positions are metres, y up, `y` of a player is their feet.
// Yaw 0 looks along -z and grows to the left, pitch grows upward, like a three.js camera with rotation order YXZ.
import type { Packed, Vec } from '../../../engine/control.ts';
import type * as Match from '../../../engine/match/events.ts';
import { wireOf } from '../../../engine/match/wire.ts';
import type { Body, Weapon } from './guns.ts';
import type { Odd } from '../arms/guns.ts';
import type { Ring } from './ring.ts';
import { MACHINE, ODD, PISTOL, RIFLE, RPG, SNIPER, type Gun, type Item } from './numbers.ts';

export * from '../../../engine/control.ts';
export { ALIVE, AWAY, CROUCHED, FIRING, GROUNDED, RELOADING } from '../../../engine/match/states.ts';
export { keptUp } from '../../../engine/match/wire.ts';

// ---- Browser to server

/**
 * USE throws or places what is in hand, once for each control that has it. DROP is a press of G and GADGET of E, for
 * whatever each is for just then. ITEM is what is in hand, three bits of it and then two more: not a press, so that a
 * lost control can't lose a choice. ZOOM is held while they look down their gun.
 */
export const FIRE = 4;
export const RELOAD = 8;
export const ITEM = 12583024;
export const USE = 128;
export const ZOOM = 256;
export const DROP = 1048576;
export const GADGET = 2097152;
export const MOVE = 1056964608;
export const holding = (item: Item) => ((item & 7) << 4) | ((item >> 3) << 22);
export const itemOf = (k: { b: number }) => (((k.b >> 4) & 7) | (((k.b >> 22) & 3) << 3)) as Item;
/**
 * What is in one of their slots changes places with what is in another, once for each control that has it, both counted
 * from 0, below 8. The same one twice moves nothing.
 */
export const moving = (from: number, to: number) => (from << 24) | (to << 27);
export const moveOf = (k: { b: number }): readonly [from: number, to: number] | null => {
  const from = (k.b >> 24) & 7;
  const to = (k.b >> 27) & 7;
  return from === to ? null : [from, to];
};
/**
 * Controls in order, oldest first, usually one. `seq` starts at 1 each time the game opens (the server forgets it on
 * join()) and goes up by 1 a tick, during the countdown and while out too. `t` is the server tick others were drawn at.
 */
export type Run = { a: 'run'; k: Packed[]; t?: number };
// ---- Server to browser, 30 times a second. Everything here is filled by the match.

/** ready: the countdown, in the plane. over: final scores, frozen, for OVER seconds before the match has a result. */
export type Phase = 'ready' | 'play' | 'over';

/**
 * Bits of PlayerView.f. SNIPING and PISTOLING say which gun they carry, both being the Machine Gun and neither the
 * Rifle, unless ROCKETING says it is the RPG. ODD_GUN is three bits more for an odd gun, counted from 1, or 0 for the
 * rest. The others are the engine's (engine/match/states.ts).
 */
const SNIPING = 512;
const PISTOLING = 16384;
const ROCKETING = 4194304;
const ODD_GUN = 58720256;
export const GUN_BITS = SNIPING | PISTOLING | ROCKETING | ODD_GUN;
const PLAIN: Partial<Record<Gun, number>> = {
  [SNIPER]: SNIPING,
  [PISTOL]: PISTOLING,
  [MACHINE]: SNIPING | PISTOLING,
  [RPG]: ROCKETING,
};
export const gunBits = (gun: Gun) => (gun >= ODD ? (gun - ODD + 1) << 23 : (PLAIN[gun] ?? 0));
export function gunOf(f: number): Gun {
  if (f & ODD_GUN) return (((f & ODD_GUN) >> 23) + ODD - 1) as Gun;
  if (f & ROCKETING) return RPG;
  if (f & SNIPING) return f & PISTOLING ? MACHINE : SNIPER;
  return f & PISTOLING ? PISTOL : RIFLE;
}
/** `splats` is how many they have soaked through. */
export type PlayerView = Match.PlayerView & {
  /** Somebody soaked them through, rather than the ring or the sea having them. */
  out?: 1;
  /**
   * Where they came by how long they lasted, from 1, in the "over" phase without sides. Those level, such as robots
   * still in, share a place.
   */
  place?: number;
};
export type BallView = Match.BallView<Gun>;
/** `gun` is one that leaves a mark of its own (numbers.ts GunSpec `leaves`). */
export type Paint = Match.Paint<Odd>;
export type Splat = {
  by: number;
  on: number;
  /** Caught outside the ring, so `by` is themselves. */
  ring?: 1;
  /** Ran out of breath under water, likewise. */
  sea?: 1;
};
/**
 * How someone went out for good: splatted, caught outside the ring, out of breath under water, away too long, or they
 * came after it began.
 */
export type Fate = 'splat' | 'ring' | 'sea' | 'away' | 'late';

/** Each has an `id` one higher than the one before, over the whole match. Ignore any id not above the highest seen. */
export type GameEvent = { id: number } & (
  | Match.FightEvent<Gun, Odd>
  | Match.LifeEvent<Splat>
  /**
   * Ball `b` hit a player. `n` faces back along its flight. An `out` follows, unless it is `safe`, as their shield or
   * friendly fire rules stopped it counting, or `wet`, as it only got them wetter.
   */
  | { e: 'hit'; b: number; by: number; on: number; at: Vec; n: Vec; safe?: 1; wet?: 1 }
);

type Full = Match.Full<Paint, BallView, Splat>;
export type View = Match.MatchView<Phase, PlayerView, GameEvent, Full> & {
  /** How many [red, blue] have still in, with sides. */
  teams?: [number, number];
  /** The ring, the same all match. How far it reaches now is worked out from `left` (ring.ts). */
  ring: Ring;
};
export const wire = wireOf<View>();
export type Own = Match.OwnView<Body & Weapon, Fate>;
