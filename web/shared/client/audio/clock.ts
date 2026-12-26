// Three clocks tell the time of a sound: the server's, this page's and the audio's own.
type Sample = { rtt: number; off: number };
/** How many answers from the server are weighed against each other. */
const SAMPLES = 12;

/** This page's clock, in seconds. */
export const local = () => performance.now() / 1000;
let samples: Sample[] = [];
/** What to add to this page's clock for the server's, or null until it is known. */
let offset: number | null = null;
/** What to add to this page's clock for the audio's, or null until it is known. */
let lag: number | null = null;

/** Goes straight to a reading far from the one before, and eases towards one nearby. */
const settle = (was: number | null, now: number, jump: number, ease: number) =>
  was === null || Math.abs(now - was) > jump ? now : was + (now - was) * ease;

export const resetClock = () => {
  samples = [];
};
export function clockSample(sent: number, server: number) {
  const now = local();
  const rtt = now - sent;
  samples.push({ rtt, off: server - (sent + now) / 2 });
  if (samples.length > SAMPLES) samples.shift();
  // The quickest round trip had the least queueing, so its midpoint is the most trustworthy.
  const best = samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)).off;
  offset = settle(offset, best, 0.03, 0.3);
}
export function forgetServer() {
  resetClock();
  offset = null;
}
export const knowsServer = () => offset !== null;

/** Local seconds to audio time, counting the delay before the speakers actually sound. */
export function measure(ctx: AudioContext) {
  const ts = ctx.getOutputTimestamp?.();
  const now = local();
  let v = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) - now;
  if (ts?.contextTime && ts.performanceTime && Math.abs(now - ts.performanceTime / 1000) < 1)
    v = ts.contextTime - ts.performanceTime / 1000;
  lag = settle(lag, v, 0.05, 0.1);
}
/** The audio's clock stops with it, so it is measured afresh once it runs again. */
export const forgetAudio = () => {
  lag = null;
};
export const measured = () => lag !== null;

export const audioTime = (server: number) => (offset === null || lag === null ? null : server - offset + lag);
export const serverNow = () => local() + (offset ?? 0);
/**
 * Server time at a moment on this page's own clock (seconds), or null until it is known. Music is heard at the server
 * time it is cued for.
 */
export const serverTime = (at = local()) => (offset === null ? null : at + offset);
