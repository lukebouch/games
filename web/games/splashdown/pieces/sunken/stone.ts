// What the drowned temple and its town are both built of.
import type { Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { crystals, PATINA, STONE } from '../growth.ts';

export const GILT = '#f2c14a';
export const DARK = '#3d4a4c';

/**
 * Somebody in a robe, `h` high on a plinth, looking south, or north with `s` -1. Each holds something else, or has lost
 * their head.
 */
export function statue(k: Kit, x: number, y: number, z: number, h: number, seed: number, s = 1) {
  const c = STONE[3];
  const c2 = STONE[1];
  const u = h / 3;
  const of = seed % 3;
  k.off(1.3 * u, 0.5 * u, 1.2 * u, STONE[2], x, y, z);
  k.deco(1.5 * u, 0.14 * u, 1.4 * u, STONE[3], x, y + 0.42 * u, z);
  k.off(0.86 * u, 1.3 * u, 0.7 * u, c, x, y + 0.5 * u, z);
  for (const i of [-1, 0, 1]) k.deco(0.12 * u, 1.2 * u, 0.1 * u, c2, x + i * 0.27 * u, y + 0.52 * u, z + s * 0.36 * u);
  k.deco(1 * u, 0.7 * u, 0.62 * u, c, x, y + 1.6 * u, z);
  k.deco(1.06 * u, 0.2 * u, 0.2 * u, c2, x, y + 1.9 * u, z + s * 0.28 * u, { rz: 0.5 });
  if (of !== 2) {
    k.deco(0.46 * u, 0.5 * u, 0.46 * u, c, x, y + 2.36 * u, z);
    k.deco(0.54 * u, 0.16 * u, 0.54 * u, of ? GILT : c2, x, y + 2.74 * u, z);
    k.deco(0.12 * u, 0.16 * u, 0.1 * u, c2, x, y + 2.5 * u, z + s * 0.26 * u);
  } else {
    k.deco(0.46 * u, 0.5 * u, 0.46 * u, c, x + 0.9 * u, y + 0.02, z + s * 0.9 * u, { rz: 1.2, ry: 0.6 });
    k.deco(0.3 * u, 0.12 * u, 0.3 * u, c2, x, y + 2.28 * u, z, { rz: 0.3 });
  }
  for (const i of both)
    k.deco(0.24 * u, 0.76 * u, 0.26 * u, c2, x + i * 0.56 * u, y + 1.5 * u, z + s * 0.12 * u, { rx: -s * 0.5 });
  if (of === 0) {
    k.deco(0.1 * u, 2.9 * u, 0.1 * u, PATINA[0], x + 0.66 * u, y + 0.5 * u, z + s * 0.4 * u);
    for (const i of [-1, 0, 1])
      k.deco(0.08 * u, 0.5 * u, 0.08 * u, PATINA[2], x + (0.66 + i * 0.18) * u, y + 3.2 * u, z + s * 0.4 * u);
    k.deco(0.44 * u, 0.1 * u, 0.08 * u, PATINA[2], x + 0.66 * u, y + 3.16 * u, z + s * 0.4 * u);
  } else {
    k.deco(0.6 * u, 0.2 * u, 0.44 * u, GILT, x, y + 1.62 * u, z + s * 0.52 * u);
    if (of === 1) crystals(k, x, y + 1.8 * u, z + s * 0.52 * u, 0.5 * u, seed);
  }
}
