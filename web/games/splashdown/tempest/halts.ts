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
/** Those of one line of cable out of what a match tells of all of them (twister.ts Told). */
export const haltsOf = (told: readonly number[], line: number): number[] =>
  told.flatMap((n, i) => (i % 3 === 0 && n === line ? [told[i + 1], told[i + 2]] : []));

/** How many ticks its cars have stood still by a tick, which may be a fraction. */
export function gone(c: Cable, tick: number): number {
  const all = halts.get(c);
  if (!all) return 0;
  let n = 0;
  for (let i = 0; i < all.length && tick > all[i]; i += 2) n += stood(tick - all[i], all[i + 1] - all[i]);
  return n;
}
/** The same for one stop `long` ticks long, `t` ticks after it began. */
function stood(t: number, long: number) {
  if (t < EASES) return (t * t) / (2 * EASES);
  const off = t - long + EASES;
  if (off <= 0) return t - EASES / 2;
  if (off < EASES) return long - 1.5 * EASES + off - (off * off) / (2 * EASES);
  return long - EASES;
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
