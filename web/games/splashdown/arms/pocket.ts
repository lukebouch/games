// What somebody carries to throw or set down, any number of kinds of it, and the slot that each of those and each gun
// of theirs is in. Grenades and sentries are counted on whoever carries them (players.ts), and the rest on the body, so
// that their browser has it too.
import type { Player } from '../fight/players.ts';
import { isGun, type Held } from '../fight/guns.ts';
import { GRENADE, SENTRY, type Item } from '../fight/numbers.ts';
import { POCKET, SLOTS, type Pocketed, type Thing } from '../gear.ts';
import type { Jumper } from '../jumper.ts';
import { NONE, itemOf, thingIn } from '../slots.ts';
import { THINGS } from './rules.ts';

/** How many they have of each kind of Splashdown's own, with none left out. */
export type Things = { readonly [K in Thing]?: number };

/** How many of a kind they have. */
export const manyOf = (p: Player, kind: Pocketed) =>
  kind === 'grenades' ? p.grenades : kind === 'sentry' ? p.sentries : ((p.body as Jumper).things?.[kind] ?? 0);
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

const has = (p: Player, i: Item) =>
  isGun(i)
    ? p.weapon.bag
      ? p.weapon.bag.some(h => h.gun === i)
      : p.weapon.gun === i
    : i === GRENADE
      ? p.grenades > 0
      : i === SENTRY
        ? p.sentries > 0
        : ((k: Thing | null) => !!k && !!(p.body as Jumper).things?.[k])(thingIn(i));
const settled = new WeakMap<
  Player,
  {
    slots: readonly (Item | null)[] | undefined;
    bag: readonly Held[] | undefined;
    gun: Item;
    g: number;
    s: number;
    things: Things | undefined;
  }
>();
/**
 * Puts what they carry in their slots, whatever came to it or went from it since: what is gone leaves a gap, nothing
 * else moves, and what is new goes in the first that is empty.
 * So what took the place of something, with every slot full, is in the very slot that was in.
 */
export function settle(p: Player) {
  const b = p.body as Jumper;
  const m = p.weapon;
  const prev = settled.get(p);
  if (
    prev &&
    b.slots &&
    prev.slots === b.slots &&
    prev.bag === m.bag &&
    prev.gun === m.gun &&
    prev.g === p.grenades &&
    prev.s === p.sentries &&
    prev.things === b.things
  )
    return;
  const was = b.slots ?? NONE;
  let now: (Item | null)[] | null = b.slots ? null : [...NONE];
  for (let i = 0; i < SLOTS; i++) {
    const at = was[i];
    if (at !== null && !has(p, at)) (now ??= [...was])[i] = null;
  }
  const put = (i: Item) => {
    if ((now ?? was).includes(i)) return;
    const at = (now ??= [...was]).indexOf(null);
    if (at >= 0) now[at] = i;
  };
  if (m.bag) {
    for (const h of m.bag) put(h.gun);
  } else {
    put(m.gun);
  }
  if (p.grenades > 0) put(GRENADE);
  if (p.sentries > 0) put(SENTRY);
  if (b.things) {
    for (const k of THINGS) {
      if (b.things[k]) put(itemOf(k));
    }
  }
  if (now) b.slots = now;
  if (prev) {
    prev.slots = b.slots;
    prev.bag = m.bag;
    prev.gun = m.gun;
    prev.g = p.grenades;
    prev.s = p.sentries;
    prev.things = b.things;
  } else {
    settled.set(p, { slots: b.slots, bag: m.bag, gun: m.gun, g: p.grenades, s: p.sentries, things: b.things });
  }
}
