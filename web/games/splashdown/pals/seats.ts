// Where in each of the fleet a small animal goes: in the bow of a boat with its ears back, on the back of a cart
// looking where they have been, or in the bottom of a basket.
import { out, type Pose } from '../fleet/solid.ts';

/**
 * By craft, in the order of fleet/drive.ts CRAFT: buggy, cart, jet ski, speedboat, submarine, balloon, swan boat. To
 * the right, up and behind, and how far it is turned from the way that goes.
 */
const SEATS: readonly (readonly (readonly [right: number, up: number, back: number, turn: number])[])[] = [
  [[0, 0.74, 1.15, 0.35]],
  [
    [0, 0.66, 1.42, Math.PI],
    [0, 0.4, 0.42, 0.2],
  ],
  [[0, 0.7, -0.62, 0]],
  [
    [0.05, 0.66, -1.95, 0],
    [0, 0.62, 2.2, Math.PI],
  ],
  [],
  [[0.02, 0.2, 0.05, 0.5]],
  [[0, 0.42, -0.72, 0.15]],
];
/** How many go in one. */
export const ridesIn = (craft: number) => SEATS[craft]?.length ?? 0;
const at = { x: 0, y: 0, z: 0, yaw: 0 };
/** Where that is, in one lying so. The same one is given every time. */
export function rideIn(p: Pose, craft: number, n: number): typeof at | null {
  const s = SEATS[craft]?.[n];
  if (!s) return null;
  out(p, s[0], s[1], s[2], at);
  at.yaw = p.yaw + s[3];
  return at;
}
