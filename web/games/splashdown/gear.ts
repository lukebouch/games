// What lies about the island to be found, and how much paint guns come with and take. The server deals it out; browsers draw it.
import { GUNS, MACHINE, PISTOL, RIFLE, RPG, SNIPER, type Gun } from '../paintball/rules.ts';
import type { Held } from '../paintball/physics.ts';

/**
 * Guns, some of them of gold; tins of paint, which refill every gun carried; grenades and a sentry to set down; a smock, painted canvas to pull on, which takes one hit for whoever wears it;
 * wings for one more flight; boots to jump high in; a radar, which shows everyone near on the map; a scuba tank to breathe from under water and fins to swim fast in; a jetpack; a grappling hook;
 * and a golden key, for the gilded chests.
 */
export const KINDS = ['rifle', 'sniper', 'machine', 'rpg', 'pistol', 'goldRifle', 'goldSniper', 'goldMachine', 'goldPistol', 'paint', 'grenades', 'smock', 'sentry', 'wings', 'boots', 'radar', 'scuba', 'fins', 'jets', 'hook', 'key'] as const;
export type Kind = (typeof KINDS)[number];
/** What is worn or carried once and has a flag of its own on whoever has it. */
export const WORN = ['wings', 'boots', 'radar', 'scuba', 'fins', 'jets', 'hook', 'key'] as const satisfies readonly Kind[];
export type Worn = (typeof WORN)[number];
export const isWorn = (k: Kind): k is Worn => (WORN as readonly Kind[]).includes(k);
/** How often each is dealt, out of their sum. Pistols only lie where they were left, and keys are counted out, one for each gilded chest. */
const ODDS: Record<Kind, number> = { rifle: 20, sniper: 9, machine: 12, rpg: 4, pistol: 0, goldRifle: 1.2, goldSniper: 1.2, goldMachine: 1.2, goldPistol: 1.2, paint: 28, grenades: 15, smock: 11, sentry: 3, wings: 5, boots: 5, radar: 4, scuba: 4, fins: 2.5, jets: 3, hook: 4, key: 0 };
export const GUN_OF: Partial<Record<Kind, Gun>> = { rifle: RIFLE, sniper: SNIPER, machine: MACHINE, rpg: RPG, pistol: PISTOL, goldRifle: RIFLE, goldSniper: SNIPER, goldMachine: MACHINE, goldPistol: PISTOL };
export const isGold = (k: Kind) => k.startsWith('gold');
export const kindOf = (h: { gun: Gun; gold?: true }) => KINDS.find(k => GUN_OF[k] === h.gun && isGold(k) === !!h.gold) ?? 'pistol';
export const NAMES: Record<Kind, string> = { rifle: 'Rifle', sniper: 'Sniper', machine: 'Machine Gun', rpg: 'RPG', pistol: 'Pistol', goldRifle: 'Golden Rifle', goldSniper: 'Golden Sniper', goldMachine: 'Golden Machine Gun', goldPistol: 'Golden Pistol', paint: 'Paint tin', grenades: '2 grenades', smock: 'Paint smock', sentry: 'Sentry', wings: 'Wings', boots: 'Spring boots', radar: 'Radar', scuba: 'Scuba tank', fins: 'Fins', jets: 'Jetpack', hook: 'Grappling hook', key: 'Golden key' };
/** Something lying there, in metres, `y` being the ground under it. `n` is how many balls a gun someone left has in all. */
export type Find = { id: number; kind: Kind; p: [x: number, y: number, z: number]; n?: number };

/** How many guns anyone carries at once. */
export const SLOTS = 3;
/** The balls of each gun's in a tin of paint, by gun. Guns come with this many to spare, and take at most LOADS times as many. */
export const LOAD: Record<Gun, number> = { [RIFLE]: 30, [SNIPER]: 5, [PISTOL]: 15, [MACHINE]: 45, [RPG]: 1 };
const LOADS = 4;
export const most = (g: Gun) => LOAD[g] * LOADS;
/** A golden gun holds twice as much and refills in half the time. */
const hopperOf = (g: Gun, gold: boolean) => GUNS[g].hopper * (gold ? 2 : 1);
/** The balls that come with a gun nobody has had yet. */
export const roundsOf = (g: Gun, gold: boolean) => hopperOf(g, gold) + LOAD[g];
/** A gun with `rounds` balls in all: a full hopper first, and the rest to spare. */
export function gunWith(gun: Gun, gold = false, rounds = roundsOf(gun, gold)): Held {
  const hopper = hopperOf(gun, gold), ammo = Math.min(hopper, rounds), { reload } = GUNS[gun];
  return { gun, ammo, spare: Math.min(most(gun), rounds - ammo), cool: 0, hopper, refill: gold ? Math.round(reload / 2) : reload, ...(gold ? { gold: true as const } : {}) };
}
/** How much slower each thing carried makes them. The paint in guns weighs nothing, or shooting would speed them up. */
const WEIGHT: Record<Kind, number> = { rifle: 0.015, sniper: 0.015, machine: 0.02, rpg: 0.025, pistol: 0.005, goldRifle: 0.015, goldSniper: 0.015, goldMachine: 0.02, goldPistol: 0.005, paint: 0, grenades: 0.005, smock: 0.01, sentry: 0.02, wings: 0.01, boots: 0.005, radar: 0.005, scuba: 0.015, fins: 0.005, jets: 0.02, hook: 0.01, key: 0 };
export const weightOf = (...kinds: Kind[]) => kinds.reduce((a, k) => a + WEIGHT[k], 0);
export const inAll = (h: { ammo: number; spare?: number }) => h.ammo + (h.spare ?? 0);

/** One of View.loot's numbers for each of `n` places: nearly all have something. */
export const deal = (n: number, rnd: () => number): number[] => Array.from({ length: n }, () => {
  if (rnd() < 0.08) return 0;
  let u = rnd() * KINDS.reduce((a, k) => a + ODDS[k], 0);
  return 1 + KINDS.findIndex(k => (u -= ODDS[k]) < 0);
});
/** Puts `n` golden keys about in one of those, where there was only a tin of paint or nothing, so that no place loses what it is known for. */
export function hideKeys(loot: number[], n: number, rnd: () => number): number[] {
  const out = [...loot], plain = out.flatMap((k, i) => !k || KINDS[k - 1] === 'paint' ? [i] : []);
  for (; n > 0 && plain.length; n--) out[plain.splice(Math.floor(rnd() * plain.length), 1)[0]] = 1 + KINDS.indexOf('key');
  return out;
}
