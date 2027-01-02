// What lies about the island to be found, and how much water guns come with and take. The server deals it out; browsers
// draw it.
import { MACHINE, PISTOL, RIFLE, RPG, SNIPER, specOf, type Gun } from './fight/numbers.ts';
import type { Held } from './fight/guns.ts';
import { BLUNDERBUSS, BOUNCER, BUBBLES, SLINGSHOT } from './arms/guns.ts';

/**
 * Guns, some of them of gold; jugs of water (`paint`), which bring more for every gun carried; water balloons
 * (`grenades`) and a sentry to set down; a raincoat (`smock`) to pull on, which takes the first of a soaking for
 * whoever wears it;
 * boots to climb walls and cliffs in, and others to jump high in; a radar, which shows everyone near on the map; a scuba tank to
 * breathe from under water and fins to swim fast in; a jetpack; a grappling hook;
 * and a golden key, for the gilded chests. Then guns that are each for one thing, more to throw or set down, and a bush
 * to wear, which are finds of their own (arms/).
 */
export const KINDS = [
  'rifle',
  'sniper',
  'machine',
  'rpg',
  'pistol',
  'goldRifle',
  'goldSniper',
  'goldMachine',
  'goldPistol',
  'paint',
  'grenades',
  'smock',
  'sentry',
  'climbers',
  'boots',
  'radar',
  'scuba',
  'fins',
  'jets',
  'hook',
  'key',
  'blunderbuss',
  'bouncer',
  'bubbles',
  'slingshot',
  'smoke',
  'duck',
  'pad',
  'tent',
  'sprinkler',
  'bush',
] as const;
export type Kind = (typeof KINDS)[number];
/** What is worn or carried once and has a flag of its own on whoever has it. */
export const WORN = [
  'climbers',
  'boots',
  'radar',
  'scuba',
  'fins',
  'jets',
  'hook',
  'key',
  'bush',
] as const satisfies readonly Kind[];
export type Worn = (typeof WORN)[number];
export const isWorn = (k: Kind): k is Worn => (WORN as readonly Kind[]).includes(k);
/** Guns that are each good for one thing. */
export const ODD_GUNS = ['blunderbuss', 'bouncer', 'bubbles', 'slingshot'] as const satisfies readonly Kind[];
/** What there is to throw, and to set down, besides grenades and the sentry. */
export const THROWN = ['smoke', 'duck'] as const satisfies readonly Kind[];
export const SET_DOWN = ['pad', 'tent', 'sprinkler'] as const satisfies readonly Kind[];
export type Thing = (typeof THROWN)[number] | (typeof SET_DOWN)[number];
/**
 * Everything that is carried to be thrown or set down, each kind in a slot of its own: how many come together, and how
 * many of them anyone carries.
 */
export const POCKET = {
  grenades: { n: 2, most: 6 },
  sentry: { n: 1, most: 1 },
  smoke: { n: 2, most: 4 },
  duck: { n: 2, most: 4 },
  pad: { n: 2, most: 4 },
  tent: { n: 1, most: 2 },
  sprinkler: { n: 1, most: 2 },
} as const satisfies Partial<Record<Kind, { n: number; most: number }>>;
export type Pocketed = keyof typeof POCKET;
export const isPocketed = (k: Kind): k is Pocketed => k in POCKET;
/**
 * How often each is dealt, out of their sum. Pistols only lie where they were left, and keys are counted out, one for
 * each gilded chest.
 */
const ODDS: Record<Kind, number> = {
  rifle: 20,
  sniper: 9,
  machine: 12,
  rpg: 4,
  pistol: 0,
  goldRifle: 1.2,
  goldSniper: 1.2,
  goldMachine: 1.2,
  goldPistol: 1.2,
  paint: 28,
  grenades: 15,
  smock: 11,
  sentry: 3,
  climbers: 5,
  boots: 5,
  radar: 4,
  scuba: 4,
  fins: 2.5,
  jets: 3,
  hook: 4,
  key: 0,
  blunderbuss: 2.6,
  bouncer: 2.6,
  bubbles: 2.4,
  slingshot: 2.6,
  smoke: 2.8,
  duck: 2.6,
  pad: 2.4,
  tent: 2.8,
  sprinkler: 2.4,
  bush: 2.4,
};
export const GUN_OF: Partial<Record<Kind, Gun>> = {
  rifle: RIFLE,
  sniper: SNIPER,
  machine: MACHINE,
  rpg: RPG,
  pistol: PISTOL,
  goldRifle: RIFLE,
  goldSniper: SNIPER,
  goldMachine: MACHINE,
  goldPistol: PISTOL,
  blunderbuss: BLUNDERBUSS,
  bouncer: BOUNCER,
  bubbles: BUBBLES,
  slingshot: SLINGSHOT,
};
export const isGold = (k: Kind) => k.startsWith('gold');
export const kindOf = (h: { gun: Gun; gold?: true }) =>
  KINDS.find(k => GUN_OF[k] === h.gun && isGold(k) === !!h.gold) ?? 'pistol';
