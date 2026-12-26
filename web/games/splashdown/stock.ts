// What some places are known for, which is there every match, so that where to jump is a choice.
import { shuffle } from '../../kit/math.ts';
import { KINDS, type Kind } from './gear.ts';
import { LOOT, PLACES } from './places.ts';

/**
 * By the place's name: what the map says under it, how many of its spots have one, and which kinds those are, each as
 * likely.
 */
export const KNOWN: Readonly<Record<string, { note: string; n: number; kinds: readonly Kind[] }>> = {
  'Lost Temple': { note: 'Golden guns', n: 2, kinds: ['goldRifle', 'goldSniper', 'goldMachine', 'goldPistol'] },
  'Lighthouse Point': { note: 'Long Jets', n: 4, kinds: ['sniper'] },
  'Sea Fort': { note: 'Drenchers', n: 5, kinds: ['machine'] },
  'Thunder Peaks': { note: 'Wings', n: 4, kinds: ['wings'] },
  'Geyser Basin': { note: 'Spring boots', n: 4, kinds: ['boots'] },
  'Stilt Town': { note: 'Radars', n: 4, kinds: ['radar'] },
  'Maple Mill': { note: 'Raincoats', n: 4, kinds: ['smock'] },
  'Smugglers’ Cove': { note: 'Water balloons', n: 5, kinds: ['grenades'] },
  'The Maze': { note: 'Bouncers', n: 3, kinds: ['bouncer'] },
  'Harvest Farm': { note: 'Sprinklers', n: 3, kinds: ['sprinkler'] },
  'Mirror Lake': { note: 'Tents', n: 3, kinds: ['tent'] },
  'Dry Gulch': { note: 'Blunderbusses', n: 3, kinds: ['blunderbuss'] },
};
/** The places as the map names them. */
export const NAMED = PLACES.map(({ name, x, z }) => ({
  name,
  x,
  z,
  ...(KNOWN[name] ? { note: KNOWN[name].note } : {}),
}));

/** Puts what each place is known for in some of its spots, over what `loot`, one of View.loot, was dealt there. */
export function stock(loot: number[], rnd: () => number): number[] {
  const out = [...loot];
  for (const p of PLACES) {
    const known = KNOWN[p.name];
    if (!known) continue;
    const spots = LOOT.flatMap(([x, , z], i) => (Math.hypot(x - p.x, z - p.z) <= p.r ? [i] : []));
    for (const i of shuffle(spots, rnd).slice(0, known.n))
      out[i] = 1 + KINDS.indexOf(known.kinds[Math.floor(rnd() * known.kinds.length)]);
  }
  return out;
}
