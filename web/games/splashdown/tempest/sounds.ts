// The twister and an avalanche as they are heard: from far off a long low note that wasn't there before, and close by
// nothing else.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

/** Seconds that one piece of a noise that goes on lasts. The next starts halfway, and the two fade into each other. */
export const PIECE = 1.8;
const between = (low: number, high: number) => low + Math.random() * (high - low);

// ---- The twister
/** The cloud beginning to turn: air going round something enormous, heard more in the chest than in the ears. */
export const gathers: Sound = k => {
  const out = swell(k, 1, 6);
  for (const [hz, vol] of [
    [41, 0.2],
    [61.5, 0.13],
    [82.5, 0.07],
  ])
    k.tone({ wave: 'sine', from: hz * 1.12, to: hz, t: k.t, len: 6, vol, out, hold: true });
  k.hiss(k.crunch, k.t, 54, 0.5, out, ['lowpass', 150]);
  k.hiss(k.noise, k.t, 54, 0.05, out, ['bandpass', 420]);
};
/** A goods train that never gets here, as everyone who has heard one says. */
export const far: Sound = k => {
  const out = swell(k, 1, PIECE);
  k.hiss(k.crunch, k.t, PIECE * 9, 0.95, out, ['lowpass', between(105, 135)]);
  for (const hz of [33, 41.5, 50])
    k.tone({ wave: 'sine', from: hz * between(0.98, 1.02), t: k.t, len: PIECE, vol: 0.15, out, hold: true });
};
/** `near` is 1 right beside it: a roar, wind screaming over it, and whatever goes round in it knocking together. */
export const roars =
  (near: number): Sound =>
  k => {
    const out = swell(k, 1, PIECE);
    k.hiss(k.crunch, k.t, PIECE * 9, 0.75, out, ['lowpass', 200 + 700 * near]);
    k.hiss(k.noise, k.t, PIECE * 9, 0.4 * near, out, ['bandpass', between(480, 640)]);
    k.hiss(k.noise, k.t, PIECE * 9, 0.16 * near * near, out, ['bandpass', between(1500, 2300)]);
    if (near > 0.45) {
      for (let i = 0; i < 5 * near; i++) {
        const t = k.t + between(0.2, PIECE - 0.3);
        k.hiss(k.crunch, t, 0.07, between(0.12, 0.3) * near, out, ['bandpass', between(300, 1400)]);
        if (i % 2) k.tone({ wave: 'triangle', from: between(140, 420), to: 90, t, len: 0.07, vol: 0.12 * near, out });
      }
    }
  };
/** The wind in your ears, once it has hold of you. */
export const inside: Sound = k => {
  const out = swell(k, 1, PIECE);
  k.hiss(k.noise, k.t, PIECE * 9, 0.42, out, ['bandpass', between(700, 1000)]);
  k.hiss(k.noise, k.t, PIECE * 9, 0.12, out, ['highpass', 2800]);
  k.hiss(k.crunch, k.t, PIECE * 9, 0.6, out, ['lowpass', 320]);
};
/** Something heavy goes by. */
export const whoosh: Sound = ({ t, out, hiss, noise }) => {
  hiss(noise, t, 0.22, 0.02, out, ['bandpass', 300, 900]);
  hiss(noise, t + 0.12, 0.5, 0.3, out, ['bandpass', 1100, 260]);
};

// ---- The avalanche
/**
 * The slab lets go: a crack that runs right across the slope, and then the mountain dropping by an inch. `near` is 1
 * beside it.
 */
export const cracks =
  (near: number): Sound =>
  ({ t, out, hiss, tone, noise, crunch }) => {
    for (let i = 0, at = t; i < 9; i++) {
      hiss(noise, at, 0.05, 0.5 * near, out, ['bandpass', between(1400, 3200), 500]);
      hiss(crunch, at, 0.12, 0.34 * near, out, ['bandpass', between(300, 700)]);
      at += between(0.015, 0.06) + i * 0.012;
    }
    const late = t + 0.16;
    tone({ wave: 'sine', from: 74, to: 21, t: late, len: 2.6, vol: 0.62, out });
    tone({ wave: 'sine', from: 47, to: 25, t: late + 0.05, len: 3.4, vol: 0.4, out });
    hiss(crunch, late, 2.4, 0.8, out, ['lowpass', 210 + 500 * near, 50]);
    // It comes back off the other side of the valley.
    for (const [s, vol] of [
      [1.15, 0.24],
      [2.1, 0.13],
      [3.2, 0.06],
    ]) {
      tone({ wave: 'sine', from: 58, to: 24, t: late + s, len: 1.7, vol, out });
      hiss(crunch, late + s, 1.6, vol * 0.9, out, ['lowpass', 190, 55]);
    }
  };
/** Snow by the thousand tons, on its way down. */
export const runs =
  (near: number): Sound =>
  k => {
    const out = swell(k, 1, PIECE);
    k.hiss(k.crunch, k.t, PIECE * 9, 0.95, out, ['lowpass', 120 + 420 * near]);
    k.hiss(k.noise, k.t, PIECE * 9, 0.2 * near, out, ['bandpass', between(320, 520)]);
    k.hiss(k.noise, k.t, PIECE * 9, 0.1 * near * near, out, ['highpass', 2600]);
    for (const hz of [29, 36, 44])
      k.tone({ wave: 'sine', from: hz * between(0.96, 1.04), t: k.t, len: PIECE, vol: 0.17, out, hold: true });
    for (let i = 0; i < 6 * near; i++)
      k.hiss(k.crunch, k.t + between(0.1, PIECE - 0.2), between(0.08, 0.2), between(0.1, 0.32) * near, out, [
        'lowpass',
        between(180, 520),
      ]);
  };
/** In it: everything there was to hear is gone but the snow going by your ears. */
export const under: Sound = k => {
  const out = swell(k, 1, PIECE);
  k.hiss(k.crunch, k.t, PIECE * 9, 0.9, out, ['lowpass', 260]);
  k.hiss(k.noise, k.t, PIECE * 9, 0.13, out, ['bandpass', between(500, 800)]);
};
/** It stops all at once, and sets with a creak. */
export const sets: Sound = ({ t, out, hiss, tone, crunch, noise }) => {
  tone({ wave: 'sine', from: 60, to: 26, t, len: 0.8, vol: 0.4, out });
  hiss(crunch, t, 0.7, 0.5, out, ['lowpass', 500, 90]);
  for (let i = 0; i < 12; i++)
    hiss(i % 2 ? crunch : noise, t + 0.4 + between(0, 2.6), between(0.03, 0.09), between(0.05, 0.16), out, [
      'bandpass',
      between(500, 1900),
    ]);
};
/** An armful of snow thrown aside. */
export const digs: Sound = ({ t, out, hiss, crunch, noise }) => {
  hiss(crunch, t, 0.16, 0.5, out, ['bandpass', 700, 300]);
  hiss(noise, t + 0.05, 0.22, 0.14, out, ['bandpass', 2300, 900]);
};
