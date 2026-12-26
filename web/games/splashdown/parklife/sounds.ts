// What things to do in the park sound like.
import type { Sound } from '../../../engine/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** The rod whips over and the line runs off the reel, then the float lands. */
export const cast: Sound = ({ t, out, hiss, noise, tone }) => {
  hiss(noise, t + 0.02, 0.16, 0.3, out, ['bandpass', 700, 3200]);
  for (let i = 0; i < 16; i++)
    tone({ wave: 'square', from: 2300 - i * 45, t: t + 0.16 + i * 0.034 + i * i * 0.0006, len: 0.008, vol: 0.05, out });
};
/** Something small into the water. */
export const plop: Sound = ({ t, out, tone, hiss, noise }) => {
  const p = between(0.9, 1.15);
  tone({ wave: 'sine', from: 330 * p, to: 720 * p, t: t + 0.03, len: 0.09, vol: 0.3, out });
  hiss(noise, t, 0.09, 0.16, out, ['bandpass', 1700, 700]);
};
/** Down goes the float: a gulp, and a bell on the rod. */
export const dip: Sound = ({ t, out, tone, hiss, noise }) => {
  tone({ wave: 'sine', from: 520, to: 170, t, len: 0.16, vol: 0.5, out });
  hiss(noise, t, 0.16, 0.22, out, ['bandpass', 1100, 420]);
  for (const [i, f] of [1568, 1568, 2093].entries()) {
    tone({ wave: 'sine', from: f, t: t + 0.05 + i * 0.09, len: 0.3, vol: 0.2, out });
    tone({ wave: 'sine', from: f * 2.76, t: t + 0.05 + i * 0.09, len: 0.1, vol: 0.07, out });
  }
};
/** The reel, quicker and quicker, and then up out of the water. */
export const haul: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 24; i++) {
    const at = t + 0.85 * (1 - Math.pow(1 - i / 24, 0.75));
    tone({ wave: 'square', from: 1500 + i * 28, t: at, len: 0.01, vol: 0.07, out });
    hiss(noise, at, 0.012, 0.09, out, ['bandpass', 3600, 3600]);
  }
  hiss(noise, t + 0.62, 0.42, 0.42, out, ['bandpass', 700, 2600]);
  for (let i = 0; i < 7; i++)
    tone({
      wave: 'sine',
      from: between(500, 1100),
      to: between(900, 1700),
      t: t + 0.75 + i * 0.05,
      len: 0.05,
      vol: 0.09,
      out,
    });
};
/** Look what I've got. The better the catch, the more of it there is. */
export const tada =
  (grand: boolean): Sound =>
  ({ t, out, tone }) => {
    const notes = grand ? [523, 659, 784, 1047, 1319] : [587, 740, 880];
    notes.forEach((f, i) => {
      const last = i === notes.length - 1;
      const at = t + i * 0.085;
      tone({ wave: 'triangle', from: f, t: at, len: last ? 0.5 : 0.12, vol: 0.26, out });
      tone({ wave: 'square', from: f * 2, t: at, len: last ? 0.3 : 0.07, vol: 0.035, out });
    });
  };
