// Who starts in what: worked out from the match's seed and their id alone, on the server and in browsers alike, so none
// of it is sent.
import { BACKS } from './clothes/backs.ts';
import { FRONTS } from './clothes/fronts.ts';
import { FACES, HAIRS } from './clothes/heads.ts';
import { TOPS } from './clothes/tops.ts';
import { BAGS, CLOTHS, MANES, SKINS, type Look } from './look.ts';
import { CLOTHS as CANOPIES } from './canopies.ts';
import { COMMON } from './hats.ts';

/** How many numbers each hat on the ground takes in View.strewn: whose it was, or 0, which it is, and where. */
export const LAID = 5;
/** How near a hat is put on, in metres. */
export const REACH = 1;
/** From 0 up to 1, the same every time for the same three. */
export function chance(seed: number, id: number, n: number) {
  let h = Math.imul(seed ^ Math.imul(id + 97, 0x9e3779b1), 0x85ebca6b) ^ Math.imul(n + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/**
 * Everything in a list once over in an order of the seed's own, by id, so that no two have the same until all have been
 * given out. Ids go up from 1 for people and down from -1 for robots, so they meet only after all of them.
 */
function turnOf(seed: number, id: number, n: number, of: number) {
  const order = Array.from({ length: of }, (_, i) => i).sort((a, b) => chance(seed, a, n) - chance(seed, b, n));
  return order[((id % of) + of) % of];
}
const ONE = 1;
const EYES = 6;
/** The rubber ring, and what hangs too low on the back to go with it. */
const RING = FRONTS.findIndex(f => f.name === 'rubber ring');
const LOW = ['camp kitchen', 'satchel', 'ukulele'];
/**
 * How often each of LEGS is dealt: those mostly in their colour the most, but never the ones that only go with the
 * dungarees.
 */
const HUES = [0, 0, 1, 2, 2, 3, 3, 5, 5, 6];
/** What someone starts the match in. */
export function lookOf(seed: number, id: number): Look {
  const any = (n: number, of: number) => Math.floor(chance(seed, id, n) * of);
  const skin = any(1, SKINS.length);
  const back = turnOf(seed, id, 22, BACKS.length);
  const front = chance(seed, id, 3) < 0.25 ? 0 : ONE + any(4, FRONTS.length - ONE);
  return {
    hat: COMMON[turnOf(seed, id, 20, COMMON.length)],
    top: turnOf(seed, id, 21, TOPS.length),
    legs: HUES[any(2, HUES.length)],
    back,
    front: front === RING && LOW.includes(BACKS[back].name) ? 0 : front,
    face: any(EYES, FACES.length),
    hair: any(7, HAIRS.length),
    skin: SKINS[skin],
    mane: MANES[skin > 2 ? any(8, 2) : any(8, MANES.length)],
    cloth: ['', ...CLOTHS][any(9, CLOTHS.length + 1)],
    bag: BAGS[any(10, BAGS.length)],
  };
}
/** Which canopy they come down on, by its place in CLOTHS. */
export const canopyOf = (seed: number, id: number) => turnOf(seed, id, 23, CANOPIES.length);
