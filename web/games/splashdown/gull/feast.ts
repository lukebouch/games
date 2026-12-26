import type { Spot } from '../parts.ts';

/** Every three helpings fill another basket, even with just one gull. */
export const BASKET = 3;

/** Bearing clockwise from the beak, with elevation separate so a gull directly
 * over a helping knows to dive instead of circling its beam. */
export function nearestFries(g: Spot, yaw: number, fries: number[]) {
  let distance = Infinity;
  let bearing = 0;
  let height = 0;
  for (let i = 0; i < fries.length; i += 3) {
    const x = fries[i] - g.x;
    const y = fries[i + 1] + 0.2 - g.y;
    const z = fries[i + 2] - g.z;
    const d = Math.hypot(x, y, z);
    if (d >= distance) continue;
    distance = d;
    bearing = yaw + Math.atan2(x, -z);
    height = y;
  }
  return { bearing, distance: Math.round(distance), height: Math.round(height) };
}
