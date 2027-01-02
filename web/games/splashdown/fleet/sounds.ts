// What the fleet sounds like: a motor each, a horn each, tyres, and hulls on the water.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';
import type { Craft } from './drive.ts';

/** Seconds that one piece of a motor lasts. The next starts halfway through, and the two fade into each other. */
export const PIECE = 0.5;
const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A motor turning over at `from` going on to `to`, each a share of its fastest, with `load` how hard it works. */
export const motor =
  (kind: Craft, from: number, to: number, load: number): Sound =>
  k => {
    const { t, tone, hiss, noise, crunch } = k;
    const len = PIECE;
    const on = (low: number, high: number) => ({ from: low + (high - low) * from, to: low + (high - low) * to });
    if (kind === 'cart') {
      // Electric: a whine over a hum, with nothing at all when it stands still.
      const out = swell(k, 0.55 * Math.min(1, to * 3 + load * 0.4), PIECE);
      tone({ wave: 'triangle', ...on(70, 330), t, len, vol: 0.2, out, hold: true });
      tone({ wave: 'sine', ...on(210, 990), t, len, vol: 0.07, out, hold: true });
      tone({ wave: 'sawtooth', ...on(70, 331.5), t, len, vol: 0.022, out, hold: true });
      hiss(crunch, t, len * 4, 0.1 * to, out, ['lowpass', 500]);
    } else if (kind === 'buggy') {
      const out = swell(k, 0.5 + load * 0.35, PIECE);
      // An engine with no silencer: a low bark and its octaves, a little out of tune.
      for (const [m, v] of [
        [1, 0.13],
        [1.012, 0.1],
        [2, 0.06],
        [3.02, 0.03],
      ])
        tone({ wave: 'sawtooth', from: on(46, 168).from * m, to: on(46, 168).to * m, t, len, vol: v, out, hold: true });
      hiss(crunch, t, len * 4, 0.22 + 0.2 * load, out, ['lowpass', 260 + 700 * to]);
    } else if (kind === 'speedboat') {
      const out = swell(k, 0.5 + load * 0.3, PIECE);
      for (const [m, v] of [
        [1, 0.15],
        [1.02, 0.11],
        [2.01, 0.05],
      ])
        tone({ wave: 'sawtooth', from: on(40, 112).from * m, to: on(40, 112).to * m, t, len, vol: v, out, hold: true });
      hiss(crunch, t, len * 4, 0.3, out, ['lowpass', 240 + 260 * to]);
      hiss(noise, t, len * 4, 0.22 * to, out, ['bandpass', 700 + 900 * to]);
    } else if (kind === 'jetski') {
      const out = swell(k, 0.42 + load * 0.3, PIECE);
      for (const [m, v] of [
        [1, 0.1],
        [1.5, 0.05],
        [2.01, 0.04],
      ])
        tone({ wave: 'sawtooth', from: on(72, 262).from * m, to: on(72, 262).to * m, t, len, vol: v, out, hold: true });
      hiss(noise, t, len * 4, 0.12 + 0.26 * to, out, ['bandpass', 1200 + 1500 * to]);
    } else if (kind === 'pedalo') {
      // Slap, slap, slap, and a squeak.
      const out = swell(k, 0.9 * Math.min(1, to * 2.5), PIECE);
      for (let i = 0; i < 2; i++)
        hiss(noise, t + (i * len) / 2 + 0.03, 0.09, 0.3, out, ['bandpass', between(500, 800), 260]);
      tone({ wave: 'triangle', from: between(900, 980), to: 1240, t: t + 0.1, len: 0.11, vol: 0.05, out });
    } else if (kind === 'carpet') {
      // Only the wind, the cloth flapping in it, and something that glitters.
      const out = swell(k, 0.35 + 0.35 * to, PIECE);
      hiss(noise, t, len * 4, 0.08 + 0.3 * to, out, ['bandpass', 420 + 900 * to]);
      hiss(crunch, t + between(0.05, 0.3), 0.07, 0.25 * to, out, ['lowpass', 420]);
      tone({ wave: 'sine', from: between(1500, 2600), t: t + between(0, 0.25), len: 0.2, vol: 0.025, out });
    } else {
      const out = swell(k, 0.55 + load * 0.2, PIECE);
      for (const [m, v] of [
        [1, 0.2],
        [2.01, 0.08],
        [3, 0.03],
      ])
        tone({ wave: 'triangle', from: on(52, 88).from * m, to: on(52, 88).to * m, t, len, vol: v, out, hold: true });
      hiss(crunch, t, len * 4, 0.16, out, ['lowpass', 180]);
    }
  };
/** Rubber on grass and grit. */
export const skid =
  (hard: number): Sound =>
  k => {
    const out = swell(k, 0.4 * hard, PIECE);
    k.hiss(k.crunch, k.t, PIECE * 4, 0.5, out, ['bandpass', 900]);
    k.hiss(k.noise, k.t, PIECE * 4, 0.25, out, ['bandpass', 2300]);
  };
