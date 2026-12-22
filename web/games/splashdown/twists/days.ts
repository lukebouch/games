// What is different about today. Nearly every match has one surprise, settled as it starts: something everyone has, something about what lies around, or something that comes out of the sky.
import { PISTOL, RPG, SNIPER } from '../../paintball/rules.ts';
import { GUN_OF, KINDS, isGold, type Kind, type Worn } from '../gear.ts';

export type Day = {
  name: string;
  /** What it means for whoever plays, said as the match starts. */ about: string;
  /** What everyone has on from the start. It is never left lying about when they go out, as nobody lacks it. */ worn?: readonly Worn[];
  /** How many grenades each starts with. */ grenades?: number;
  /** What lies there in place of what was dealt. */ swap?(k: Kind, rnd: () => number): Kind;
  /** Supply drops come all through the match, not only as the ring closes. */ airmail?: true;
  /** What goes on by itself (server.ts and show.ts). */ goes?: 'rollcall' | 'wanted' | 'stars' | 'parade';
};
/** The golden one of a gun, or for one of the odd ones, which there are none of, a golden rifle. */
const goldOf = (k: Kind): Kind => GUN_OF[k] === undefined || isGold(k) ? k : KINDS.find(g => isGold(g) && GUN_OF[g] === GUN_OF[k]) ?? (GUN_OF[k] === RPG ? k : 'goldRifle');

/** The first is a day like any other. They are kept by number, in settings and in what is sent, so add to the end. */
export const DAYS: readonly Day[] = [
  { name: 'An ordinary day', about: 'Nothing out of the way' },
  { name: 'Wings Day', about: 'Everyone has wings. Jump off something high and press jump again', worn: ['wings'] },
  { name: 'Spring Day', about: 'Everyone has spring boots, so mind your head', worn: ['boots'] },
  { name: 'Hook Day', about: 'Everyone has a grappling hook', worn: ['hook'] },
  { name: 'Jetpack Day', about: 'Everyone has a jetpack', worn: ['jets'] },
  { name: 'Gold Rush', about: 'Every gun on the island is a golden one', swap: goldOf },
  { name: 'Sharpshooters’ Day', about: 'Every gun on the island is a Long Jet or a Squirter', swap: (k, rnd) => {
    const gun = GUN_OF[k];
    if (gun === undefined || gun === SNIPER || gun === PISTOL) return k;
    return isGold(k) ? 'goldSniper' : rnd() < 0.75 ? 'sniper' : 'goldPistol';
  } },
  { name: 'Balloon Fight', about: 'Everyone starts with six water balloons, and there are plenty more', grenades: 6, swap: (k, rnd) => rnd() < 0.3 && !isGold(k) ? 'grenades' : k },
  { name: 'Roll Call', about: 'Once a minute, everyone is on the map for a few seconds', goes: 'rollcall' },
  { name: 'Most Wanted', about: 'Whoever has soaked the most wears a crown and is on everyone’s map. Soak them for gold', goes: 'wanted' },
  { name: 'Airmail Day', about: 'Supply drops keep on coming', airmail: true },
  { name: 'Falling Stars', about: 'Stars come down all over the island. Stand clear, then see what they brought', goes: 'stars' },
  { name: 'Runaway Parade', about: 'The parade’s balloons got away. Burst one, and its prize is yours to find', goes: 'parade' },
];
/** The setting's own: any of them, or none. Any other number is the day itself. */
export const ANY = -1, NONE = 0;
/** One match in so many has no surprise. */
const ORDINARY = 8;
/** Which of DAYS a match has. */
export const dayFor = (setting: number, rnd: () => number): number => setting !== ANY ? DAYS[setting] ? setting : NONE : rnd() < 1 / ORDINARY ? NONE : 1 + Math.floor(rnd() * (DAYS.length - 1));

/** On Roll Call, whether everyone shows on the map, with `left` seconds of the match to go: the last few of every minute. */
export const isCalled = (left: number) => left % 60 < 5;
