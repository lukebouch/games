// What a cross may turn out to be over. The server deals them and browsers draw them (rising.ts) and say what they are.
import type { Kind } from '../gear.ts';

const one = <T>(rnd: () => number, ...of: readonly T[]): T => of[Math.floor(rnd() * of.length)];
/** Guns of gold, and whatever else is worth a walk. */
const gold = (rnd: () => number): Kind =>
  one(rnd, 'goldRifle', 'goldRifle', 'goldMachine', 'goldMachine', 'goldSniper', 'goldPistol');
const good = (rnd: () => number): Kind => one(rnd, 'jets', 'hook', 'climbers', 'smock', 'boots', 'sentry');
export type Up = {
  id: string;
  /** How often, out of their sum. Nothing comes up twice in a match. 0 is dealt some other way. */ odds: number;
  /** What there is to be had with it. */ gives(rnd: () => number): Kind[];
};
/** In an order that browsers go by, so add to the end. */
export const FINDS = [
  { id: 'savings', odds: 5, gives: r => [gold(r), good(r), 'paint'] },
  { id: 'trunk', odds: 4, gives: r => ['scuba', 'fins', one(r, 'goldPistol', 'goldSniper', 'hook')] },
  { id: 'crate', odds: 4, gives: r => ['jets', one(r, 'rpg', 'goldRifle'), 'grenades'] },
  { id: 'capsule', odds: 3, gives: r => [gold(r), 'duck', 'smoke'] },
  { id: 'boot', odds: 3, gives: () => ['key', 'boots'] },
  { id: 'mole', odds: 3.5, gives: r => ['hook', gold(r)] },
  { id: 'main', odds: 3.5, gives: r => ['climbers', one(r, 'goldMachine', 'goldRifle')] },
  { id: 'toe', odds: 3, gives: r => ['boots', 'smock', one(r, 'sniper', 'machine', 'rpg')] },
  { id: 'gnome', odds: 3, gives: r => [gold(r), 'paint'] },
  { id: 'plug', odds: 2.5, gives: r => ['scuba', good(r), 'paint'] },
  { id: 'egg', odds: 3.5, gives: r => ['radar', good(r)] },
  { id: 'jack', odds: 2.5, gives: r => ['bouncer', 'pad', gold(r)] },
  { id: 'wireless', odds: 2.5, gives: r => ['radar', gold(r), 'paint'] },
  { id: 'hand', odds: 2.5, gives: r => [gold(r), 'smock'] },
  { id: 'spade', odds: 1.5, gives: r => ['blunderbuss', 'paint', good(r)] },
  { id: 'tube', odds: 0, gives: r => [one(r, 'smock', 'paint', 'grenades')] },
  {
    id: 'hoard',
    odds: 0,
    gives: r => [
      one(r, 'goldRifle', 'goldMachine'),
      'goldSniper',
      'jets',
      one(r, 'climbers', 'hook', 'scuba'),
      'smock',
    ],
  },
] as const satisfies readonly Up[];
export type FindId = (typeof FINDS)[number]['id'];
export const numberOf = (id: FindId) => FINDS.findIndex(f => f.id === id);
/** How likely a first sketch is to lead only to a second, which always leads to the best there is. */
export const AGAIN = 0.27;
/** All of them but those dealt some other way, in the order they will come up. */
export function dealFinds(rnd: () => number): number[] {
  const left = FINDS.flatMap((f, i) => (f.odds ? [{ i, n: f.odds as number }] : []));
  const out: number[] = [];
  while (left.length) {
    let u = rnd() * left.reduce((a, f) => a + f.n, 0);
    const k = Math.max(
      0,
      left.findIndex(f => (u -= f.n) < 0),
    );
    out.push(left.splice(k, 1)[0].i);
  }
  return out;
}