/** It got away. */
export const away: Sound = ({ t, out, tone }) => {
  tone({ wave: 'triangle', from: 440, to: 392, t, len: 0.14, vol: 0.2, out });
  tone({ wave: 'triangle', from: 349, to: 262, t: t + 0.15, len: 0.3, vol: 0.2, out });
};
/** A coin goes down, a clockwork starts and the shutter opens. */
export const coin: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  for (const [at, f] of [
    [0, 3100],
    [0.07, 2600],
    [0.13, 3500],
  ]) {
    tone({ wave: 'sine', from: f, t: t + at, len: 0.13, vol: 0.13, out });
    tone({ wave: 'sine', from: f * 1.51, t: t + at, len: 0.07, vol: 0.07, out });
  }
  hiss(crunch, t + 0.24, 0.07, 0.7, out, ['lowpass', 1500, 300]);
  tone({ wave: 'square', from: 150, to: 70, t: t + 0.24, len: 0.07, vol: 0.16, out });
  for (let i = 0; i < 8; i++) hiss(noise, t + 0.36 + i * 0.05, 0.012, 0.12, out, ['bandpass', 2600, 2600]);
};
/** Its clockwork, a tick at a time, and the shutter falling when that runs out. */
export const tick: Sound = ({ t, out, hiss, noise }) => hiss(noise, t, 0.012, 0.12, out, ['bandpass', 2900, 2900]);
export const shutter: Sound = ({ t, out, tone, hiss, crunch }) => {
  hiss(crunch, t, 0.09, 0.9, out, ['lowpass', 1300, 220]);
  tone({ wave: 'square', from: 130, to: 55, t, len: 0.1, vol: 0.2, out });
  hiss(crunch, t + 0.1, 0.05, 0.4, out, ['lowpass', 900, 200]);
};
/** Someone has been spotted. */
export const spotted: Sound = ({ t, out, tone }) => {
  for (const [i, f] of [1175, 1568].entries())
    tone({ wave: 'triangle', from: f, t: t + i * 0.08, len: 0.16, vol: 0.2, out });
};
/** Three strikes of a flint, and it takes. */
export const strike: Sound = ({ t, out, hiss, noise, crunch, tone }) => {
  for (const at of [0.1, 0.62, 1.1]) {
    hiss(noise, t + at, 0.05, 0.4, out, ['bandpass', 4800, 2400]);
    tone({ wave: 'square', from: 2800, to: 1900, t: t + at, len: 0.02, vol: 0.06, out });
  }
  hiss(crunch, t + 1.25, 0.7, 0.5, out, ['lowpass', 300, 1100]);
};
/** Seconds that one piece of a noise that goes on lasts. */
export const PIECE = 1;
export const crackle: Sound = ({ t, out, hiss, noise, crunch }) => {
  hiss(crunch, t, 1.4, 0.13, out, ['lowpass', 420, 380]);
  for (let i = 0; i < 6; i++)
    hiss(noise, t + Math.random() * PIECE, between(0.006, 0.03), between(0.08, 0.3), out, [
      'bandpass',
      between(1400, 4200),
      900,
    ]);
};
/** Bubbles coming up in a pool. */
export const bubble: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 1.3, 0.05, out, ['bandpass', 900, 700]);
  for (let i = 0; i < 7; i++) {
    const f = between(170, 420);
    const at = t + Math.random() * PIECE;
    tone({
      wave: 'sine',
      from: f,
      to: f * between(1.5, 2.1),
      t: at,
      len: between(0.04, 0.09),
      vol: between(0.05, 0.13),
      out,
    });
  }
};
/** Squeaky clean. */
export const fresh: Sound = ({ t, out, hiss, noise, tone }) => {
  hiss(noise, t, 0.6, 0.2, out, ['bandpass', 2600, 900]);
  for (const [i, f] of [1200, 1650, 2200].entries())
    tone({ wave: 'sine', from: f, to: f * 1.25, t: t + 0.2 + i * 0.09, len: 0.1, vol: 0.13, out });
};
/** Poured over ice, and drunk through a straw to the last of it. */
export const pour: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 3; i++)
    tone({ wave: 'sine', from: between(2300, 3300), t: t + 0.02 + i * 0.05, len: 0.06, vol: 0.09, out });
  for (let i = 0; i < 9; i++)
    tone({ wave: 'sine', from: 380 + i * 55, to: 460 + i * 60, t: t + 0.1 + i * 0.065, len: 0.07, vol: 0.09, out });
  for (let i = 0; i < 10; i++)
    hiss(noise, t + 1.05 + i * 0.075, 0.05, 0.12 + i * 0.012, out, ['bandpass', 520 + (i & 1) * 260, 340]);
};
/** The kite taking the wind. */
export const flutter: Sound = ({ t, out, hiss, noise }) => {
  for (let i = 0; i < 14; i++)
    hiss(noise, t + i * 0.06 + between(0, 0.02), 0.05, 0.16 * Math.min(1, i / 4), out, [
      'bandpass',
      between(700, 1700),
      500,
    ]);
};