export const NAMES: Record<Kind, string> = {
  rifle: 'Soaker',
  sniper: 'Long Jet',
  machine: 'Drencher',
  rpg: 'Balloon Launcher',
  pistol: 'Squirter',
  goldRifle: 'Golden Soaker',
  goldSniper: 'Golden Long Jet',
  goldMachine: 'Golden Drencher',
  goldPistol: 'Golden Squirter',
  paint: 'Water jug',
  grenades: 'Water balloons',
  smock: 'Raincoat',
  sentry: 'Sentry',
  climbers: 'Climbing boots',
  boots: 'Spring boots',
  radar: 'Radar',
  scuba: 'Scuba tank',
  fins: 'Fins',
  jets: 'Jetpack',
  hook: 'Grappling hook',
  key: 'Golden key',
  blunderbuss: 'Blunderbuss',
  bouncer: 'Bouncer',
  bubbles: 'Bubble Blower',
  slingshot: 'Slingshot',
  smoke: 'Smoke pots',
  duck: 'Decoy ducks',
  pad: 'Bounce pads',
  tent: 'Pop-up tent',
  sprinkler: 'Sprinkler',
  bush: 'Bush',
};
/**
 * Something lying there, in metres, `y` being the ground under it. `n` is how many balls a gun someone left has in all,
 * or how many there are of what is thrown or set down.
 */
export type Find = { id: number; kind: Kind; p: [x: number, y: number, z: number]; n?: number };

/** What spring boots add to a jump, in metres a second: up onto what takes others a climb. */
export const SPRING = 3.6;
/** How many slots anyone has for what they carry, a gun or a kind of thing in each. */
export const SLOTS = 6;
/** The most guns a robot carries, and kinds of things, which is about what it finds a use for. */
export const ROBOT = { guns: 3, kinds: 2 };
/**
 * The balls of each gun's in a jug of water, by gun. Guns come with this many to spare, and take at most LOADS times as
 * many.
 */
export const LOAD: Record<number, number> = {
  [RIFLE]: 30,
  [SNIPER]: 5,
  [PISTOL]: 15,
  [MACHINE]: 45,
  [RPG]: 1,
  [BLUNDERBUSS]: 6,
  [BOUNCER]: 15,
  [BUBBLES]: 21,
  [SLINGSHOT]: 8,
};
const LOADS = 4;
export const most = (g: Gun) => LOAD[g] * LOADS;
/** A golden gun holds twice as much and refills in half the time. */
const hopperOf = (g: Gun, gold: boolean) => specOf(g).hopper * (gold ? 2 : 1);
/** The balls that come with a gun nobody has had yet. */
export const roundsOf = (g: Gun, gold: boolean) => hopperOf(g, gold) + LOAD[g];
/** A gun with `rounds` balls in all: a full hopper first, and the rest to spare. */
export function gunWith(gun: Gun, gold = false, rounds = roundsOf(gun, gold)): Held {
  const hopper = hopperOf(gun, gold);
  const ammo = Math.min(hopper, rounds);
  const { reload } = specOf(gun);
  return {
    gun,
    ammo,
    spare: Math.min(most(gun), rounds - ammo),
    cool: 0,
    hopper,
    refill: gold ? Math.round(reload / 2) : reload,
    ...(gold ? { gold: true as const } : {}),
  };
}
/** How much slower each thing carried makes them. The water in guns weighs nothing, or shooting would speed them up. */
const WEIGHT: Record<Kind, number> = {
  rifle: 0.015,
  sniper: 0.015,
  machine: 0.02,
  rpg: 0.025,
  pistol: 0.005,
  goldRifle: 0.015,
  goldSniper: 0.015,
  goldMachine: 0.02,
  goldPistol: 0.005,
  paint: 0,
  grenades: 0.005,
  smock: 0.01,
  sentry: 0.02,
  climbers: 0.005,
  boots: 0.005,
  radar: 0.005,
  scuba: 0.015,
  fins: 0.005,
  jets: 0.02,
  hook: 0.01,
  key: 0,
  blunderbuss: 0.02,
  bouncer: 0.015,
  bubbles: 0.01,
  slingshot: 0.005,
  smoke: 0.005,
  duck: 0.005,
  pad: 0.01,
  tent: 0.015,
  sprinkler: 0.02,
  bush: 0.01,
};
export const weightOf = (...kinds: Kind[]) => kinds.reduce((a, k) => a + WEIGHT[k], 0);
export const inAll = (h: { ammo: number; spare?: number }) => h.ammo + (h.spare ?? 0);

/** One of View.loot's numbers for each of `n` places: nearly all have something. */
export const deal = (n: number, rnd: () => number): number[] =>
  Array.from({ length: n }, () => {
    if (rnd() < 0.08) return 0;
    let u = rnd() * KINDS.reduce((a, k) => a + ODDS[k], 0);
    return 1 + KINDS.findIndex(k => (u -= ODDS[k]) < 0);
  });
/**
 * Puts `n` golden keys about in one of those, where there was only a jug of water or nothing, so that no place loses
 * what it is known for.
 */
export function hideKeys(loot: number[], n: number, rnd: () => number): number[] {
  const out = [...loot];
  const plain = out.flatMap((k, i) => (!k || KINDS[k - 1] === 'paint' ? [i] : []));
  for (; n > 0 && plain.length; n--)
    out[plain.splice(Math.floor(rnd() * plain.length), 1)[0]] = 1 + KINDS.indexOf('key');
  return out;
}
