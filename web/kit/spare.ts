// Slow work for a match, such as robots learning a map, is done a bit a tick. Every room on a thread shares what a tick
// can spare for it, so however many have some to do, no tick takes them long.
import { clamp } from './math.ts';

/** Milliseconds a tick may take with such work in it, and what there is for that work however busy the rooms are. */
const WHOLE = 14;
const LEAST = 10;

/**
 * `left` is how many milliseconds of such work this tick has room for, and `used` how many there have ever been. With no
 * clock running, as in tests, there is no limit.
 */
export const spare = { left: Infinity, used: 0 };
/** Once some is done. */
export function spend(ms: number) {
  spare.left -= ms;
  spare.used += ms;
}
/** Runs it, and says how many milliseconds it took apart from such work, if anybody wants to know. */
export function timed(run: () => void, told?: (ms: number) => void) {
  const before = told ? performance.now() - spare.used : 0;
  run();
  told?.(performance.now() - spare.used - before);
}

/** What all else took in the last two ticks, as only every other one tells people what they see. */
const rest = [0, 0];
/** Around each tick of the thread, with all of its rooms. */
export function startTick() {
  spare.left = clamp(WHOLE - Math.max(...rest), LEAST, WHOLE);
  const from = performance.now();
  const { used } = spare;
  return () => {
    rest.push(performance.now() - from - (spare.used - used));
    rest.shift();
  };
}
