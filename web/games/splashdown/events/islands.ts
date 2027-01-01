// Each island gets the stage once, while people are still free to cross it. All times are seconds
// relative to the first rocket, the first outflow of lava or the start of the ebb.
import { sees, type World } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';
import { unaided } from '../jumper.ts';
import { MAPS } from '../maps.ts';
import type { Spot } from '../parts.ts';

export const ANNOUNCE = 18;
export const NOTICE = 14;
export const LASTS = 72;
export const CLOSING = 10;
export const islandOf = (w: World) => MAPS.findIndex(m => m.name === w.name);

// Even the shortest match needs a window of possible start times. Clamping an already rolled
// time to the end of the event would make nearly every wave break at the same instant.
export function firstWeather(w: World, seconds: number, [from, to]: readonly [number, number], roll: number) {
  const quiet = islandOf(w) < 0 ? 0 : ANNOUNCE + NOTICE + LASTS + 5;
  const early = Math.max(quiet, seconds * from);
  const late = Math.max(quiet + 24, seconds * to);
  return early + roll * (late - early);
}

/** The tick it starts (in the future during the notice) and one bit per treasure already dug up.
 * The rides use the usual list of riders. No clock, particles or changing terrain in the messages. */
export type Told = { islandEvent: [] | [start: number, dug: number] };
/** The rides they have already won prizes on. */
export type Mine = { tickets?: number };

/** The same test in the prompt and on the server. In particular a cache under the beach cannot be dug
 * through the roof, and being knocked down or carried past one isn't a chance to take it. */
export function within(w: World, b: Jumper, at: Spot) {
  if (b.floored || b.perch || b.swim || b.line || !b.ground || !unaided(b)) return false;
  const dx = at.x - b.x;
  const dy = at.y - b.y;
  const dz = at.z - b.z;
  return Math.abs(dy) <= 1 && dx * dx + dz * dz < 2.8 ** 2 && sees(w, b.x, b.y + 1.1, b.z, at.x, at.y + 0.5, at.z);
}
