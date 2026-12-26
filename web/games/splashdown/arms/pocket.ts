// What somebody carries to throw or set down, any number of kinds of it, and the slot that each of those and each gun
// of theirs is in. Grenades and sentries are counted on whoever carries them (players.ts), and the rest on the body, so
// that their browser has it too.
import type { Player } from '../fight/players.ts';
import { isGun, type Held } from '../fight/guns.ts';
import { GRENADE, SENTRY, type Item } from '../fight/numbers.ts';
import { POCKET, SLOTS, type Pocketed, type Thing } from '../gear.ts';
import type { Jumper } from '../jumper.ts';
import { NONE, ORDER, thingIn } from '../slots.ts';

/** How many they have of each kind of Splashdown's own, with none left out. */
export type Things = { readonly [K in Thing]?: number };

/** How many of a kind they have. */
export function manyOf(p: Player, kind: Pocketed) {
  if (kind === 'grenades') return p.grenades;
  return kind === 'sentry' ? p.sentries : ((p.body as Jumper).things?.[kind] ?? 0);
}
/** Has them carry `n` of a kind, however many they had. */
export function pocket(p: Player, kind: Pocketed, n: number) {
  if (kind === 'grenades') {
    p.grenades = n;
    return;
  }
  if (kind === 'sentry') {
    p.sentries = n;
    return;
  }
  const b = p.body as Jumper;
  const { [kind]: _, ...rest } = b.things ?? {};
  const things: Things = n > 0 ? { ...rest, [kind]: n } : rest;
  if (Object.keys(things).length) b.things = things;
  else delete b.things;
}
/** All pocketed item kinds, computed once. */
export const POCKET_KINDS = Object.keys(POCKET) as Pocketed[];
/** Every kind of them they have some of. */
export const kindsOf = (p: Player): Pocketed[] => POCKET_KINDS.filter(k => manyOf(p, k) > 0);
const guns = (p: Player) => p.weapon.bag?.length ?? 1;
/** How many slots what they carry takes. */
export function taken(p: Player): number {
  let n = guns(p);
  for (let i = 0; i < POCKET_KINDS.length; i++) {
    if (manyOf(p, POCKET_KINDS[i]) > 0) n++;
  }
  return n;
}
/** Whether they have room for one more of a kind: on top of those they have, or in a slot of its own. */
export function hasRoom(p: Player, kind: Pocketed) {
  const n = manyOf(p, kind);
  return n ? n < POCKET[kind].most : taken(p) < SLOTS;
}

function has(p: Player, i: Item) {
  if (isGun(i)) return p.weapon.bag ? p.weapon.bag.some(h => h.gun === i) : p.weapon.gun === i;
  if (i === GRENADE) return p.grenades > 0;
  if (i === SENTRY) return p.sentries > 0;
  const kind = thingIn(i);
  return !!kind && !!(p.body as Jumper).things?.[kind];
}
/** What somebody carried and where they had it, when it was last settled. */
type Settled = {
  slots: readonly (Item | null)[] | undefined;
  bag: readonly Held[] | undefined;
  gun: Item;
  grenades: number;
  sentries: number;
  things: Things | undefined;
};
const settled = new WeakMap<Player, Settled>();
/** Whether nothing has come to it or gone from it since. */
function same(p: Player, was: Settled) {
  const b = p.body as Jumper;
  const { bag, gun } = p.weapon;
  return (
    !!b.slots &&
    was.slots === b.slots &&
    was.bag === bag &&
    was.gun === gun &&
    was.grenades === p.grenades &&
    was.sentries === p.sentries &&
    was.things === b.things
  );
}
/**
 * Puts what they carry in their slots, in the order of slots.ts ORDER, whatever came to it or went from it since. The
 * row is only replaced when something in it changed.
 */
export function settle(p: Player) {
  const b = p.body as Jumper;
  const prev = settled.get(p);
  if (prev && same(p, prev)) return;
  const all = ORDER.filter(i => has(p, i));
  const row = NONE.map((_, n) => all[n] ?? null);
  if (!b.slots || row.some((i, n) => i !== b.slots![n])) b.slots = row;
  const { bag, gun } = p.weapon;
  const { grenades, sentries } = p;
  settled.set(p, { slots: b.slots, bag, gun, grenades, sentries, things: b.things });
}
