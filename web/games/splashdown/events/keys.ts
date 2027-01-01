// The receding water uncovers three crossings and the two flooded caves in parrot/caves.mjs.
import type { World } from '../../../engine/world.ts';
import type { Kind } from '../gear.ts';
import { ease } from '../exact.ts';
import { CLOSING, LASTS } from './islands.ts';

/** Metres below the normal sea at the lowest ebb. The cave floor is 3 m below the map datum. */
export const FALL = 2.75;
export const offsetAt = (age: number) => -FALL * ease(Math.min(age, LASTS - age) / CLOSING);
export const exposed = (age: number) => age >= CLOSING && age < LASTS - CLOSING;

export const BARS = [
  [
    [-63, 46],
    [-76, 57],
    [-90, 67],
  ],
  [
    [92, 52],
    [89.5, 55.5],
    [98, 72],
    [108, 94],
  ],
  [
    [146, -60],
    [154, -50],
    [157, -32],
  ],
] as const;

export const TREASURE = [
  { x: -76.5, y: -1.5, z: 57.5, prize: 'goldPistol' },
  { x: 98.5, y: -1.5, z: 72.5, prize: 'hook' },
  { x: 154.5, y: -1.5, z: -50.5, prize: 'boots' },
  { x: -171.5, y: -3, z: -22.5, prize: 'goldMachine', name: 'Hush Grotto' },
  { x: 161.5, y: -3, z: -78.5, prize: 'goldRifle', name: 'Pearl Grotto' },
] as const satisfies readonly { x: number; y: number; z: number; prize: Kind; name?: string }[];
export const MOUTHS = [
  { x: -179, z: -8 },
  { x: 154, z: -64 },
] as const;

/**
 * Only the deep strips change. The sea, the water under the cave roofs and the boats all use these
 * same few numbers. A match must never lower the water of another match using the same island.
 */
export function tidalWater(w: World) {
  const water = w.water.map(q => (q.deep ? { ...q } : q));
  const deeps = water.filter(q => q.deep);
  return { water, deeps };
}

export function ebb(w: World, offset: number) {
  const rest = w.under!.deeps![0].y;
  for (const q of w.deeps!) q.y = rest + offset;
}
