// What some places are known for, which is there every match, so that where to jump is a choice.
import { shuffle } from '../../kit/math.ts';
import { KINDS, type Kind } from './gear.ts';
import { original, type Chart, type Place } from './chart.ts';

/**
 * By the place's name: what the map says under it, how many of its spots have one, and which kinds those are, each as
 * likely.
 */
export const KNOWN: Readonly<Record<string, { note: string; n: number; kinds: readonly Kind[] }>> = {
  'Lost Temple': { note: 'Golden guns', n: 2, kinds: ['goldRifle', 'goldSniper', 'goldMachine', 'goldPistol'] },
  'Lighthouse Point': { note: 'Long Jets', n: 4, kinds: ['sniper'] },
  'Sea Fort': { note: 'Drenchers', n: 5, kinds: ['machine'] },
  'Thunder Peaks': { note: 'Climbing boots', n: 4, kinds: ['climbers'] },
  'Geyser Basin': { note: 'Spring boots', n: 4, kinds: ['boots'] },
  'Stilt Town': { note: 'Radars', n: 4, kinds: ['radar'] },
  'Maple Mill': { note: 'Raincoats', n: 4, kinds: ['smock'] },
  'Smugglers’ Cove': { note: 'Water balloons', n: 5, kinds: ['grenades'] },
  'The Maze': { note: 'Bouncers', n: 3, kinds: ['bouncer'] },
  'Harvest Farm': { note: 'Sprinklers', n: 3, kinds: ['sprinkler'] },
  'Mirror Lake': { note: 'Tents', n: 3, kinds: ['tent'] },
  'Dry Gulch': { note: 'Blunderbusses', n: 3, kinds: ['blunderbuss'] },
};
// Several beaches and hideouts are alike for wildlife and games. Each still has its own reason to jump there.
const specialties: typeof KNOWN = {
  'Kettle Lake': { note: 'Jetpacks', n: 3, kinds: ['jets'] },
  'Fern Hollow': { note: 'Grappling hooks', n: 3, kinds: ['hook'] },
  'Rumble Station': { note: 'Bouncers', n: 3, kinds: ['bouncer'] },
  'Port Ember': { note: 'Scuba tanks', n: 4, kinds: ['scuba'] },
  'Banyan Town': { note: 'Grappling hooks', n: 4, kinds: ['hook'] },
  'Seven Pools': { note: 'Spring boots', n: 4, kinds: ['boots'] },
  'Skull Point': { note: 'Blunderbusses', n: 3, kinds: ['blunderbuss'] },
  'Hush Cove': { note: 'Scuba tanks', n: 4, kinds: ['scuba'] },
  'Star Cay': { note: 'Fins', n: 4, kinds: ['fins'] },
};
const knownFor = (p: Place) => specialties[p.name] ?? KNOWN[p.name] ?? (!p.sea && p.like && KNOWN[p.like]);
/** The places as the map names them. */
const names = (places: Chart['places']) =>
  places.map(p => {
    const { name, x, z } = p;
    const known = knownFor(p);
    return { name, x, z, ...(known ? { note: known.note } : {}) };
  });
export const NAMED = names(original.places);
const named = new WeakMap([[original.places, NAMED]]);
export function namesOf({ places }: Chart) {
  let all = named.get(places);
  if (!all) named.set(places, (all = names(places)));
  return all;
}

/** Puts what each place is known for in some of its spots, over what `loot`, one of View.loot, was dealt there. */
export function stock(loot: number[], rnd: () => number, chart: Chart = original): number[] {
  const out = [...loot];
  for (const p of chart.places) {
    const known = knownFor(p);
    if (!known) continue;
    const spots = chart.loot.flatMap(([x, , z], i) => (Math.hypot(x - p.x, z - p.z) <= p.r ? [i] : []));
    for (const i of shuffle(spots, rnd).slice(0, known.n))
      out[i] = 1 + KINDS.indexOf(known.kinds[Math.floor(rnd() * known.kinds.length)]);
  }
  return out;
}
