// Everyone in a match as the server keeps them.
import { startAs, type Fighter } from '../../engine/match/fighters.ts';
import type { Ice } from './freeze.ts';
import { Inbox } from '../../engine/inbox.ts';
import { newBody, newWeapon, type Weapon } from './physics.ts';
import { BRIGHT, CROUCH, GUN_BRIGHT, GUN_LIGHT, ITEM, LIGHT, ZOOM, type Fate } from './protocol.ts';
import { BEHIND, SOLO, START_NADES, ticks } from './rules.ts';

/**
 * Ticks that others are drawn behind with no lag, so balls are tested against where everyone was at least that long
 * ago.
 */
export const REWIND = ticks(BEHIND);
/**
 * What of their buttons goes on in a tick made up for them, and what stays when their browser starts counting again.
 */
export const HELD = {
  held: CROUCH | ITEM | ZOOM | LIGHT | BRIGHT | GUN_LIGHT | GUN_BRIGHT,
  kept: ITEM,
};

/**
 * `streak` is splats since they were last out, which only music and robots go by. Being out costs only that, not what
 * they carry.
 */
export type Player = Fighter & {
  weapon: Weapon;
  outs: number;
  /** Ticks held on the hill modes. */
  held: number;
  /** Flags brought home. */
  caps: number;
  /** In Freeze Tag, rescues made and where to rescue them while frozen. */
  saves: number;
  ice?: Ice;
  /** Respawns left this round for a defender. */
  respawns?: number;
  /** Ticks until they come back, or 0. */
  back: number;
  /** Has fired in this life, which ends the opening choice of gun in Elimination. */
  shot: boolean;
  /** A light of theirs is on, and they are holding up their binoculars. Only at night. */
  peers: boolean;
  /** What their light shows of it in PlayerView.f, and 0 while it is off. */
  shine: number;
  /** Match points, and the rank they have reached (rules.ts rankOf). Being out costs neither. */
  points: number;
  rank: number;
  /**
   * Ticks outside the ring in Elimination, and how they went out for the rest of the round or match and on which
   * tick, or `''` and -1 while they are still in.
   */
  outside: number;
  fate: Fate | '';
  lasted: number;
};

export const newPlayer = (id: number, color: number): Player => ({
  ...startAs(id, color, REWIND),
  team: SOLO,
  body: newBody(0, 0, 0),
  weapon: newWeapon(),
  inbox: new Inbox(HELD),
  grenades: START_NADES,
  outs: 0,
  held: 0,
  caps: 0,
  saves: 0,
  back: 0,
  shot: false,
  peers: false,
  shine: 0,
  points: 0,
  rank: 1,
  outside: 0,
  fate: '',
  lasted: -1,
});