/** Scraping over the bottom. */
export const scrape: Sound = k => {
  const out = swell(k, 0.5, PIECE);
  k.hiss(k.crunch, k.t, PIECE * 4, 0.7, out, ['bandpass', 420]);
};
/** A hull coming down on the water, `hard` from 0 to 1. */
export const slap =
  (hard: number): Sound =>
  ({ t, out, tone, hiss, noise, crunch }) => {
    tone({ wave: 'sine', from: 130, to: 42, t, len: 0.14, vol: 0.5 * hard, out });
    hiss(crunch, t, 0.12, 0.6 * hard, out, ['lowpass', 700, 160]);
    hiss(noise, t + 0.02, 0.35, 0.3 * hard, out, ['bandpass', 1700, 600]);
  };
/** Four wheels coming down, and the springs taking it. */
export const land =
  (hard: number): Sound =>
  ({ t, out, tone, hiss, crunch }) => {
    tone({ wave: 'sine', from: 95, to: 38, t, len: 0.16, vol: 0.6 * hard, out });
    hiss(crunch, t, 0.09, 0.5 * hard, out, ['lowpass', 900, 200]);
    for (let i = 0; i < 3; i++)
      tone({ wave: 'triangle', from: 330 + i * 60, to: 250, t: t + 0.07 + i * 0.07, len: 0.05, vol: 0.05 * hard, out });
  };
export const bump =
  (hard: number): Sound =>
  ({ t, out, tone, hiss, crunch, noise }) => {
    tone({ wave: 'triangle', from: 150, to: 60, t, len: 0.13, vol: 0.55 * hard, out });
    hiss(crunch, t, 0.1, 0.7 * hard, out, ['lowpass', 1400, 300]);
    hiss(noise, t + 0.02, 0.16, 0.18 * hard, out, ['bandpass', 3200, 1800]);
    tone({ wave: 'p25', from: 620, to: 540, t: t + 0.01, len: 0.12, vol: 0.03 * hard, out });
  };
export const getIn: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  hiss(noise, t, 0.09, 0.2, out, ['bandpass', 700, 300]);
  tone({ wave: 'triangle', from: 180, to: 90, t: t + 0.05, len: 0.09, vol: 0.3, out });
  hiss(crunch, t + 0.12, 0.05, 0.4, out, ['lowpass', 1200]);
};

/** Each toots its own way. */
export const horn =
  (kind: Craft): Sound =>
  k => {
    const { t, out, tone, hiss, noise } = k;
    // A chord held for `len`, from `at`.
    const toot = (
      hz: readonly number[],
      at: number,
      len: number,
      vol: number,
      wave: 'sawtooth' | 'p25' | 'triangle' = 'p25',
    ) => hz.forEach(f => tone({ wave, from: f, t: t + at, len, vol, out, hold: true }));
    // Ah-OO-gah.
    if (kind === 'cart') {
      tone({ wave: 'p25', from: 260, to: 330, t, len: 0.16, vol: 0.18, out, hold: true });
      tone({ wave: 'p25', from: 330, to: 590, t: t + 0.16, len: 0.22, vol: 0.22, out, hold: true });
      tone({ wave: 'p25', from: 560, to: 210, t: t + 0.38, len: 0.24, vol: 0.2, out });
      tone({ wave: 'triangle', from: 165, to: 105, t: t + 0.38, len: 0.24, vol: 0.2, out });
    }
    // La cucaracha, as far as it gets.
    else if (kind === 'buggy')
      [
        [392, 0],
        [392, 0.1],
        [392, 0.2],
        [523, 0.3],
        [659, 0.52],
      ].forEach(([f, at], i) => toot([f, f * 1.005], at, i > 2 ? 0.18 : 0.075, 0.13));
    else if (kind === 'speedboat') toot([196, 247, 294], 0, 0.55, 0.12, 'sawtooth');
    else if (kind === 'jetski') {
      toot([880], 0, 0.07, 0.16);
      toot([880], 0.11, 0.1, 0.16);
    }
    // A swan of sorts.
    else if (kind === 'pedalo') {
      for (const at of [0, 0.2]) {
        tone({ wave: 'sawtooth', from: 430, to: 300, t: t + at, len: 0.14, vol: 0.2, out });
        tone({ wave: 'p25', from: 650, to: 450, t: t + at, len: 0.12, vol: 0.1, out });
        hiss(noise, t + at, 0.08, 0.12, out, ['bandpass', 1500, 900]);
      }
    }
    // A run up a harp, in a scale from far away.
    else if (kind === 'carpet')
      [392, 415, 494, 523, 587, 784].forEach((f, i) => {
        tone({ wave: 'triangle', from: f, t: t + i * 0.055, len: 0.4, vol: 0.16, out });
        tone({ wave: 'sine', from: f * 2, t: t + i * 0.055, len: 0.25, vol: 0.05, out });
      });
    // One ping, and what comes back of it.
    else {
      for (const [at, v] of [
        [0, 0.32],
        [0.34, 0.1],
        [0.66, 0.04],
      ]) {
        tone({ wave: 'sine', from: 1318, to: 1290, t: t + at, len: 0.5, vol: v, out });
        tone({ wave: 'sine', from: 2637, t: t + at, len: 0.16, vol: v * 0.2, out });
      }
    }
  };
