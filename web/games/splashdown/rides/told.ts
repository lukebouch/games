// What browsers are told of who is on which ride. The server (rides.ts) writes it and browsers (riders.ts) read it.
import type { Rail } from './step.ts';

/** How many numbers each has in Told.riders. */
export const EACH = 5;
/** What Told.riders calls each way of being carried. */
export const ON = ['zip', 'car', 'barrel', 'shot', 'flung', 'fair'] as const satisfies readonly Rail['on'][];
export type Told = {
  /**
   * Who is on something, EACH numbers each: their id, which of ON, its place as in step.ts Rail (twice that for a car,
   * and one more for a line's second), then how far along a line they are and nothing, where in a car, the boarding tick of
   * a carnival ride or ticks since the rest began and nothing.
   */
  riders: number[];
};
/** The last three of those numbers for whoever `rail` carries, before any rounding. */
export function placeOn(rail: Rail): { n: number; along: number; across: number } {
  if (rail.on === 'zip') return { n: rail.n, along: rail.u, across: 0 };
  if (rail.on === 'car') return { n: rail.n * 2 + rail.c, along: rail.f, across: rail.g };
  return { n: rail.n, along: rail.t, across: 0 };
}
