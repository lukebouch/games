// What eating wild things sounds like, and what they sound like once they are at work. All made here, but for the
// goose.
import { splash as slosh, type Sound } from '../../../engine/sounds.ts';
import { note } from '../toys/sounds.ts';
import { between, call, honk, mouth } from '../wildlife/sounds.ts';

/** Two bites and a swallow. How crisp it is goes by what it is: 0 is a mushroom and 1 a hard green pod. */
export const crunch =
  (crisp: number): Sound =>
  k => {
    for (const at of [0, 0.13]) {
      k.hiss(k.crunch, k.t + at, 0.07, 0.75, k.out, ['bandpass', 700 + 2300 * crisp, 500 + 900 * crisp]);
      k.hiss(k.noise, k.t + at + 0.012, 0.03, 0.4 * crisp, k.out, ['highpass', 3000, 2600]);
      k.tone({ wave: 'sine', from: 210, to: 90, t: k.t + at, len: 0.05, vol: 0.3, out: k.out });
    }
    k.tone({ wave: 'sine', from: 190, to: 330, t: k.t + 0.33, len: 0.07, vol: 0.32, out: k.out });
    k.tone({ wave: 'sine', from: 300, to: 120, t: k.t + 0.4, len: 0.08, vol: 0.28, out: k.out });
  };
