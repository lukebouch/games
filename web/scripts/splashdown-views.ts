// How splashdown-picture.ts and splashdown-flicker.ts are told what to look at on the island.
import type { View } from '../games/splashdown/picture.ts';

/** What a place's name is in the name of a picture. */
export const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** A height that stands for a pair of eyes over the ground there. */
const ON_FOOT = -99;
/** A view from the numbers it is asked for by: x, y, z, lookX, lookY, lookZ, and maybe fov and day. */
export function viewOf(numbers: number[], fov: number): View {
  const [x, y, z, lookX, lookY, lookZ, wide, day] = numbers;
  return {
    from: [x, y === ON_FOOT ? null : y, z],
    to: [lookX, lookY, lookZ],
    fov: wide || fov,
    ...(day === undefined ? {} : { day }),
  };
}
