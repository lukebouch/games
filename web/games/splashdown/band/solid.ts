// What of all this stands in people's way. Both sides work it out from what everyone is told, so that they agree on it.
import type { Post } from '../../../engine/world.ts';
import { MADE, MAKES, PLANK, SET } from './company.ts';
import { KINDS, type Kind } from './kinds.ts';

/**
 * From whoever plays it: how far to their right, how far ahead, how far out it goes and how tall it is. Whatever isn't
 * here can be walked through.
 */
const SOLID: Partial<Record<Kind, readonly (readonly [right: number, ahead: number, r: number, tall: number])[]>> = {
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
export function lumps(set: readonly number[], made: readonly number[]): Post[] {
  const all: Post[] = [];
  const add = (x: number, y: number, z: number, yaw: number, right: number, ahead: number, r: number, tall: number) => {
    // Rounded, as each side works out its own sine.
    const s = Math.round(Math.sin(yaw) * 1000) / 1000;
    const c = Math.round(Math.cos(yaw) * 1000) / 1000;
    all.push({ x: x + right * c - ahead * s, z: z - right * s - ahead * c, r, y0: y, y1: y + tall });
  };
  for (let i = 0; i < set.length; i += SET) {
    if (set[i + 5] >= 0) {
      for (const q of SOLID[KINDS[set[i]]] ?? [])
        add(set[i + 1] / 100, set[i + 2] / 100, set[i + 3] / 100, set[i + 4] / 100, ...q);
    }
  }
  for (let i = 0; i < made.length; i += MADE) {
    const what = MAKES[made[i]];
    const at = [made[i + 1] / 100, made[i + 2] / 100, made[i + 3] / 100, made[i + 4] / 100] as const;
    if (what === 'throne') add(...at, 0, -0.1, 0.5, 1.9);
    else if (what === 'seesaw') add(...at, 0, 0, 0.26, PLANK.up);
    else add(...at, 0, -0.1, 0.24, 0.9);
  }
  return all;
}
