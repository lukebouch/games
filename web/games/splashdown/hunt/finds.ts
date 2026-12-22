// What a cross may turn out to be over. The server deals them and browsers draw them (rising.ts) and say what they are.
import type { Kind } from '../gear.ts';

const one = <T>(rnd: () => number, ...of: readonly T[]): T => of[Math.floor(rnd() * of.length)];
/** Guns of gold, and whatever else is worth a walk. */
const gold = (rnd: () => number): Kind => one(rnd, 'goldRifle', 'goldRifle', 'goldMachine', 'goldMachine', 'goldSniper', 'goldPistol'), good = (rnd: () => number): Kind => one(rnd, 'jets', 'hook', 'wings', 'smock', 'boots', 'sentry');
export type Up = {
  id: string; /** What whoever dug it up is told. */ line: string; /** How often, out of their sum. Nothing comes up twice in a match. 0 is dealt some other way. */ odds: number;
  /** What there is to be had with it. */ gives(rnd: () => number): Kind[];
};
/** In an order that badges and browsers go by, so add to the end. */
export const FINDS = [
  { id: 'savings', line: 'Somebody’s savings. They were good at it', odds: 5, gives: r => [gold(r), good(r), 'paint'] },
  { id: 'trunk', line: 'A diver’s trunk. It is very dry in here', odds: 4, gives: r => ['scuba', 'fins', one(r, 'goldPistol', 'goldSniper', 'hook')] },
  { id: 'crate', line: 'This way up, it says. It was not', odds: 4, gives: r => ['jets', one(r, 'rpg', 'goldRifle'), 'grenades'] },
  { id: 'capsule', line: 'A time capsule. It says to wait until last Tuesday', odds: 3, gives: r => [gold(r), 'duck', 'smoke'] },
  { id: 'boot', line: 'An old boot. There is something in the toe', odds: 3, gives: () => ['key', 'boots'] },
  { id: 'mole', line: 'He was asleep', odds: 3.5, gives: r => ['hook', gold(r)] },
  { id: 'main', line: 'That was the water main', odds: 3.5, gives: r => ['wings', one(r, 'goldMachine', 'goldRifle')] },
  { id: 'toe', line: 'It is a toe. The rest goes down a long way', odds: 3, gives: r => ['boots', 'smock', one(r, 'sniper', 'machine', 'rpg')] },
  { id: 'gnome', line: 'He has been holding this for somebody', odds: 3, gives: r => [gold(r), 'paint'] },
  { id: 'plug', line: 'It is a plug. Perhaps put it back', odds: 2.5, gives: r => ['scuba', good(r), 'paint'] },
  { id: 'egg', line: 'It thinks you are its mother', odds: 3.5, gives: r => ['radar', good(r)] },
  { id: 'jack', line: 'Somebody went to a lot of trouble over that', odds: 2.5, gives: r => ['bouncer', 'pad', gold(r)] },
  { id: 'wireless', line: 'A wireless. It has been on the whole time', odds: 2.5, gives: r => ['radar', gold(r), 'paint'] },
  { id: 'hand', line: 'He has been waiting to hand this in', odds: 2.5, gives: r => [gold(r), 'smock'] },
  { id: 'spade', line: 'Another spade. Somebody else gave up here', odds: 1.5, gives: r => ['blunderbuss', 'paint', good(r)] },
  { id: 'tube', line: 'Another sketch. Whoever drew it has not finished with you', odds: 0, gives: r => [one(r, 'smock', 'paint', 'grenades')] },
  { id: 'hoard', line: 'So that is what all the drawing was about', odds: 0, gives: r => [one(r, 'goldRifle', 'goldMachine'), 'goldSniper', 'jets', one(r, 'wings', 'hook', 'scuba'), 'smock'] },
] as const satisfies readonly Up[];
export type FindId = (typeof FINDS)[number]['id'];
export const numberOf = (id: FindId) => FINDS.findIndex(f => f.id === id);
/** How likely a first sketch is to lead only to a second, which always leads to the best there is. */
export const AGAIN = 0.27;
/** All of them but those dealt some other way, in the order they will come up. */
export function dealFinds(rnd: () => number): number[] {
  const left = FINDS.flatMap((f, i) => (f.odds ? [{ i, n: f.odds as number }] : [])), out: number[] = [];
  while (left.length) { let u = rnd() * left.reduce((a, f) => a + f.n, 0); const k = Math.max(0, left.findIndex(f => (u -= f.n) < 0)); out.push(left.splice(k, 1)[0].i); }
  return out;
}
