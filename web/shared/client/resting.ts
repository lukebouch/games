// The page's frame loop, which rests while nothing on the page needs it, so that one left open does next to nothing.

/**
 * How long it goes on once nothing needs it, in ms. Long enough to see how fast the screen refreshes (`Refresh` in
 * frameRates.ts).
 */
const LINGER = 3000;
/** How often it asks whether anything does, while it rests. What can say so at once calls `wake`. */
const LOOK = 250;

/** What it runs on: the browser's, or a test's. */
type Host = {
  now: () => number;
  request: (run: (ms: number) => void) => unknown;
  every: (run: () => void, ms: number) => ReturnType<typeof setInterval>;
  stop: (timer: ReturnType<typeof setInterval>) => void;
};
const PAGE: Host = {
  now: () => performance.now(),
  request: run => requestAnimationFrame(run),
  every: (run, ms) => setInterval(run, ms),
  stop: timer => clearInterval(timer),
};

/**
 * Calls `frame` on every refresh of the screen for as long as `needed`, and a little longer. `rested` is true for the
 * first after a rest. Gives back what wakes it.
 */
export function resting(needed: () => boolean, frame: (ms: number, rested: boolean) => void, host = PAGE) {
  let until = host.now() + LINGER;
  let rested = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  const next = (ms: number) => {
    // Asked for first, so that nothing below can be the end of them.
    if (needed()) until = ms + LINGER;
    if (ms < until) host.request(next);
    else timer = host.every(look, LOOK);
    const first = rested;
    rested = !!timer;
    frame(ms, first);
  };
  const look = () => {
    if (needed()) wake();
  };
  const wake = () => {
    until = Math.max(until, host.now() + LINGER);
    if (!timer) return;
    host.stop(timer);
    timer = null;
    host.request(next);
  };
  host.request(next);
  return wake;
}
