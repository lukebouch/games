import type { Sound } from '../../../engine/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A heavy crate hits the ground, and its sides fall out. */
export const thump: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  tone({ wave: 'sine', from: 95, to: 36, t, len: 0.35, vol: 0.6, out });
  hiss(crunch, t, 0.25, 0.6, out, ['lowpass', 700, 120]);
  for (const late of [0.22, 0.27, 0.36, 0.42])
    hiss(noise, t + late, 0.07, 0.3, out, ['bandpass', between(500, 1100), 300]);
};
