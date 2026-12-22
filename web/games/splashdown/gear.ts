// What lies about the island to be found. The server deals it out; browsers draw it.
import { MACHINE, RIFLE, RPG, SNIPER, type Gun } from '../paintball/rules.ts';

/** A gun, grenades, a sentry to set down, or a smock: painted canvas to pull on, which takes one hit for whoever wears it. */
export type Kind = 'rifle' | 'sniper' | 'machine' | 'rpg' | 'grenades' | 'smock' | 'sentry';
export const KINDS: readonly Kind[] = ['rifle', 'sniper', 'machine', 'rpg', 'grenades', 'smock', 'sentry'];
/** How often each is dealt, in the order of KINDS, out of their sum. The island has about four sentries, and as many RPGs. */
const ODDS = [30, 12, 18, 4, 20, 16, 3];
export const GUN_OF: Partial<Record<Kind, Gun>> = { rifle: RIFLE, sniper: SNIPER, machine: MACHINE, rpg: RPG };
export const kindOf = (g: Gun) => KINDS.find(k => GUN_OF[k] === g);
export const NAMES: Record<Kind, string> = { rifle: 'Rifle', sniper: 'Sniper', machine: 'Machine Gun', rpg: 'RPG', grenades: '2 grenades', smock: 'Paint smock', sentry: 'Sentry' };
/** Something lying there, in metres, `y` being the ground under it. */
export type Find = { id: number; kind: Kind; p: [x: number, y: number, z: number] };

/** One of View.loot's numbers for each of `n` places: most have something. */
export const deal = (n: number, rnd: () => number): number[] => Array.from({ length: n }, () => {
  if (rnd() < 0.12) return 0;
  let u = rnd() * ODDS.reduce((a, b) => a + b);
  return 1 + ODDS.findIndex(o => (u -= o) < 0);
});
