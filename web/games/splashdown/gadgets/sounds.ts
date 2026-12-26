// The jetpack's roar, and the hook thrown, caught, wound in and let go.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

/**
 * Seconds that one piece of the roar lasts, and one of the winding in. The next starts halfway, and the two fade into
 * each other.
 */
export const PIECE = 0.5;
export const WIND = 0.3;
const between = (low: number, high: number) => low + Math.random() * (high - low);

/** It lights: a thump, and a rush that rises. */
export const ignite: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 150, to: 46, t, len: 0.2, vol: 0.45, out });
  hiss(crunch, t, 0.24, 0.5, out, ['lowpass', 320, 1300]);
  hiss(noise, t + 0.02, 0.3, 0.22, out, ['bandpass', 700, 2300]);
};
/** Burning, higher as the fuel goes: `left` is how much there is of it. */
export const roar =
  (left: number): Sound =>
  k => {
    const { t, tone, hiss, noise, crunch } = k;
    const g = swell(k, 0.8, PIECE);
    const up = 1 + (1 - left) * 0.35;
    hiss(crunch, t, PIECE * 9, 0.55, g, ['lowpass', 520 * up]);
    hiss(noise, t, PIECE * 9, 0.2, g, ['bandpass', 1500 * up]);
    for (const hz of [62, 93.5])
      tone({ wave: 'sawtooth', from: hz * up, t, len: PIECE, vol: 0.06, out: g, hold: true });
  };
/** Out: a cough or two and a sigh. */
export const splutter: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  for (const [late, k] of [
    [0, 1],
    [0.13, 0.7],
    [0.31, 0.45],
  ]) {
    hiss(crunch, t + late, 0.08, 0.5 * k, out, ['lowpass', 900, 240]);
    tone({ wave: 'square', from: 95, to: 52, t: t + late, len: 0.06, vol: 0.08 * k, out });
  }
  hiss(noise, t + 0.1, 0.55, 0.13, out, ['bandpass', 1500, 380]);
};
/** The same under water, where it is a boil. */
export const boil: Sound = ({ t, out, tone, hiss, crunch }) => {
  hiss(crunch, t, PIECE, 0.6, out, ['lowpass', 420, 200]);
  for (let i = 0; i < 7; i++) {
    const hz = between(130, 380);
    tone({ wave: 'sine', from: hz, to: hz * 1.8, t: t + i * 0.06 + between(0, 0.03), len: 0.07, vol: 0.14, out });
  }
};

/** Flung from the hand, its rope running out after it. */
export const thrown: Sound = ({ t, out, tone, hiss, noise }) => {
  tone({ wave: 'triangle', from: 320, to: 120, t, len: 0.08, vol: 0.28, out });
  hiss(noise, t, 0.28, 0.32, out, ['bandpass', 800, 3000]);
  for (let i = 0; i < 9; i++)
    hiss(noise, t + 0.04 + i * 0.032, 0.018, 0.12 * (1 - i / 12), out, ['bandpass', 2600, 1800]);
};
/** Steel bites, and the rope snaps tight. */
export const caught: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  for (const [hz, vol, len] of [
    [1870, 0.17, 0.2],
    [2790, 0.1, 0.14],
    [4210, 0.05, 0.08],
  ])
    tone({ wave: 'triangle', from: hz, to: hz * 0.985, t, len, vol, out });
  hiss(crunch, t, 0.09, 0.55, out, ['lowpass', 1500, 320]);
  hiss(noise, t, 0.03, 0.3, out, ['bandpass', 3400, 2000]);
  tone({ wave: 'sine', from: 210, to: 96, t: t + 0.05, len: 0.16, vol: 0.22, out });
};
/** The reel, clicking round. */
export const wind: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 6; i++) {
    hiss(noise, t + (i * WIND) / 6, 0.014, 0.2, out, ['bandpass', 3000, 2200]);
    tone({ wave: 'square', from: 540, to: 400, t: t + (i * WIND) / 6, len: 0.014, vol: 0.045, out });
  }
  tone({ wave: 'sawtooth', from: 170, to: 215, t, len: WIND, vol: 0.035, out, hold: true });
};
/** Let go, and the end comes whipping back. */
export const loosed: Sound = ({ t, out, tone, hiss, noise }) => {
  tone({ wave: 'triangle', from: 260, to: 620, t, len: 0.07, vol: 0.14, out });
  hiss(noise, t + 0.02, 0.2, 0.22, out, ['bandpass', 2400, 900]);
};
