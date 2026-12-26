// Which places are different today, and how. The server deals it, and everyone is told in one number.
import { shuffle } from '../../../kit/math.ts';
import type { Day } from '../skies/days.ts';
import { PLACES } from './places.ts';
import type { State } from './state.ts';

/** One more than the most states a place has. */
const BASE = 4;
/** How many places are different in a match, at the least and the most, where the season has as many. */
export const FEW = 6;
export const MANY = 8;

/**
 * Which state each place is in as one number, 0 for as usual or one more than its place in the list, the first place
 * counting least. It is exact for up to 26 places.
 */
export const codeOf = (states: readonly number[]) => states.reduceRight((n, s) => n * BASE + s, 0);
/** What of PLACES is different, by that number. Leaves out any that this build of the game doesn't know. */
export function statesOf(code: number | undefined): State[] {
  const out: State[] = [];
  for (let n = code ?? 0, i = 0; n >= 1 && i < PLACES.length; i++, n = Math.floor(n / BASE)) {
    const s = PLACES[i].states[(n % BASE) - 1];
    if (s) out.push(s);
  }
  return out;
}
/** The number for those states, by their ids, for a test or a visit that wants to see them. */
export const named = (ids: readonly string[]) =>
  codeOf(PLACES.map(p => 1 + p.states.findIndex(s => ids.includes(s.id))));
/** Six to eight places, each in a state that goes with the day. */
export function deal(rnd: () => number, day: Day): number {
  const states = PLACES.map(() => 0);
  const many = FEW + Math.floor(rnd() * (MANY - FEW + 1));
  const can = PLACES.map((p, i) => ({ i, odds: p.states.map(s => s.on?.(day) ?? 1) })).filter(c =>
    c.odds.some(o => o > 0),
  );
  for (const { i, odds } of shuffle(can, rnd).slice(0, many)) {
    let r = rnd() * odds.reduce((a, b) => a + b, 0);
    states[i] =
      1 +
      Math.max(
        0,
        odds.findIndex(o => o > 0 && (r -= o) <= 0),
      );
  }
  return codeOf(states);
}
