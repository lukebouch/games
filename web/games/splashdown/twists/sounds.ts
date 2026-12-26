import type { Sound } from '../../../engine/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A star comes down: a long falling whistle with a roar under it. */
export const falling: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  tone({ wave: 'sine', from: 1900, to: 240, t, len: 3.4, vol: 0.13, out, hold: true });
  tone({ wave: 'triangle', from: 1420, to: 170, t: t + 0.08, len: 3.3, vol: 0.06, out, hold: true });
  hiss(crunch, t + 0.6, 4, 0.35, out, ['lowpass', 260, 900]);
  hiss(noise, t + 1.2, 3, 0.12, out, ['bandpass', 700, 2400]);
};
/** It hits: a deep thud, rocks thrown about, and a shimmer after. */
export const landed: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  tone({ wave: 'sine', from: 110, to: 26, t, len: 1.1, vol: 0.9, out });
  hiss(crunch, t, 0.9, 0.9, out, ['lowpass', 1400, 90]);
  for (let i = 0; i < 9; i++)
    hiss(noise, t + 0.25 + i * 0.09 + between(0, 0.05), 0.06, 0.22 * (1 - i / 12), out, [
      'bandpass',
      between(400, 1300),
      300,
    ]);
  for (let i = 0; i < 6; i++)
    tone({ wave: 'sine', from: 1320 * [1, 1.25, 1.5, 2, 2.5, 3][i], t: t + 0.3 + i * 0.08, len: 1.4, vol: 0.035, out });
};
/** Paint slaps tight rubber, which squeaks. */
export const squeak: Sound = ({ t, out, tone, hiss, crunch }) => {
  hiss(crunch, t, 0.09, 0.4, out, ['lowpass', 1200, 300]);
  const hz = between(620, 900);
  tone({ wave: 'triangle', from: hz, to: hz * 1.6, t: t + 0.03, len: 0.09, vol: 0.12, out });
  tone({ wave: 'triangle', from: hz * 1.5, to: hz * 1.1, t: t + 0.12, len: 0.08, vol: 0.09, out });
};
/** A bang, and all the air goes out of it with a long rude noise. */
export const deflate: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  hiss(noise, t, 0.12, 0.9, out, ['highpass', 500]);
  hiss(crunch, t, 0.3, 0.8, out, ['lowpass', 2000, 200]);
  for (let i = 0; i < 26; i++) {
    const u = i / 26;
    const hz = 210 - 90 * u + Math.sin(i * 1.3) * 34;
    tone({
      wave: 'sawtooth',
      from: hz,
      to: hz * 0.86,
      t: t + 0.12 + i * 0.085,
      len: 0.075,
      vol: 0.13 * (1 - u * 0.7),
      out,
    });
  }
  hiss(noise, t + 0.1, 2.2, 0.16, out, ['bandpass', 1700, 500]);
};
