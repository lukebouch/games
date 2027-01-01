// Everyone in a match as the server keeps them, and what the robots and sentries they face go by.
import type { Flying as AnyFlying } from '../../../engine/match/barrage.ts';
import { startAs, type Fighter } from '../../../engine/match/fighters.ts';
import { Inbox } from '../../../engine/inbox.ts';
import { newBody, newWeapon, type Body, type Weapon } from './guns.ts';
import { CROUCH, ITEM, ZOOM, type Fate } from './messages.ts';
import { BEHIND, campColor, SOLO, ticks, type Gun, type GunSpec } from './numbers.ts';

export { ago } from '../../../engine/match/fighters.ts';

/**
 * Ticks that others are drawn behind with no lag, so balls are tested against where everyone was at least that long
 * ago.
 */
export const REWIND = ticks(BEHIND);

/**
 * What of a control goes on when a tick is made up without its player and what is kept when their browser starts
 * counting again.
 */
const BITS = { held: CROUCH | ITEM | ZOOM, kept: ITEM };

/** `splats` is how many they have soaked through, and `streak` how many since they came in, which only music and robots go by. */
export type Player = Fighter & {
  body: Body;
  weapon: Weapon;
  /**
   * Ticks they have been outside the ring, and how they went out and on which tick, or `''` and -1 while they are still
   * in.
   */
  outside: number;
  fate: Fate | '';
  lasted: number;
  /** In an infestation: ticks until they get up on their new side, or 0, and how often they have changed sides. */
  down: number;
  turned: number;
  /** In any other match: how often they have been soaked through. */
  downs: number;
};
/** What their paint is told as: their side, or the colour of whoever began it, or without sides their own. */
export const paintOf = (teams: boolean, { team, color }: Pick<Player, 'team' | 'color'>) =>
  teams ? (campColor(team) ?? team) : color;
/** Where something stands, and whose it is. */
export type Bait = { id: number; by: number; x: number; y: number; z: number };
export type Flying = AnyFlying<Gun, GunSpec>;

export const newPlayer = (id: number, color: number): Player => ({
  ...startAs(id, color, REWIND),
  team: SOLO,
  body: newBody(0, 0, 0),
  weapon: newWeapon(),
  inbox: new Inbox(BITS),
  outside: 0,
  fate: '',
  lasted: -1,
  down: 0,
  turned: 0,
  downs: 0,
});