/** Steam out of both ears, like a kettle that has had enough. */
export const kettle: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.05, 0.6],
      [0.5, 1],
      [0.75, 0],
    ],
    'bandpass',
    1800,
    0.8,
    3200,
  );
  m.hiss(m.noise, m.t, 0.9, 0.6, m.out, ['bandpass', 3200, 4200]);
  m.tone({ wave: 'triangle', from: 900, to: 1750, t: m.t, len: 0.6, vol: 0.2, hold: true, vibrato: true, out: m.out });
};
/** Something hot goes into water. */
export const quench: Sound = k => {
  k.hiss(k.noise, k.t, 0.9, 0.6, k.out, ['highpass', 3400, 1500]);
  k.hiss(k.crunch, k.t, 0.3, 0.3, k.out, ['bandpass', 900, 300]);
};
/** One footfall on fire. */
export const sizzle: Sound = k => {
  k.hiss(k.noise, k.t, 0.16, 0.24, k.out, ['highpass', 4200, 2600]);
  k.hiss(k.crunch, k.t, 0.06, 0.2, k.out, ['bandpass', 1500, 700]);
};
/** Up the scale and away: a light goes on, or their weight goes off. */
export const lift: Sound = k => {
  for (let i = 0; i < 5; i++)
    k.tone({ wave: 'sine', from: note(4 + i), t: k.t + i * 0.075, len: 0.5 - i * 0.05, vol: 0.13, out: k.out });
};
/** And down again. */
export const settle: Sound = k => {
  for (let i = 0; i < 4; i++)
    k.tone({ wave: 'sine', from: note(7 - i * 2), t: k.t + i * 0.09, len: 0.3, vol: 0.11, out: k.out });
};
/** A soft hum of light. */
export const glimmer: Sound = k => {
  for (const [i, at] of [
    [5, 0],
    [8, 0.1],
    [10, 0.22],
  ])
    k.tone({ wave: 'triangle', from: note(i), t: k.t + at, len: 1.1, vol: 0.09, vibrato: true, out: k.out });
};
/** What garlic would sound like. */
export const pong: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.03, 1],
      [0.35, 0.8],
      [0.55, 0],
    ],
    'lowpass',
    900,
    2,
    300,
  );
  m.tone({ wave: 'sawtooth', from: 104, to: 62, t: m.t, len: 0.55, vol: 0.3, hold: true, vibrato: true, out: m.out });
};
/** Bees, one piece of them: they go on for as long as it does. */
export const bees: Sound = k => {
  for (const [f, vol] of [
    [218, 0.055],
    [231, 0.045],
    [262, 0.03],
  ]) {
    const m = mouth(
      k,
      0,
      [
        [0.5, 1],
        [1, 0],
      ],
      'bandpass',
      700,
      0.9,
    );
    m.tone({
      wave: 'sawtooth',
      from: f * between(0.97, 1.03),
      to: f * between(0.97, 1.03),
      t: m.t,
      len: 1,
      vol,
      hold: true,
      vibrato: true,
      out: m.out,
    });
  }
};
/** A boot coming up out of honey. */
export const squelch: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.05, 0.4],
      [0.14, 1],
      [0.17, 0],
    ],
    'bandpass',
    500,
    2.4,
    1500,
  );
  m.hiss(m.crunch, m.t, 0.3, 0.8, m.out, ['bandpass', 700, 1400]);
  k.tone({ wave: 'sine', from: 420, to: 900, t: k.t + 0.15, len: 0.04, vol: 0.2, out: k.out });
};
/** The longest breath in that anyone ever took. */
export const gulp: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.5, 0.7],
      [0.95, 1],
      [1.02, 0],
    ],
    'bandpass',
    500,
    0.7,
    2100,
  );
  m.hiss(m.noise, m.t, 1.4, 0.6, m.out, ['bandpass', 1200, 1900]);
  k.tone({ wave: 'sine', from: 160, to: 380, t: k.t + 1.02, len: 0.09, vol: 0.4, out: k.out });
};
/** Off the ground on a spring that isn't there. */
export const boing: Sound = k => {
  const f = between(0.92, 1.1);
  k.tone({ wave: 'triangle', from: 150 * f, to: 460 * f, t: k.t, len: 0.16, vol: 0.32, out: k.out });
  k.tone({
    wave: 'triangle',
    from: 430 * f,
    to: 260 * f,
    t: k.t + 0.1,
    len: 0.2,
    vol: 0.16,
    vibrato: true,
    out: k.out,
  });
};
/** Both feet gone from under them. */
export const whoops: Sound = k => {
  k.tone({ wave: 'sine', from: 380, to: 1250, t: k.t, len: 0.22, vol: 0.22, out: k.out });
  k.tone({ wave: 'sine', from: 1200, to: 300, t: k.t + 0.2, len: 0.4, vol: 0.2, out: k.out });
};
/** Water going hard under a boot, and one of these a step. */
export const freeze: Sound = k => {
  for (let i = 0; i < 5; i++) {
    const at = k.t + i * 0.03 + between(0, 0.02);
    k.hiss(k.noise, at, 0.025, 0.3, k.out, ['bandpass', between(3800, 6200), 3000]);
    k.tone({ wave: 'sine', from: between(2100, 3400), t: at, len: 0.09, vol: 0.045, out: k.out });
  }
};
/** It is about to give way. */
export const crack: Sound = k => {
  k.hiss(k.crunch, k.t, 0.1, 0.8, k.out, ['bandpass', 1900, 500]);
  for (const at of [0.06, 0.1, 0.19])
    k.hiss(k.noise, k.t + at, 0.03, 0.4, k.out, ['bandpass', between(2400, 4200), 1200]);
  k.tone({ wave: 'sine', from: 900, to: 160, t: k.t, len: 0.12, vol: 0.2, out: k.out });
};
/** From somewhere under their belt. */
export const ribbit: Sound = k => {
  const f = between(150, 185);
  for (let i = 0; i < 4; i++) call(k, i * 0.045, 0.038, f, f * 1.05, 0.34, 0.5, ['bandpass', 780, 2]);
  for (let i = 0; i < 5; i++) call(k, 0.24 + i * 0.038, 0.034, f * 1.5, f * 1.7, 0.34, 0.4, ['bandpass', 1150, 2.2]);
};
/** Fingernails on cloth. */
export const scratch: Sound = k => {
  for (let i = 0; i < 4; i++)
    k.hiss(k.noise, k.t + i * 0.085, 0.055, 0.32, k.out, ['bandpass', i % 2 ? 2100 : 2900, i % 2 ? 2900 : 2100]);
};
export const hiccup: Sound = k => {
  const f = between(330, 430);
  call(k, 0, 0.07, f, f * 2.1, 0.4, 0.05, ['bandpass', 1300, 1.2], 'triangle');
  k.hiss(k.noise, k.t + 0.07, 0.02, 0.3, k.out, ['bandpass', 1500, 900]);
};
/** Air going into something. */
export const swelling: Sound = k => {
  k.tone({ wave: 'triangle', from: 180, to: 520, t: k.t, len: 0.6, vol: 0.22, hold: true, vibrato: true, out: k.out });
  k.hiss(k.noise, k.t, 0.6, 0.18, k.out, ['bandpass', 600, 1700]);
};
/** And out again. */
export const raspberry: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.03, 1],
      [0.5, 0.6],
      [0.7, 0],
    ],
    'bandpass',
    700,
    1,
    320,
  );
  m.tone({ wave: 'sawtooth', from: 130, to: 58, t: m.t, len: 0.7, vol: 0.4, hold: true, vibrato: true, out: m.out });
};
/** A puffball: a thump, and then the longest sigh. */
export const poof: Sound = k => {
  k.tone({ wave: 'sine', from: 150, to: 45, t: k.t, len: 0.16, vol: 0.7, out: k.out });
  const m = mouth(
    k,
    0,
    [
      [0.04, 1],
      [0.3, 0.6],
      [1.5, 0],
    ],
    'lowpass',
    1500,
    0.5,
    380,
  );
  m.hiss(m.noise, m.t, 2.4, 0.9, m.out, ['bandpass', 900, 350]);
};
export const sneeze: Sound = k => {
  const f = between(260, 400);
  call(k, 0, 0.22, f, f * 1.5, 0.13, 0.6, ['bandpass', 1100, 1]);
  const m = mouth(
    k,
    0.27,
    [
      [0.015, 1],
      [0.12, 0.5],
      [0.3, 0],
    ],
    'bandpass',
    2300,
    0.6,
    900,
  );
  m.hiss(m.noise, m.t, 0.5, 1, m.out, ['bandpass', 2600, 900]);
  call(k, 0.28, 0.13, f * 1.3, f * 0.7, 0.3, 0.5, ['bandpass', 900, 1]);
};
/** A colour, by number. */
export const dab =
  (i: number): Sound =>
  k => {
    k.tone({ wave: 'sine', from: note(3 + (i % 7)), t: k.t, len: 0.22, vol: 0.07, out: k.out });
  };
export { honk, slosh };
export type Heard = Sound;
