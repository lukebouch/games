// Ways through the rock: x, floor (or the ground there, for null), z, how wide and how high.
import { ofShell } from './plan.mjs';

const on = (at, off) => ofShell(at, off).map(Math.round);
const key = (at, off, y, w, h) => {
  const [x, z] = on(at, off);
  return [x, y, z, w, h];
};
export const CAVES = [
  // In behind the great fall and out over the pools to the east.
  {
    look: 'rock',
    seed: 4,
    vines: 1,
    keys: [
      [98, null, -136, 3.4, 3.4],
      [98, 12, -147, 3.4, 3.6],
      [112, 12, -153, 9, 5],
      [126, 12, -148, 3.4, 3.6],
      [128, null, -137, 3.4, 3.4],
    ],
  },
  // Through the turtle from under one flipper to under the other.
  {
    look: 'glow',
    seed: 9,
    vines: 1,
    keys: [
      key(12, 38, null, 3.6, 3.4),
      key(8, 26, 2, 3.6, 3.6),
      key(-2, 0, 2.5, 13, 7),
      key(8, -26, 2, 3.6, 3.6),
      key(12, -38, null, 3.6, 3.4),
    ],
  },
  // From the hidden beach out to the easy side of its island.
  {
    look: 'rock',
    seed: 13,
    vines: 1,
    keys: [
      [-168, null, 10, 3.4, 3.4],
      [-160, 2, 12, 3.6, 3.6],
      [-151, 2.5, 10, 7, 4.6],
      [-143, 2, 8, 3.4, 3.4],
      [-134, null, 8, 3.4, 3.4],
    ],
  },
];
export const SEA_CAVES = [];
