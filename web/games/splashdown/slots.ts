// The slots for whatever somebody carries, all alike: each holds a gun, or some of one kind of thing to throw or set
// down. They are always in the order of ORDER with the empty ones last, so whoever carries the same has the same row,
// however they came by it.
import { BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT } from './arms/guns.ts';
import {
  GRENADE,
  MACHINE,
  PISTOL,
  RIFLE,
  RPG,
  SENTRY,
  SNIPER,
  THING,
  isThing,
  type ThingItem,
  type Item,
} from './fight/numbers.ts';
import { THINGS } from './arms/rules.ts';
import { SLOTS, type Pocketed, type Thing } from './gear.ts';

/** What is in each, in order: a gun or a kind of thing by its number, or null for nothing. */
export type Row = readonly (Item | null)[];
export const NONE: Row = Array.from({ length: SLOTS }, () => null);
/** The number a kind of thing goes by while it is in hand, and the kind a number is, or null for a gun. */
export const itemOf = (kind: Pocketed): Item =>
  kind === 'grenades' ? GRENADE : kind === 'sentry' ? SENTRY : ((THING + THINGS.indexOf(kind)) as ThingItem);
export const kindIn = (i: Item): Pocketed | null => (i === GRENADE ? 'grenades' : i === SENTRY ? 'sentry' : thingIn(i));
/** The same, for all but water balloons and sentries. */
export const thingIn = (i: Item): Thing | null => (isThing(i) ? (THINGS[i - THING] ?? null) : null);
/** What is thrown, water balloons first and then smoke pots, and then what is set down. */
const POCKET_ORDER = ['grenades', 'smoke', 'duck', 'sentry', 'pad', 'tent', 'sprinkler'] as const;
/** Guns, the one everyone lands with after the rest, and then all of those. */
export const ORDER: readonly Item[] = [
  RIFLE,
  MACHINE,
  SNIPER,
  RPG,
  BLUNDERBUSS,
  BOUNCER,
  BUBBLES,
  SLINGSHOT,
  PISTOL,
  ...POCKET_ORDER.map(itemOf),
];
