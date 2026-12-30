// The seven pools and the fall they start from.
import { curve } from '../sums.mjs';
import { SEA } from './plan.mjs';

/** Seven pools, from the spring at the top to the beach: x, z, half its width, and which half metre its water is at. */
export const POOLS = [
  [112, -156, 7, 48],
  [112, -134, 11, 24],
  [121, -119, 8, 21],
  [112, -108, 7, 18],
  [122, -97, 8, 15],
  [116, -85, 7, 12],
  [125, -75, 6, 8],
];
/** The rock the great fall goes over: everything north of it is up, and everything south down. */
export const LIP = { x: 112, z: -146 };
/** All the way down: x, z, the height of the water and half its width. */
export const STREAM = curve(POOLS.slice(1).map(p => [p[0], p[1], p[3], p[2]]));

/** The height of water so many half metres up. */
export const step = n => Math.round((SEA + n * 0.5) * 10) / 10;
