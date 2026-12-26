// What of all this stands in people's way. Both sides work it out from what everyone is told, so that they agree on it.
import type { Post } from '../../../engine/world.ts';
import { MADE, MAKES, PLANK, SET } from './company.ts';
import { KINDS, type Kind } from './kinds.ts';

/**
 * From whoever plays it: how far to their right, how far ahead, how far out it goes and how tall it is. Whatever isn't
 * here can be walked through.
 */
type Lump = readonly [right: number, ahead: number, r: number, tall: number];
const SOLID: Partial<Record<Kind, readonly Lump[]>> = {
  organ: [
    [-0.45, 0.95, 0.4, 2.2],
    [0.45, 0.95, 0.4, 2.2],
  ],
  drums: [
    [-0.62, 0.62, 0.34, 0.95],
    [0.62, 0.62, 0.34, 0.95],
    [0, 0.86, 0.4, 1],
  ],
  pan: [[0, 0.62, 0.32, 1]],
};
const BROUGHT: Record<(typeof MAKES)[number], Lump> = {
  throne: [0, -0.1, 0.5, 1.9],
  seesaw: [0, 0, 0.26, PLANK.up],
  rocker: [0, -0.1, 0.24, 0.9],
};
/** What stands at a place in one of those lists, which has its x, y, z and yaw from `i` on, in hundredths. */
function post(l: readonly number[], i: number, [right, ahead, r, tall]: Lump): Post {
  const [x, y, z, yaw] = [l[i] / 100, l[i + 1] / 100, l[i + 2] / 100, l[i + 3] / 100];
  // Rounded, as each side works out its own sine.
  const s = Math.round(Math.sin(yaw) * 1000) / 1000;
  const c = Math.round(Math.cos(yaw) * 1000) / 1000;
  return { x: x + right * c - ahead * s, z: z - right * s - ahead * c, r, y0: y, y1: y + tall };
}
export function lumps(set: readonly number[], made: readonly number[]): Post[] {
  const all: Post[] = [];
  for (let i = 0; i < set.length; i += SET) {
    if (set[i + 5] < 0) continue;
    for (const lump of SOLID[KINDS[set[i]]] ?? []) all.push(post(set, i + 1, lump));
  }
  for (let i = 0; i < made.length; i += MADE) all.push(post(made, i + 1, BROUGHT[MAKES[made[i]]]));
  return all;
}
