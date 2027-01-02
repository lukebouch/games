// What there is to drive, out of boxes like the rest: carts, buggies, boats, a submarine and a carpet. Each is drawn about its
// middle on the ground or the waterline, looking along -z.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Craft } from './drive.ts';
import { buggy } from './models/buggy.ts';
import { carpet } from './models/carpet.ts';
import { cart } from './models/cart.ts';
import { jetski } from './models/jetski.ts';
import { BLUE, ORANGE, PINK, RED, TEAL, WHITE, yellow, type Look } from './models/parts.ts';
import { pedalo } from './models/pedalo.ts';
import { speedboat } from './models/speedboat.ts';
import { sub } from './models/sub.ts';

export type { Look };
const COLOURS: Record<Craft, readonly string[]> = {
  cart: ['#5fc36b', RED, BLUE, yellow],
  buggy: [ORANGE, TEAL, RED, '#8f5be8'],
  jetski: [yellow, PINK, TEAL, RED],
  speedboat: [RED, BLUE, TEAL, ORANGE],
  sub: ['#ffc21f'],
  pedalo: [WHITE, PINK, WHITE],
  carpet: ['#b3263e'],
};
export const colourOf = (k: Craft, n: number) => COLOURS[k][n % COLOURS[k].length];
const DRAW: Record<Craft, (r: Rig, l: Look, c: string, glass: Rig | null) => void> = {
  cart,
  buggy,
  jetski,
  speedboat,
  sub,
  pedalo,
  carpet,
};
/** Draws one about the rig, and what of it is see-through with `glass`, if there is room for that. */
export function craft(r: Rig, kind: Craft, l: Look, glass: Rig | null = null) {
  DRAW[kind](r, l, colourOf(kind, l.n), glass);
}

/** How everyone in one sits, if not as on a chair: on a carpet with their legs folded under them. */
const FOLDED = [1.7, -2.75] as const;
export const legsOn = (kind: Craft) => (kind === 'carpet' ? ([FOLDED, FOLDED] as const) : undefined);

type Hands = readonly [left: readonly [number, number, number], right: readonly [number, number, number]];
/** Hands `x` out to either side, one going up as the other comes down when they steer. */
const wheelAt = (x: number, y: number, z: number, steer: number): Hands => [
  [-x, y + steer * 0.1, z],
  [x, y - steer * 0.1, z],
];
/** Where whoever drives has their hands, from the middle of their hips, or null for on their gun. */
export function handsOn(kind: Craft, steer: number): Hands | null {
  switch (kind) {
    case 'cart':
      return wheelAt(0.17, 0.2, -0.42, steer);
    case 'buggy':
      return wheelAt(0.15, 0.34, -0.42, steer);
    case 'speedboat':
      return wheelAt(0.17, 0.2, -0.44, steer);
    case 'sub':
      return wheelAt(0.15, 0.3, -0.42, steer);
    case 'jetski':
      return [
        [-0.3, 0.24, -0.46 - steer * 0.14],
        [0.3, 0.24, -0.46 + steer * 0.14],
      ];
    case 'pedalo':
      return [
        [-0.4, 0.3, -0.1],
        [0.32, 0.3, -0.26],
      ];
    // On the front hem.
    case 'carpet':
      return [
        [-0.26, 0.02, -0.5 - steer * 0.1],
        [0.26, 0.02, -0.5 + steer * 0.1],
      ];
    default:
      return null;
  }
}
