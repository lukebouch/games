import type { Sound } from '../../../engine/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** One long call that breaks at the top, then a few short ones going down: kyow, kyow-kyow-kyow. */
export const squawk: Sound = ({ t, out, tone, hiss, noise }) => {
  const hz = between(860, 1040);
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i <= n; i++) {
    const at = t + (i ? 0.22 + i * 0.15 : 0);
    const len = i ? 0.12 : 0.26;
    const k = i ? 1 - i * 0.06 : 1.08;
    tone({ wave: 'sawtooth', from: hz * k * 0.8, to: hz * k * 1.25, t: at, len: len * 0.45, vol: 0.05, out });
    tone({
      wave: 'sawtooth',
      from: hz * k * 1.25,
      to: hz * k * 0.7,
      t: at + len * 0.4,
      len: len * 0.7,
      vol: 0.055,
      out,
    });
    tone({
      wave: 'triangle',
      from: hz * k * 2.5,
      to: hz * k * 1.4,
      t: at + len * 0.4,
      len: len * 0.6,
      vol: 0.025,
      out,
    });
    hiss(noise, at, len, 0.03, out, ['bandpass', 2600, 1500]);
  }
};
/** It is hit, and very put out about it. */
export const squark: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 5; i++) {
    const hz = between(700, 1300);
    tone({ wave: 'sawtooth', from: hz, to: hz * 0.55, t: t + i * 0.09, len: 0.08, vol: 0.075, out });
  }
  hiss(noise, t, 0.4, 0.14, out, ['bandpass', 1100, 500]);
};
/** Both wings come down on the air. */
export const flap: Sound = ({ t, out, hiss, crunch }) => {
  hiss(crunch, t, 0.11, 0.2, out, ['lowpass', 900, 260]);
};
/** Chewing, all of it at once. */
export const munch: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 4; i++) hiss(crunch, t + i * 0.085, 0.05, 0.34, out, ['bandpass', between(1500, 2600), 900]);
  tone({ wave: 'sine', from: 520, to: 1040, t: t + 0.3, len: 0.12, vol: 0.12, out });
  tone({ wave: 'sine', from: 780, to: 1560, t: t + 0.4, len: 0.16, vol: 0.1, out });
};
/** It lets go: a short, rude one. */
export const pfft: Sound = ({ t, out, tone, hiss, noise }) => {
  const hz = between(150, 210);
  for (let i = 0; i < 4; i++)
    tone({
      wave: 'sawtooth',
      from: hz * (1 - i * 0.09),
      to: hz * (0.8 - i * 0.09),
      t: t + i * 0.035,
      len: 0.04,
      vol: 0.09,
      out,
    });
  hiss(noise, t, 0.15, 0.09, out, ['bandpass', 1300, 500]);
};
/** And it lands, wetly. */
export const plop: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 340, to: 90, t, len: 0.12, vol: 0.24, out });
  hiss(noise, t, 0.13, 0.2, out, ['lowpass', 1700, 300]);
  hiss(crunch, t + 0.05, 0.09, 0.12, out, ['bandpass', 900, 400]);
};
