// What the match and the browser say to each other. Positions are metres, y up, `y` of a player is their feet.
// Yaw 0 looks along -z and grows to the left, pitch grows upward, like a three.js camera with rotation order YXZ.
import type { Vec } from '../../engine/control.ts';
import type * as Match from '../../engine/match/events.ts';
import { wireOf, type Packed as PackedView } from '../../engine/match/wire.ts';
import type { Body, Weapon } from './physics.ts';
import type { Ring } from './ring.ts';
import { LEVELS, MACHINE, PISTOL, SNIPER, RIFLE, type Gun, type Item, type Shooter } from './rules.ts';

export * from '../../engine/control.ts';
export { ALIVE, AWAY, CROUCHED, SHIELDED } from '../../engine/match/states.ts';
export { keptUp } from '../../engine/match/wire.ts';

// ---- Browser to server

/**
 * USE throws or places what is in hand, once for each control that has it, and DROP likewise puts down or picks up
 * their gun, in Capture the Flag. ITEM is what that is: not a press, so that a lost control can't lose a choice. ZOOM
 * is held while they look down their gun or through their binoculars, LIGHT while their flashlight is on, and GUN_LIGHT
 * while the light on their gun is, which shines only while they look down it. BRIGHT and GUN_BRIGHT are three bits each
 * for how bright the flashlight and the gun's light are, of LEVELS. MELEE uses the host’s chosen attack, whatever is in
 * hand.
 */
export const FIRE = 4;
export const RELOAD = 8;
export const ITEM = 112;
export const USE = 128;
export const ZOOM = 256;
export const LIGHT = 512;
export const BRIGHT = 57344;
export const GUN_LIGHT = 65536;
export const GUN_BRIGHT = 917504;
export const DROP = 1048576;
export const MELEE = 2097152;
export const holding = (item: Item) => item << 4;
export const itemOf = (k: { b: number }) => ((k.b >> 4) & 7) as Item;
export const bright = (level: number) => (level << 13) & BRIGHT;
export const gunBright = (level: number) => (level << 17) & GUN_BRIGHT;
/** Untrusted: past the brightest is the brightest. */
export const brightOf = (k: { b: number }) => Math.min(LEVELS - 1, (k.b & BRIGHT) >> 13);
export const gunBrightOf = (k: { b: number }) => Math.min(LEVELS - 1, (k.b & GUN_BRIGHT) >> 17);
export const ORDERS = ['Follow me', 'Attack here', 'Help me', 'Regroup', 'Defend here'] as const;
export type Order = (typeof ORDERS)[number];
export type Reply = { at: number; order: Order; bots: number[] };
// ---- Server to browser, 30 times a second. Everything here is filled by the match.

/**
 * ready: the countdown, frozen. switch: the completed round, before changing roles. over: final scores, frozen, for
 * OVER seconds before the match has a result.
 */
export type Phase = 'ready' | 'play' | 'switch' | 'over';

/**
 * Bits of PlayerView.f. SNIPING and PISTOLING say which gun they carry, both being the Machine Gun and neither the
 * Rifle. SHINING is their flashlight being on, GUNLIT the light on the gun they
 * look down, and PEERING is holding up their binoculars, all only at night. UNARMED is having put their gun down. GLARE
 * and GUN_GLARE are three bits each for how bright those lights are. The rest are the engine's
 * (engine/match/states.ts). SLOSHING is swinging their bucket.
 */
const SNIPING = 512;
export const RESPAWNING = 1024;
export const SHINING = 2048;
export const PEERING = 4096;
export const UNARMED = 8192;
const PISTOLING = 16384;
export const GUNLIT = 32768;
export const GLARE = 458752;
export const GUN_GLARE = 3670016;
export const SLOSHING = 4194304;
/** Either light of theirs is on. */
export const LIT = SHINING | GUNLIT;
export const glare = (level: number) => (level << 16) & GLARE;
export const glareOf = (f: number) => Math.min(LEVELS - 1, (f & GLARE) >> 16);
export const gunGlare = (level: number) => (level << 19) & GUN_GLARE;
export const gunGlareOf = (f: number) => Math.min(LEVELS - 1, (f & GUN_GLARE) >> 19);
export const GUN_BITS = SNIPING | PISTOLING;
const CARRYING: Record<Gun, number> = {
  [RIFLE]: 0,
  [SNIPER]: SNIPING,
  [PISTOL]: PISTOLING,
  [MACHINE]: SNIPING | PISTOLING,
};
export const gunBits = (gun: Gun) => CARRYING[gun];
export function gunOf(f: number): Gun {
  if (f & SNIPING) return f & PISTOLING ? MACHINE : SNIPER;
  return f & PISTOLING ? PISTOL : RIFLE;
}
export type PlayerView = Match.PlayerView & {
  /** Where to stand to thaw someone, ticks until they return on their own, and the rescue in progress. */
  ice?: { p: Vec; left: number; warm: number; by?: number };
  /** Their own points: splats, seconds held, captures or rescues. */
  score: number;
  outs: number;
  /** Their match rank, left out at 1. It shows on what they wear. */
  rank?: number;
};
export type BallView = Match.BallView<Shooter>;
export type Paint = Match.Paint;
export type Splat = {
  by: number;
  on: number;
  /** Caught outside Elimination's ring, so `by` is themselves. */
  ring?: 1;
  /** By paintbrush, and from behind. */
  brush?: 1;
  behind?: 1;
};
/**
 * How someone went out for good, in Elimination or in overtime: splatted, caught outside the ring, away too long, or
 * they came after it began.
 */
