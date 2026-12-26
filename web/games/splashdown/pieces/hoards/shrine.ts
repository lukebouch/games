// What the three shrines share.
import type { Kit } from '../../../../engine/kit.ts';
import { chestAt } from '../../../../engine/pieces/parts.ts';

export const TAU = Math.PI * 2;

/**
 * What the three share: a floor a step up, columns at the corners with a wall between the back two, and a chest before
 * it. `col` builds a column and gets its corner.
 */
export function plan(
  k: Kit,
  floor: readonly [string, string],
  step: string,
  col: (x: number, z: number, i: number) => void,
) {
  k.off(8.4, 0.16, 8.4, step, 0, 0, 0);
  k.off(7.8, 0.16, 7.8, floor[0], 0, 0.15, 0);
  for (let i = 0; i < 36; i++) {
    const x = i % 6;
    const z = Math.floor(i / 6);
    if ((x + z) % 2) k.deco(1.22, 0.02, 1.22, floor[1], (x - 2.5) * 1.28, 0.305, (z - 2.5) * 1.28);
  }
  [
    [-3.4, 3.4],
    [3.4, 3.4],
    [-3.4, -3.4],
    [3.4, -3.4],
  ].forEach(([x, z], i) => col(x, z, i));
  chestAt(k, 0, FLOOR, -1.5, 'gilded');
}

export const FLOOR = 0.31;
