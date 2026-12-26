// The slots for whatever somebody carries, all alike: each holds a gun, or some of one kind of thing to throw or set
// down. Which is in which is the server's to say and theirs to change. The server and browsers both move things about
// by this.
import { GRENADE, SENTRY, THING, isThing, type ThingItem, type Item } from './fight/numbers.ts';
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
/**
 * What is in two of them the other way about, either of which may be empty. The same row for a place that isn't one, or
 * for nothing to move.
 */
export function swapped(row: Row, from: number, to: number): Row {
  if (!(from < row.length && to < row.length) || row[from] === row[to]) return row;
  const out = [...row];
  out[from] = row[to];
  out[to] = row[from];
  return out;
}
