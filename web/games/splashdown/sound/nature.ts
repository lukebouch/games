// What the island is heard to do of itself: water, insects, birds and beasts, a fair. All of it made here from noise
// and a few tones, as plain sums over arrays with no page and no Web Audio, so that the worker makes it out of the way
// of the game and a script can hear it.
// LOOPS go round without a seam and never stop while they are about. CALLS are heard once, now and then, each in a few
// takes so that no two are quite alike. How loud any of them is belongs to ambience.ts: here each comes out as loud as
// the next.
import { random } from '../../../shared/music.ts';
import { CALL } from './nature/calls.ts';
import { LOOP } from './nature/loops.ts';
import { HZ, filter, lay } from './nature/tape.ts';

export { HZ };
export type Loop = keyof typeof LOOP;
export type Call = keyof typeof CALL;
export const LOOPS = Object.keys(LOOP) as Loop[];
export const CALLS = Object.keys(CALL) as Call[];
/** How many takes there are of a call. */
export const takesOf = (c: Call) => (c === 'bird' ? 6 : 3);

/**
 * Takes the very bottom out, and brings it to the same loudness as the rest: a loop by how much there is of it all
 * through, and a call by its loudest tenth of a second, neither ever past 1.
 */
function level(x: Float32Array, call: boolean) {
  // A loop goes through the filter twice, and it is the second time that is kept, which begins as the first ended.
  const y = call
    ? filter(x, 'high', 45)
    : filter(lay(lay(new Float32Array(2 * x.length), x), x, x.length / HZ), 'high', 45).slice(x.length);
  const step = HZ / 10;
  let most = 0;
  let all = 0;
  let top = 0;
  for (let i = 0; i < y.length; i += step) {
    let s = 0;
    let n = 0;
    for (let j = i; j < Math.min(y.length, i + step); j++, n++) {
      s += y[j] * y[j];
      const a = Math.abs(y[j]);
      if (a > top) top = a;
    }
    all += s;
    if (n === step) most = Math.max(most, s / n);
  }
  const g = Math.min(0.95 / (top || 1), (call ? 0.18 : 0.1) / Math.sqrt((call ? most : all / y.length) || 1));
  for (let i = 0; i < y.length; i++) y[i] *= g;
  return y;
}
/** Makes one of them, the same each time for the same take. */
export function make(what: Loop | Call, take = 0): Float32Array<ArrayBuffer> {
  const r = random(Math.imul(take + 1, 7919) ^ (what.length * 131 + what.charCodeAt(0) * 17 + what.charCodeAt(1)));
  return (
    what in LOOP ? level(LOOP[what as Loop](r), false) : level(CALL[what as Call](r, take), true)
  ) as Float32Array<ArrayBuffer>;
}
