// The island's animals dressed for the occasion as they are drawn: the few with a rare coat, those whose eyes shine
// after dark, and an eagle with its shopping.
import type { Light } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { TICK } from '../../../shared/protocol.ts';
import { catchOf } from '../parklife/fish.ts';
import { catching } from '../parklife/fishes.ts';
import type { Hour, Season } from '../skies/today.ts';
import type { Pose } from './bones.ts';
import { bare, deal, dull, shine, wear, type Coat } from './coats.ts';
import { YOUNG, type Name } from './kinds.ts';
import { animal } from './models.ts';

/** Those whose eyes give light back after dark. */
const EYES: ReadonlySet<Name> = new Set<Name>(['moose', 'deer', 'fox', 'raccoon']);

let coats: ReadonlyMap<number, Coat> = new Map();
let dark = false;
/**
 * The day, and the coats that go with this match: `kinds` is as `wild.kinds` has it, and `seed` any number of the
 * match's own.
 */
export function dress(kinds: readonly number[], seed: number, season: Season, hour: Hour) {
  coats = deal(kinds, seed, season === 'winter');
  dark = hour === 'night' || hour === 'dusk';
}

const TROUT = catchOf('trout');
/**
 * Every now and then an eagle comes by with its shopping, the same for everyone. Seconds between one and the next, and
 * with it.
 */
const OUT = 105;
const HOME = 38;
export const shops = (n: number, tick: number) => (tick * TICK + n * 47) % OUT < HOME;

/** Draws one of the animals where the rig is, as wildlife/show.ts has it. */
export function dressed(boxes: { rig: Rig; light: Light }, name: Name, p: Pose, tick: number) {
  const r = boxes.rig;
  const coat = p.look === YOUNG ? undefined : coats.get(p.n);
  const eyes = dark && p.far < 2 && EYES.has(name);
  if (coat) wear(r, coat);
  else if (eyes) shine(r, boxes);
  animal(r, name, p);
  if (coat) bare(r);
  else if (eyes) dull(r);
  if (name === 'eagle' && p.far < 2 && shops(p.n, tick)) {
    r.push().move(0, -0.42, 0.1).scale(0.8);
    catching(r, TROUT, 0.3, Math.sin(p.t * 9) * 0.2);
    r.pop();
  }
}
