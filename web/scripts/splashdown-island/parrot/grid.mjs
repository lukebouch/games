// Parrot Keys in square metres, and whose each is.
import { clamp, lerp, near } from '../sums.mjs';
import { D, ISLANDS, SHELL, W } from './plan.mjs';

export const HW = W / 2;
export const HD = D / 2;
export const N = W * D;
export const boxOf = (line, pad) => [
  Math.min(...line.map(p => p[0])) - pad,
  Math.min(...line.map(p => p[1])) - pad,
  Math.max(...line.map(p => p[0])) + pad,
  Math.max(...line.map(p => p[1])) + pad,
];
export function* cells([x0, z0, x1, z1] = [-HW, -HD, HW, HD]) {
  for (let k = Math.max(0, Math.floor(z0 + HD)); k < Math.min(D, z1 + HD); k++) {
    for (let i = Math.max(0, Math.floor(x0 + HW)); i < Math.min(W, x1 + HW); i++)
      yield [k * W + i, i + 0.5 - HW, k + 0.5 - HD];
  }
}
export const cellOf = (x, z) => clamp(Math.floor(z + HD), 0, D - 1) * W + clamp(Math.floor(x + HW), 0, W - 1);

/** What each square belongs to: its island's place in ISLANDS and 1, or one of these. */
export const OTHER = { star: 20, turtle: 21, tangle: 22, rock: 23, bar: 24 };
export const islandOf = name => OTHER[name] ?? ISLANDS.findIndex(i => i.key === name) + 1;
/** Where somewhere is on the turtle: `at` towards its nose from the middle of its shell, and `off` to its right. */
export const onShell = (x, z) => {
  const a = (SHELL.heading * Math.PI) / 180;
  const [fx, fz] = [Math.sin(a), -Math.cos(a)];
  const [dx, dz] = [x - SHELL.x, z - SHELL.z];
  return [dx * fx + dz * fz, -dx * fz + dz * fx];
};
/** How far into a tapering limb, below 0 outside it. */
export const limb = (pts, a, b) => {
  const n = near(pts, a, b);
  return lerp(n.p[2], n.q[2], n.u) - n.off;
};
