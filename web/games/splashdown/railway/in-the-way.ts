// What of the train a ball or a look comes to first.
import { cast } from '../../../engine/world.ts';
import { BELL, CARS, WHISTLE, into, type Spot, type Train } from './cars.ts';
import type { Rails } from './rails.ts';

/**
 * How far along it is, 0 to 1, in which car, and what of that: which of its boxes, or RUNG for the bell or BLOWN for
 * the whistle.
 */
export type Met = { share: number; car: number; box: number };
export const RUNG = -1;
export const BLOWN = -2;
/** How near a ball has to come to the bell or the whistle to ring or blow it, in metres. */
const KNOCK = 0.34;
/** Nothing further than this from the middle of the train is on it, in metres. */
const LONG = 27;
const RINGS = [
  { at: BELL, box: RUNG },
  { at: WHISTLE, box: BLOWN },
];
const from: Spot = { x: 0, y: 0, z: 0 };
const to: Spot = { x: 0, y: 0, z: 0 };

/** The first thing of the train's in the way of something from `o` as far as `o + d`. */
export function inWay(
  rails: Rails,
  train: Train,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  bells = false,
): Met | null {
  const middle = train.cars[3];
  const level2 = dx * dx + dz * dz;
  const nearest = level2 ? Math.max(0, Math.min(1, ((middle.x - ox) * dx + (middle.z - oz) * dz) / level2)) : 0;
  const offX = ox + dx * nearest - middle.x;
  const offZ = oz + dz * nearest - middle.z;
  if (offX * offX + offZ * offZ > LONG * LONG || !Math.sqrt(level2 + dy * dy)) return null;
  let first: Met | null = null;
  for (let car = 0; car < CARS.length; car++) {
    const f = train.cars[car];
    into(f, ox, oy, oz, from);
    into(f, ox + dx, oy + dy, oz + dz, to);
    if (misses(CARS[car].half + 1.2)) continue;
    const ex = to.x - from.x;
    const ey = to.y - from.y;
    const ez = to.z - from.z;
    const long = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const hit = cast(rails.in[car], from.x, from.y, from.z, ex / long, ey / long, ez / long, long);
    if (hit && hit.box >= 0 && (!first || hit.dist / long < first.share))
      first = { share: hit.dist / long, car, box: hit.box };
    if (bells && car === 0) first = ringing(ex, ey, ez, long, first);
  }
  return first;
}
/** Whether all of it is to one side of a car that goes `far` either way from its middle. */
const misses = (far: number) =>
  (from.x > 1.8 && to.x > 1.8) ||
  (from.x < -1.8 && to.x < -1.8) ||
  (from.z > far && to.z > far) ||
  (from.z < -far && to.z < -far) ||
  (from.y > 4.4 && to.y > 4.4) ||
  (from.y < 0 && to.y < 0);
/** The bell or the whistle if it goes close by them, or else what it met `first`. */
function ringing(ex: number, ey: number, ez: number, long: number, first: Met | null): Met | null {
  for (const { at, box } of RINGS) {
    const along = (at.x - from.x) * ex + (at.y - from.y) * ey + (at.z - from.z) * ez;
    const share = Math.max(0, Math.min(1, along / (long * long)));
    const off2 =
      (from.x + ex * share - at.x) ** 2 + (from.y + ey * share - at.y) ** 2 + (from.z + ez * share - at.z) ** 2;
    if (off2 < KNOCK * KNOCK && (!first || share <= first.share + 0.4 / long))
      first = { share: Math.min(1, share), car: 0, box };
  }
  return first;
}
