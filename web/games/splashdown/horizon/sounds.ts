// What carries over kilometres of sea: a volcano, and a ship's horn. Dull and long, as the air takes the edge off.
import type { Sound } from '../../../engine/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A mountain going up, some way off: a thud you feel, then a rumble that rolls round and dies away. */
export const eruption: Sound = ({ t, out, tone, hiss, crunch }) => {
  tone({ wave: 'sine', from: 74, to: 26, t, len: 1.5, vol: 0.75, out });
  tone({ wave: 'triangle', from: 110, to: 34, t: t + 0.04, len: 0.5, vol: 0.2, out });
  hiss(crunch, t, 0.9, 0.55, out, ['lowpass', 520, 90]);
  for (let i = 0; i < 9; i++)
    hiss(crunch, t + 0.5 + i * 0.55 + between(0, 0.3), between(0.8, 1.5), 0.36 * (1 - i / 10), out, [
      'lowpass',
      between(150, 330),
      60,
    ]);
};
/** Two low notes, a long way off. */
export const horn: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const [late, len] of [
    [0, 1.5],
    [2.1, 2.4],
  ]) {
    for (const [hz, vol] of [
      [77, 0.2],
      [97, 0.14],
      [154, 0.05],
    ])
      tone({ wave: 'sawtooth', from: hz * 0.97, to: hz, t: t + late, len, vol: vol * 0.5, out, hold: true });
    hiss(noise, t + late, len, 0.03, out, ['lowpass', 300]);
  }
};
/** Forty tonnes of whale comes down flat. */
export const slap: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 90, to: 38, t, len: 0.35, vol: 0.4, out });
  hiss(crunch, t, 0.5, 0.45, out, ['lowpass', 800, 160]);
  hiss(noise, t + 0.05, 1.1, 0.2, out, ['bandpass', 1300, 500]);
};
