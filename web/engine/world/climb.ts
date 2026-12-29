// Ladders and elevators.
import type { Ladder, Lift, World } from '../world.ts';
import { near } from './bins.ts';

/** The ladder these feet could climb, if any. */
export function ladderAt(w: World, x: number, y: number, z: number, half: number, reach = 0): Ladder | null {
  for (const l of half <= 1 ? near(w, w.ladders, x, z) : w.ladders) {
    // Reach lets them catch a rung to either side while still close against the ladder.
    const close = l.nx
      ? x + half > l.x0 && x - half < l.x1 && z + reach > l.z0 && z - reach < l.z1
      : z + half > l.z0 && z - half < l.z1 && x + reach > l.x0 && x - reach < l.x1;
    if (close && y + 1 > l.y0 && y < l.y1) return l;
  }
  return null;
}

/** The elevator these feet are in, if any. */
export function liftAt(w: World, x: number, y: number, z: number): Lift | null {
  if (!w.lifts) return null;
  for (const l of w.lifts) {
    const inShaft = x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1;
    if (inShaft && y > l.stops[0] - 0.4 && y < l.stops[l.stops.length - 1] + 0.6) return l;
  }
  return null;
}
/** The stop nearest a height. */
export const stopNear = (l: Lift, y: number) =>
  l.stops.reduce((best, stop) => (Math.abs(stop - y) < Math.abs(best - y) ? stop : best));
