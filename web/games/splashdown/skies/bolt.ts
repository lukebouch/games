// Lightning, by the match's clock: everyone sees the same bolt come down in the same place at the same moment. It is
// only to look at, and hurts nobody. Without three.js, which the server does not have: lightning.ts draws it.
import { hash } from '../../../engine/kit.ts';
import { ticks } from '../../../engine/numbers.ts';

/** There is a chance of a bolt once in each this many ticks, somewhere in the first part of them. */
const EVERY = ticks(5.5);
export type Bolt = {
  /** Which chance it was, for whoever needs another number of its own. */ n: number;
  /** The tick it strikes at. */ at: number;
  x: number;
  z: number;
};
/**
 * The last bolt before a tick, or null if the last chance came to nothing. `storm` is how close the storm is, 0 to 1,
 * and it strikes in a field of `w` by `d`, and round it. `was` is the last one asked for, which is given back while it
 * is still that one.
 */
export function boltAt(tick: number, storm: number, w: number, d: number, was: Bolt | null = null): Bolt | null {
  const n = Math.floor(tick / EVERY);
  const at = n * EVERY + Math.floor(hash(n, 1, 501) * EVERY * 0.6);
  if (tick < at || hash(n, 2, 502) > storm * 0.85) return null;
  if (was?.n === n) return was;
  return { n, at, x: (hash(n, 3, 503) - 0.5) * w * 1.15, z: (hash(n, 4, 504) - 0.5) * d * 1.15 };
}
/**
 * How bright the sky is lit, `s` seconds after a bolt: it strikes, and once more just after, then fades. Never more
 * than two flashes a second, and for those who asked for less motion one slow glow.
 */
export function flash(s: number, calm: boolean) {
  if (s < 0 || s > 1.2) return 0;
  if (calm) return 0.22 * Math.min(1, s / 0.25) * Math.max(0, 1 - s / 1.2);
  const first = Math.exp(-s * 13);
  const again = s > 0.17 ? 0.75 * Math.exp(-(s - 0.17) * 5.5) : 0;
  return Math.max(first, again);
}
