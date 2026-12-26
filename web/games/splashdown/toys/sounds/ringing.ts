// Toys that ring: bells, a gong, chimes, a piano and hollow tubs.
import type { Sound } from '../../../../engine/sounds.ts';
import { between, type Kit, late, note, shaped } from './shape.ts';

/**
 * Cast bronze: a hum an octave down, the note, its minor third, fifth and octave, and hard partials that die at once.
 * `f` in hertz, `long` in seconds.
 */
function cast({ t, out, tone, hiss, noise }: Kit, f: number, vol: number, long: number) {
  for (const [of, v, l, beat] of [
    [0.5, 0.2, 1, 1.003],
    [1, 0.3, 0.8, 1.0015],
    [1.189, 0.14, 0.55, 0],
    [1.5, 0.08, 0.4, 0],
    [2.003, 0.19, 0.48, 1.0012],
    [2.68, 0.06, 0.2, 0],
    [3.02, 0.07, 0.17, 0],
    [4.16, 0.05, 0.1, 0],
  ]) {
    tone({ wave: 'sine', from: f * of, t, len: long * l, vol: vol * v, out });
    if (beat) tone({ wave: 'sine', from: f * of * beat, t, len: long * l * 0.9, vol: vol * v * 0.6, out });
  }
  hiss(noise, t, 0.05, vol * 0.2, out, ['bandpass', 3400, 1800]);
}

export const bell =
  (i: number): Sound =>
  k => {
    cast(k, note(i), 1, 3.6);
    cast(late(k, 0.62), note(i), 0.55, 3);
  };

/** A big one swells after it is struck, as the shimmer builds. */
export const gong: Sound = k => {
  const f = note(-5) * 0.75;
  const { t, out, tone, hiss, noise, crunch } = k;
  for (const [of, v, l] of [
    [1, 0.5, 6],
    [1.007, 0.35, 6],
    [1.48, 0.28, 4.5],
    [2.02, 0.25, 4],
    [2.51, 0.16, 3.4],
    [2.9, 0.12, 2.6],
  ])
    tone({ wave: 'sine', from: f * of * 1.02, to: f * of, t, len: l, vol: v, out });
  hiss(crunch, t, 0.3, 0.6, out, ['lowpass', 500, 120]);
  const wash = shaped(
    k,
    [
      [0.05, 0.05],
      [0.55, 0.3],
      [1.4, 0.18],
      [4, 0],
    ],
    ['bandpass', 1500, 0.5, 700],
  );
  hiss(noise, t, 4.6, 0.5, wash.out);
  for (let i = 0; i < 9; i++)
    tone({
      wave: 'sine',
      from: f * (3.3 + i * 0.77 + between(0, 0.2)),
      t: t + 0.05,
      len: 2.6 - i * 0.16,
      vol: 0.035,
      out: wash.out,
    });
};

/** A long brass tube on a string. */
export const chime =
  (i: number): Sound =>
  ({ t, out, tone, hiss, noise }) => {
    const f = note(i) * 2;
    for (const [of, v, l] of [
      [1, 0.3, 2.8],
      [1.003, 0.16, 2.6],
      [2.76, 0.12, 1.2],
      [5.4, 0.05, 0.4],
    ])
      tone({ wave: 'sine', from: f * of, t, len: l, vol: v, out });
    hiss(noise, t, 0.02, 0.1, out, ['bandpass', 5200, 2400]);
  };

/** An upright that has stood out in the rain: two strings a little apart. */
export const key =
  (i: number): Sound =>
  ({ t, out, tone, hiss, noise }) => {
    const f = note(i);
    for (const off of [1, 1.008]) tone({ wave: 'triangle', from: f * off, t, len: 1.3, vol: 0.3, out });
    tone({ wave: 'p25', from: f * 2.003, t, len: 0.4, vol: 0.08, out });
    tone({ wave: 'sine', from: f / 2, t, len: 0.9, vol: 0.12, out });
    hiss(noise, t, 0.02, 0.2, out, ['bandpass', 2400, 1200]);
  };

/** Something hollow with a skin on it. */
export const tub =
  (i: number): Sound =>
  ({ t, out, tone, hiss, crunch }) => {
    const f = note(i) / 2;
    tone({ wave: 'sine', from: f * 1.7, to: f, t, len: 0.42, vol: 0.6, out });
    tone({ wave: 'triangle', from: f * 2.9, to: f * 2.2, t, len: 0.09, vol: 0.2, out });
    hiss(crunch, t, 0.05, 0.24, out, ['lowpass', 1500, 400]);
  };
