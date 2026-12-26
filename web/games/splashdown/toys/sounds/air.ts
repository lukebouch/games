// Water, air, fire and what carries a long way.
import type { Sound } from '../../../../engine/sounds.ts';
import { thud } from './knocks.ts';
import { between, shaped } from './shape.ts';

/** Water rushing out for that long. */
export const gush =
  (long: number, hard = 1): Sound =>
  k => {
    const s = shaped(k, [
      [0.12, 26 * hard],
      [long * 0.7, 22 * hard],
      [long, 0],
    ]);
    k.hiss(k.noise, k.t, long + 1, 0.008, s.out, ['bandpass', 1500, 1100]);
    k.hiss(k.crunch, k.t, long + 1, 0.007, s.out, ['lowpass', 480, 300]);
    for (let at = 0.2; at < long; at += between(0.09, 0.2)) {
      const f = between(300, 700);
      k.tone({ wave: 'sine', from: f, to: f * 1.6, t: k.t + at, len: 0.06, vol: 0.05 * hard, out: k.out });
    }
  };

/** All of it at once. */
export const deluge: Sound = k => {
  thud(k);
  const s = shaped(k, [
    [0.06, 1],
    [0.7, 0.8],
    [2.6, 0],
  ]);
  k.hiss(k.noise, k.t, 3.2, 0.8, s.out, ['lowpass', 2600, 500]);
  k.hiss(k.crunch, k.t, 2.6, 0.7, s.out, ['lowpass', 500, 140]);
};

export const steam: Sound = k => {
  const s = shaped(k, [
    [0.5, 0.05],
    [1.6, 0.22],
    [3.4, 0.2],
    [4, 0],
  ]);
  for (const up of [1, 1.26, 1.006])
    k.tone({
      wave: 'sine',
      from: 900 * up,
      to: 1480 * up,
      t: k.t,
      len: 4,
      vol: 0.3,
      hold: true,
      vibrato: true,
      out: s.out,
    });
  k.hiss(k.noise, k.t, 5, 0.2, s.out, ['bandpass', 3000, 4200]);
};

export const fizz =
  (long: number): Sound =>
  k => {
    const s = shaped(
      k,
      [
        [0.05, 1],
        [long - 0.1, 1.1],
        [long, 0],
      ],
      ['highpass', 2400],
    );
    for (let at = 0; at < long; at += 0.045) k.hiss(k.noise, k.t + at, 0.05, between(0.08, 0.32), s.out);
  };

/** A rocket away, and its burst high over everyone, `size` from 0 to 1. */
export const whoosh: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.9, 0.3, out, ['bandpass', 700, 3400]);
  tone({ wave: 'sine', from: 420, to: 1900, t: t + 0.05, len: 0.95, vol: 0.09, vibrato: true, hold: true, out });
};

export const bang =
  (size = 0.5): Sound =>
  k => {
    const { t, out, tone, hiss, noise, crunch } = k;
    tone({ wave: 'sine', from: 150 - 60 * size, to: 32, t, len: 0.6, vol: 0.7, out });
    hiss(crunch, t, 0.6 + size * 0.4, 0.6, out, ['lowpass', 1500, 120]);
    hiss(noise, t, 0.05, 0.4, out, ['highpass', 1500]);
    if (size > 0.4) {
      for (let i = 0; i < 16; i++) hiss(noise, t + 0.3 + i * between(0.03, 0.07), 0.04, 0.12, out, ['highpass', 3200]);
    }
  };

export const foghorn: Sound = k => {
  const s = shaped(
    k,
    [
      [0.25, 0.8],
      [2, 0.75],
      [2.5, 0],
    ],
    ['lowpass', 520, 1],
  );
  for (const [of, v] of [
    [1, 0.5],
    [1.498, 0.3],
    [2.002, 0.2],
    [0.5, 0.3],
  ])
    k.tone({
      wave: 'sawtooth',
      from: 73.4 * of * 0.985,
      to: 73.4 * of,
      t: k.t,
      len: 2.5,
      vol: v,
      hold: true,
      out: s.out,
    });
};

export const ping: Sound = ({ t, out, tone }) => {
  for (let i = 0; i < 4; i++) {
    tone({ wave: 'sine', from: 1320, to: 1290, t: t + i * 0.9, len: 0.75, vol: 0.2, out });
    tone({ wave: 'sine', from: 1320, t: t + i * 0.9 + 0.3, len: 0.5, vol: 0.06, out });
  }
};

/** Nothing on. */
export const snow =
  (long = 0.5): Sound =>
  ({ t, out, hiss, noise }) => {
    for (let at = 0; at < long; at += 0.1) hiss(noise, t + at, 0.14, 0.16, out, ['bandpass', 2600, 2200]);
  };
