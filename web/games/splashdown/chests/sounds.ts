// A chest: how it hums, creaks open and what it plays then, and what hops out coming down.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);
/** Seconds that one piece of a hum lasts. The next starts halfway, and the two fade into each other. */
export const HUM = 1.6;
/** Soft voices on an open fifth: low and woody, or high and shimmering for a gilded one. */
export const hum =
  (gilded: boolean): Sound =>
  k => {
    const { t, tone } = k;
    const out = swell(k, 1, HUM);
    for (const [n, vol] of gilded
      ? ([
          [62, 0.1],
          [69, 0.1],
          [74, 0.07],
          [78, 0.05],
        ] as const)
      : ([
          [50, 0.1],
          [57, 0.07],
        ] as const)) {
      tone({ wave: 'sine', from: midi(n) * 1.003, t, len: HUM, vol, out, hold: true });
      tone({ wave: 'triangle', from: midi(n) * 0.997, t, len: HUM, vol: vol * 0.45, out, hold: true });
    }
    // Now and then a glint can be heard as well as seen.
    if (gilded || Math.random() < 0.3) {
      const n = [86, 90, 93, 98][Math.floor(Math.random() * 4)];
      tone({ wave: 'sine', from: midi(n), t: t + between(0.3, 0.9), len: 0.5, vol: gilded ? 0.05 : 0.025, out });
    }
  };
/** A key turning in a big old lock. */
export const unlock: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const [at, f] of [
    [0, 900],
    [0.09, 1250],
    [0.2, 760],
    [0.3, 420],
  ] as const) {
    hiss(noise, t + at, 0.035, 0.3, out, ['bandpass', f * 3, f * 2]);
    tone({ wave: 'triangle', from: f, to: f * 0.7, t: t + at, len: 0.05, vol: 0.2, out });
  }
};
/** Dry hinges, in the stick and slip they really go by: faster as it swings. */
export const creak: Sound = ({ t, out, tone, hiss, crunch }) => {
  let at = 0;
  for (let i = 0; i < 26 && at < 0.62; i++) {
    const f = 240 + 210 * (at / 0.62) + between(-18, 18);
    tone({ wave: 'sawtooth', from: f, to: f * 1.12, t: t + at, len: 0.03, vol: 0.055 + 0.05 * at, out });
    hiss(crunch, t + at, 0.02, 0.1, out, ['bandpass', f * 4, f * 3]);
    at += 0.038 - 0.028 * at;
  }
  // The lid comes to rest against its chain.
  tone({ wave: 'sine', from: 130, to: 60, t: t + 0.62, len: 0.14, vol: 0.4, out });
  hiss(crunch, t + 0.62, 0.09, 0.3, out, ['lowpass', 900, 200]);
};
/** Plain chests get four notes up. Gilded ones get the whole band, a roll of bells and a chord to finish. */
export const fanfare =
  (gilded: boolean): Sound =>
  ({ t, out, tone, hiss, noise }) => {
    const brass = (n: number, at: number, len: number, vol: number) => {
      tone({ wave: 'p25', from: midi(n), t: t + at, len, vol, out, hold: true });
      tone({ wave: 'sawtooth', from: midi(n) * 1.004, t: t + at, len, vol: vol * 0.35, out, hold: true });
    };
    const bell = (n: number, at: number, vol: number) => {
      tone({ wave: 'sine', from: midi(n), t: t + at, len: 0.7, vol, out });
      tone({ wave: 'sine', from: midi(n) * 2.76, t: t + at, len: 0.18, vol: vol * 0.35, out });
    };
    if (!gilded) {
      [67, 71, 74, 79].forEach((n, i) => {
        bell(n, i * 0.075, 0.2);
        brass(n - 12, i * 0.075, i === 3 ? 0.4 : 0.07, 0.09);
      });
      return;
    }
    for (const [n, at, len] of [
      [62, 0, 0.1],
      [62, 0.12, 0.1],
      [62, 0.24, 0.1],
      [67, 0.36, 0.3],
      [71, 0.36, 0.3],
      [74, 0.7, 0.14],
      [71, 0.86, 0.12],
      [79, 1, 0.8],
      [74, 1, 0.8],
      [67, 1, 0.8],
      [55, 1, 0.8],
    ])
      brass(n, at, len, 0.085);
    for (let i = 0; i < 14; i++) bell(79 + [0, 4, 7, 12, 16, 19, 24][i % 7], 0.36 + i * 0.075, 0.07);
    hiss(noise, t + 1, 1.3, 0.12, out, ['highpass', 5200, 3000]);
  };
/** Something flies out of it, each a little higher than the last. */
export const hop =
  (n: number): Sound =>
  ({ t, out, tone }) =>
    tone({ wave: 'triangle', from: 260 + n * 60, to: 620 + n * 120, t, len: 0.18, vol: 0.22, out });
export const land: Sound = ({ t, out, tone, hiss, crunch }) => {
  tone({ wave: 'sine', from: between(170, 210), to: 80, t, len: 0.09, vol: 0.32, out });
  hiss(crunch, t, 0.07, 0.2, out, ['lowpass', 1100, 300]);
  tone({ wave: 'sine', from: midi(88), t: t + 0.03, len: 0.25, vol: 0.06, out });
};
/** Pushed at without a key. */
export const locked: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const at of [0, 0.08, 0.16]) {
    hiss(noise, t + at, 0.04, 0.22, out, ['bandpass', 2100, 1300]);
    tone({ wave: 'triangle', from: between(300, 360), to: 220, t: t + at, len: 0.05, vol: 0.2, out });
  }
};
