// When the cable cars stand still, as they do for a twister. They go by the match's clock, so what stops them is time
// the clock has that they haven't. The server says when, a little ahead, and everyone works out the rest.
import type { Cable } from '../rides/lines.ts';

/** Ticks a car takes to come to a stop out on its rope, and to be up to its speed again. */
export const EASES = 100;
const halts = new WeakMap<Cable, readonly number[]>();
/** From which tick to which each time that it stops, all of this match's in order. */
export const halt = (c: Cable, all: readonly number[]) => {
  halts.set(c, all);
};
/** How many ticks its cars have stood still by a tick, which may be a fraction. */
export function gone(c: Cable, tick: number): number {
  const all = halts.get(c);
  if (!all) return 0;
  let n = 0;
  for (let i = 0; i < all.length; i += 2) {
    const t = tick - all[i];
    const long = all[i + 1] - all[i];
    const s = t - long + EASES;
    if (t <= 0) break;
    n +=
      t < EASES
        ? (t * t) / (2 * EASES)
        : s <= 0
          ? t - EASES / 2
          : s < EASES
            ? long - 1.5 * EASES + s - (s * s) / (2 * EASES)
            : long - EASES;
  }
  return n;
}
/** Whether they stand still then, or are coming to it. */
export function halted(c: Cable, tick: number) {
  const all = halts.get(c);
  if (all) {
    for (let i = 0; i < all.length; i += 2) {
      if (tick > all[i] && tick < all[i + 1]) return true;
    }
  }
  return false;
}
