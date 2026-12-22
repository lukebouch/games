// The server's side of what there is to drive: where each one is, and who is in it.
import type { Host, Part } from '../parts.ts';

/** How many numbers each has in Told.fleet. */
export const EACH = 12;
export type Told = {
  /** Every one there is, EACH numbers each: its place in CRAFT, x, y, z, yaw, pitch, roll, how fast it goes, then who is in each seat, the driver's first, or 0. */
  fleet: number[];
};
export const fleet = (_host: Host): Part => ({
  view: () => ({ fleet: [] }),
});
