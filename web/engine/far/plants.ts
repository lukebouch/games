// What grows on the far islands.
import { hash } from '../kit.ts';
import { pick, type Sheet } from './sheet.ts';

export const JUNGLE = ['#2f7d43', '#3a8f4a', '#27703f', '#4ba053'];
export const MEADOW = ['#5fb552', '#6cc05a', '#54a74e'];

/** A tree as it looks from kilometres off, `k` metres high: a crown, and on a palm or a pine more than one. */
export function grow(s: Sheet, kind: Tree, x: number, y: number, z: number, k: number, n = 0) {
  const r = s.rig;
  if (kind === 'pine') {
    const c = pick(x, z, n, '#2c6a46', '#357a4d', '#26603f');
    r.up(k * 0.52, k * 0.5, k * 0.52, c, x, y + k * 0.12, z).up(k * 0.3, k * 0.42, k * 0.3, c, x, y + k * 0.62, z);
  } else if (kind === 'leafy') {
    r.up(k * 0.9, k * 0.62, k * 0.84, pick(x, z, n, ...JUNGLE), x, y + k * 0.2, z).up(
      k * 0.5,
      k * 0.24,
      k * 0.5,
      pick(x, z, n + 1, ...MEADOW),
      x,
      y + k * 0.82,
      z,
    );
  } else {
    const lean = (hash(Math.round(x * 3), Math.round(z * 3), n) - 0.5) * k * 0.5;
    r.limb(x, y, z, x + lean, y + k * 0.8, z, k * 0.075, '#a5794c');
    for (const [a, b] of [
      [1, 0.12],
      [0.08, 1],
    ])
      r.up(k * a * 0.95, k * 0.09, k * b * 0.95, '#3f9a4e', x + lean, y + k * 0.8, z);
    for (const [a, b] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      r.up(k * 0.24, k * 0.16, k * 0.24, '#57b257', x + lean + a * k * 0.24, y + k * 0.7, z + b * k * 0.24);
    r.up(k * 0.3, k * 0.12, k * 0.3, '#6cc860', x + lean, y + k * 0.86, z);
  }
}
export type Tree = 'pine' | 'palm' | 'leafy';
type Wood = {
  kind: Tree;
  /** How high the trees are. */
  k: number;
  /** The rectangle about the middle that they grow on, how far apart they are, and what share of places has one. */
  w: number;
  d: number;
  step: number;
  thick: number;
  seed: number;
  ground: (x: number, z: number) => number;
  takes: (x: number, z: number, y: number) => boolean;
};
/** Trees over whatever land takes them. */
export function wood(s: Sheet, { kind, k, w, d, step, thick, seed, ground, takes }: Wood) {
  for (let z = -d / 2; z < d / 2; z += step) {
    for (let x = -w / 2; x < w / 2; x += step) {
      const i = Math.round(x / step);
      const j = Math.round(z / step);
      if (hash(i, j, seed) > thick) continue;
      const X = x + hash(i, j, seed + 1) * step * 0.7;
      const Z = z + hash(i, j, seed + 2) * step * 0.7;
      const y = ground(X, Z);
      if (y > 0 && takes(X, Z, y)) grow(s, kind, X, y - k * 0.06, Z, k * (0.7 + 0.6 * hash(i, j, seed + 3)), seed);
    }
  }
}