export type Fate = 'splat' | 'ring' | 'away' | 'late';

/** Each has an `id` one higher than the one before, over the whole match. Ignore any id not above the highest seen. */
export type GameEvent = { id: number } & (
  | Match.FightEvent<Shooter>
  | Match.LifeEvent<Splat>
  /** In Freeze Tag, follows the return of someone a teammate thawed. */
  | { e: 'thaw'; by: number; on: number }
  /**
   * Ball `b` hit a player. `n` faces back along its flight. An `out` follows, unless it is `safe`: their shield, a base
   * or friendly fire rules stopped it counting. With `brush` it was a paintbrush, and there is no ball.
   */
  | { e: 'hit'; b: number; by: number; on: number; at: Vec; n: Vec; safe?: 1; brush?: 1 }
  /** Someone started a swipe of their paintbrush. */
  | { e: 'swipe'; by: number; at: Vec }
  /** Something happened to team `of`'s flag. `by` is 0 if it went home by itself. */
  | { e: 'flag'; of: 0 | 1; by: number; did: FlagDid }
  /** The hill changed hands (see Hill.by). */
  | { e: 'hill'; by: number }
);

/** Who is in the zone. On team modes `by` and `holders` are teams, else player ids. */
export type Hill = {
  /** The last to hold it alone, or null. They keep the flag while nobody is in it. */
  by: number | null;
  /** held: `by` is scoring. contested: several sides are in it. empty: nobody is. */
  state: 'held' | 'contested' | 'empty';
  holders: number[];
};

export type FlagState = 'home' | 'carried' | 'dropped';
/**
 * take: carried off. drop: let go of. home: put back on its stand. score: brought to the other side's stand, which puts
 * it back on its own.
 */
export type FlagDid = 'take' | 'drop' | 'home' | 'score';
/** One side's flag. */
export type FlagView = {
  state: FlagState;
  p: Vec;
  /** Who carries it. */
  by?: number;
  /** Seconds until it goes home by itself, when dropped. */
  left?: number;
};

/** What an attack came to, in seconds: how long the capture took, if there was one, and the longest hold. */
export type Attempt = { captured?: number; held: number };
/** Times are in seconds. */
export type Round = {
  number: number;
  attack: number;
  /** How long the attackers have held it. */
  capture: number;
  /** In the second round of a set, what the other side made of the first. */
  beat?: Attempt;
  /** `set` is who won the set, or -1 for nobody, once its second round is over. */
  result?: Attempt & { winner: number; reason: 'capture' | 'time'; set?: number };
};

type Full = Match.Full<Paint, BallView, Splat>;
export type View = Match.MatchView<Phase, PlayerView, GameEvent, Full> & {
  /**
   * The clock ran out with the outcome still in play, so `play` goes on until it is settled, and `left` is the most
   * that can take. Only in Freeze Tag can someone splatted now come back.
   */
  overtime?: 1;
  /** Index into MAPS, and a mode from rules.ts. Never change during a match. */
  map: number;
  mode: number;
  /** [red, blue] on team modes. */
  teams?: [number, number];
  /** On hill modes. */
  hill?: Hill;
  /** Attack & Defend. */
  round?: Round;
  /** Red's flag and blue's, in Capture the Flag. */
  flags?: [FlagView, FlagView];
  /** Guns put down in Capture the Flag, each by its owner `by`. Left out if there are none. */
  guns?: { by: number; gun: Gun; p: Vec }[];
  /** Elimination's ring, the same all match. How far it reaches now is worked out from `left` (ring.ts). */
  ring?: Ring;
};
export type WireView = PackedView<View>;
export const wire = wireOf<View>();

/** `by` is 0 if they were away too long, and `out` lasts until the next round or match. */
export type Own = Match.OwnView<Body & Weapon, Fate> & {
  /** What came of the order they last gave, for a few seconds. */
  reply?: Reply;
  /** Their match rank (rules.ts rankOf) and whole match points, which last the whole match. */
  rank?: { n: number; points: number };
  /** Respawns left this round for a defender. */
  respawns?: number;
  /** Ticks until they come back. Only while out. */
  back?: number;
  /** The gun they will come back with. Only while out. */
  gun?: Gun;
  /** They may still choose their gun, by holding the other. Left out while out, when they always may. */
  pick?: 1;
};
