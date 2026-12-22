// Something going into the field guide: a pencil scribbles, and two notes on a thumb piano say it is down. And a page being turned.
import type { Sound } from '../../paintball/sounds.ts';

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
export const noted = (rare: boolean): Sound => ({ t, out, tone, hiss, noise }) => {
  // Six short strokes, back and forth.
  for (let i = 0; i < 6; i++) hiss(noise, t + i * 0.062, 0.05, 0.05 + (i % 2) * 0.02, out, ['bandpass', i % 2 ? 3100 : 4300, i % 2 ? 4200 : 2900]);
  const pluck = (n: number, at: number, vol: number) => { tone({ wave: 'triangle', from: midi(n), t: t + at, len: 0.36, vol, out }); tone({ wave: 'sine', from: midi(n) * 5.4, t: t + at, len: 0.04, vol: vol * 0.35, out }); };
  (rare ? [74, 79, 83, 86, 91] : [74, 81]).forEach((n, i) => pluck(n, 0.4 + i * (rare ? 0.09 : 0.12), 0.15));
};
export const turned: Sound = ({ t, out, hiss, noise }) => { hiss(noise, t, 0.13, 0.07, out, ['bandpass', 1500, 4200]); hiss(noise, t + 0.12, 0.09, 0.05, out, ['bandpass', 3600, 1300]); };
