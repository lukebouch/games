// Where a camera could stand, and what it would see from there.
import * as land from '../land.ts';
import type { Place } from './lens.ts';
import { lerp } from '../../../kit/math.ts';

/** Over the trees, where there are any: how high to stand over ground that is so high. */
export const overTrees = (ground: number) => ground + (ground > 1.5 ? 11.5 : 4);
/** Whether there is nothing but air between two places, and so much of it over the ground on the way. */
export function open(from: Place, to: Place, over = 1.5) {
  for (let i = 1; i < 10; i++) {
    const f = i / 10;
    const x = lerp(from.x, to.x, f);
    const y = lerp(from.y, to.y, f);
    const z = lerp(from.z, to.z, f);
    if (y < land.surface(x, z) + over * Math.min(1, i / 3) || land.blocked(x, y, z, 1)) return false;
  }
  return true;
}
