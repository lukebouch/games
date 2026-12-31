// Where hats are to be found: on a stand each, somewhere you would expect one like it. Which of the stands there are is
// different every match, and the rare ones are high up or hard to get to.
import * as P from '../fight/guns.ts';
import { cast, sees, type World } from '../../../engine/world.ts';
import { chartOf } from '../chart.ts';
import { hatNamed, hatOf, type HatName } from './hats.ts';

/**
 * About where, in metres. It goes beside whichever of LOOT is nearest, as anyone can get to those, so it need not be
 * exact and stays right if things are moved a little.
 */
type Home = readonly [hat: HatName, x: number, y: number, z: number];
const HOMES: readonly Home[] = [
  ['Ranger’s hat', -34, 6.5, 54],
  ['Ranger’s hat', -241, 24, -52.5],
  ['Fishing hat', -93, 1, 240],
  ['Fishing hat', -60, 10.5, -13],
  ['Sun visor', 176.5, 3.5, 229.5],
  ['Sun visor', 246, 0.5, 181.5],
  ['Beanie', -178, 18.5, -182],
  ['Beanie', -138, 14, -157],
  ['Bear hood', 25.5, 8.5, -81],
  ['Bear hood', -164.5, 9, 80],
  ['Raccoon cap', -192.5, 7.5, 68.5],
  ['Raccoon cap', -188, 13, 9.5],
  ['Pith helmet', -247, 20.5, -150],
  ['Pith helmet', 76.5, 11.5, -157],
  ['Chef’s hat', 158.5, 1.5, 141.5],
  ['Chef’s hat', 89.5, 4.5, -111.5],
  ['Snorkel', 167, 1, 122.5],
  ['Snorkel', 173, 1, 104],
  ['Snorkel', -86, 1, 215],
  ['Headlamp', -16.5, 14, 219.5],
  ['Headlamp', -231, 24, -161],
  ['Hard hat', 163, 12.5, -156.5],
  ['Hard hat', 27, 9.5, 208],
  ['Captain’s cap', 268.5, 8.5, 27],
  ['Captain’s cap', -285.5, 1, 167.5],
  ['Party hat', 186, 1.5, 195],
  ['Party hat', 75, 7.5, 89.5],
  ['Flower crown', -176, 7, 243.5],
  ['Flower crown', 208.5, 12, -156],
  ['Propeller cap', 170.5, 4.5, 153.5],
  ['Propeller cap', 61.5, 2.5, -51],
  ['Bucket hat', 14, 8.5, -64],
  ['Bucket hat', 128.5, 1.5, 172],
  ['Straw hat', 6.5, 4.5, -22],
  ['Straw hat', -165, 9.8, 221.5],
  ['Cowboy hat', 2.5, 17.5, 181.5],
  ['Cowboy hat', 12.5, 6, 125.5],
  ['Aviator’s cap', 51.5, 9.4, -143.5],
  ['Trapper hat', -150.5, 30, -158],
  ['Trapper hat', -163, 11.5, -102],
  ['Mushroom cap', -84, 2, -246.5],
  ['Batting helmet', 38, 2.5, -22],
  ['Batting helmet', 55, 2, 2],
  ['Moose antlers', -40, 10.5, -27.5],
  ['Moose antlers', -245.5, 15.5, -8],
  ['Pumpkin', 13, 3.5, -8],
  ['Pumpkin', 9, 3.2, 26],
  ['Traffic cone', 128, 1, -91.5],
  ['Traffic cone', 32, 2, 16.5],
  // The rare ones.
  ['Pirate hat', -173, 6.3, -227],
  ['Feathered crown', -277, 22.5, -143],
  ['Feathered crown', 10, 15, 116],
  ['Wizard’s hat', 135, 31, -182.5],
  ['Wizard’s hat', 123, 10.5, -177.5],
  ['Viking helmet', -114, 43, -100],
  ['Viking helmet', -173, 39, -156.5],
  ['Space boppers', 58, 3.5, 241.5],
  ['Golden crown', 16, 19, -218],
  ['Golden crown', 206, 19.3, -140],
  ['Rubber duck', 203, 9.5, 150.5],
  ['Rubber duck', 289, 20.5, 20],
  ['Top hat', 119.5, 7.5, 160],
  ['Bird’s nest', -216, 23.5, 9],
  ['Bird’s nest', -244, 35, -69],
  ['Shark', -280, 4, 163.5],
  ['Shark', -134.5, 1.5, -212],
];
/** How many stands there are in a match, and how many of those have something rare. */
const STANDS = 26;
export const RARE = 6;
/** How far a stand is from the find it goes beside: near enough to see, but not in its place, in metres. */
const BESIDE = [2, 2.6, 3.2, 1.6];
const WAYS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [0.7071, 0.7071],
  [-0.7071, 0.7071],
  [-0.7071, -0.7071],
  [0.7071, -0.7071],
];

/**
 * Room for one there: a level floor under it, headroom, nothing between it and the find, and as near a wall as can be,
 * to be out of the way.
 */
function beside(
  w: World,
  [x, y, z]: readonly [number, number, number],
  taken: readonly number[][],
): [number, number, number] | null {
  let best: [number, number, number] | null = null;
  let most = -Infinity;
  for (const far of BESIDE) {
    for (const [i, k] of WAYS) {
      const px = x + i * far;
      const pz = z + k * far;
      const down = cast(w, px, y + 1, pz, 0, -1, 0, 2.4);
      if (
        !down ||
        Math.abs(down.y - y) > 0.6 ||
        !P.fits(w, px, down.y + 0.05, pz) ||
        !sees(w, x, y + 1, z, px, down.y + 1, pz)
      )
        continue;
      if (
        WAYS.some(([a, b]) => {
          const g = cast(w, px + a * 0.4, down.y + 1, pz + b * 0.4, 0, -1, 0, 1.3);
          return !g || Math.abs(g.y - down.y) > 0.25;
        })
      )
        continue;
      if (
        chartOf(w).loot.some(([a, b, c]) => Math.abs(b - down.y) < 2 && Math.hypot(a - px, c - pz) < 1.5) ||
        taken.some(t => Math.hypot(t[0] - px, t[2] - pz) < 4)
      )
        continue;
      const wall = WAYS.reduce((n, [a, b]) => n + (cast(w, px, down.y + 0.8, pz, a, 0, b, 1.6) ? 1 : 0), 0);
      const score = Math.min(3, wall) - far * 0.3;
      if (score > most) {
        most = score;
        best = [px, down.y, pz];
      }
    }
  }
  return best;
}
/** The stands of one match and the hat on each, no two hats the same: a step for each. */
export function* setOut(w: World, rnd: () => number): Generator<void, { hat: number; p: [number, number, number] }[]> {
  const out: { hat: number; p: [number, number, number] }[] = [];
  const order = HOMES.map(h => ({ h, k: rnd() })).sort((a, b) => a.k - b.k);
  let rare = 0;
  for (const {
    h: [name, x, y, z],
  } of order) {
    const hat = hatNamed(name);
    const scarce = !!hatOf(hat).rare;
    if (out.some(o => o.hat === hat) || (scarce ? rare >= RARE : out.length - rare >= STANDS - RARE)) continue;
    const off = (l: readonly [number, number, number]) => Math.hypot(l[0] - x, (l[1] - y) * 2, l[2] - z);
    const near = chartOf(w).loot.reduce((a, l) => (off(l) < off(a) ? l : a));
    const p = beside(
      w,
      near,
      out.map(o => o.p),
    );
    yield;
    if (!p) continue;
    out.push({ hat, p });
    if (scarce) rare++;
  }
  return out;
}
