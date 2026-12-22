// A find going into the explorer's log: a page slides in, the ranger's stamp comes down on it, and a few notes on a wooden xylophone.
import type { Sound } from '../../paintball/sounds.ts';

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Seconds from the page sliding in to the stamp coming down. log.css has the same. */
export const DOWN = 0.42;
/** Secrets get a longer run, and a shimmer after it. */
export const noted = (secret: boolean): Sound => ({ t, out, tone, hiss, noise, crunch }) => {
  hiss(noise, t, 0.16, 0.1, out, ['bandpass', 5200, 2600]);
  tone({ wave: 'sine', from: 190, to: 62, t: t + DOWN, len: 0.13, vol: 0.5, out }); hiss(crunch, t + DOWN, 0.06, 0.26, out, ['lowpass', 1500, 320]);
  const bar = (n: number, at: number, vol: number) => { tone({ wave: 'sine', from: midi(n), t: t + at, len: 0.42, vol, out }); tone({ wave: 'sine', from: midi(n) * 3.93, t: t + at, len: 0.07, vol: vol * 0.4, out }); };
  (secret ? [69, 74, 76, 78, 81, 86] : [69, 74, 78]).forEach((n, i, l) => bar(n, DOWN + 0.13 + i * 0.1, i === l.length - 1 ? 0.24 : 0.17));
  if (secret) for (let i = 0; i < 7; i++) tone({ wave: 'sine', from: midi([98, 102, 105, 110][i % 4]), t: t + DOWN + 0.72 + i * 0.07, len: 0.3, vol: 0.035, out });
};
