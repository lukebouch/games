// What the legends say, and the noise they make about it. Their calls are heard from right across the island, which is
// how anybody knows there is something there.
import type { Sound } from '../../../engine/sounds.ts';
import { between, call, mouth } from './sounds.ts';

/** Something under the lake, a long way down. */
const moan: Sound = k => {
  const f = between(62, 70);
  call(k, 0, 1.5, f, f * 1.5, 0.6, 0.12, ['bandpass', 260, 1.1, 520]);
  call(k, 1.35, 1.9, f * 1.5, f * 0.8, 0.62, 0.1, ['bandpass', 520, 1.1, 220]);
  for (let i = 0; i < 9; i++)
    k.tone({
      wave: 'sine',
      from: between(180, 320),
      to: between(420, 620),
      t: k.t + 1 + i * between(0.14, 0.2),
      len: 0.09,
      vol: 0.12,
      out: k.out,
    });
};
/** Whoo-oop, and then wood knocked on wood, three times. */
const whoop: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.2, 0.7],
      [0.8, 1],
      [1.15, 0],
    ],
    'bandpass',
    420,
    1.2,
    1100,
  );
  const f = between(190, 215);
  m.tone({ wave: 'sawtooth', from: f, to: f * 1.15, t: m.t, len: 0.7, vol: 0.5, hold: true, out: m.out });
  m.tone({ wave: 'sawtooth', from: f * 1.15, to: f * 2.7, t: m.t + 0.68, len: 0.45, vol: 0.5, hold: true, out: m.out });
  for (let i = 0; i < 3; i++) {
    const t = k.t + 1.7 + i * 0.36;
    k.tone({ wave: 'triangle', from: 640, to: 300, t, len: 0.07, vol: 0.55, out: k.out });
    k.hiss(k.crunch, t, 0.05, 0.6, k.out, ['bandpass', 1400, 600]);
  }
};
/** Somebody very cold, or very cross. */
const howl: Sound = k => {
  const f = between(150, 170);
  const m = mouth(
    k,
    0,
    [
      [0.3, 0.8],
      [1.2, 1],
      [2.1, 0],
    ],
    'bandpass',
    480,
    1.1,
    900,
  );
  for (const [from, to, at, len] of [
    [f, f * 2.1, 0, 0.8],
    [f * 2.1, f * 1.9, 0.78, 0.6],
    [f * 1.9, f * 0.9, 1.36, 0.8],
  ]) {
    for (const d of [1, 1.013])
      m.tone({
        wave: 'sawtooth',
        from: from * d,
        to: to * d,
        t: m.t + at,
        len,
        vol: 0.36,
        hold: true,
        vibrato: at > 0.5,
        out: m.out,
      });
  }
  m.hiss(m.noise, m.t, 2, 0.35, m.out, ['bandpass', 700, 1500]);
};
/** Claws, and a hut that needs oiling. */
const clatter: Sound = k => {
  for (const at of [0, 0.13, 0.42, 0.55, 0.68]) {
    k.tone({ wave: 'square', from: between(820, 980), to: 340, t: k.t + at, len: 0.05, vol: 0.22, out: k.out });
    k.hiss(k.crunch, k.t + at, 0.05, 0.8, k.out, ['bandpass', 1900, 700]);
  }
  call(k, 0.85, 0.7, 210, 330, 0.2, 0.7, ['bandpass', 1300, 3, 1900]);
};
/** Thunder, and a cry in it. */
const thunder: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.04, 1],
      [0.35, 0.55],
      [0.6, 0.8],
      [2.6, 0],
    ],
    'lowpass',
    900,
    0.4,
    130,
  );
  m.hiss(m.crunch, m.t, 2.6, 1, m.out, ['lowpass', 700, 100]);
  m.hiss(m.noise, m.t, 0.4, 0.8, m.out, ['lowpass', 2600, 300]);
  m.tone({ wave: 'sine', from: 58, to: 30, t: m.t, len: 2.2, vol: 0.7, hold: true, out: m.out });
  call(k, 0.5, 0.95, 1180, 760, 0.16, 0.5, ['bandpass', 1900, 1.2, 1300]);
};
/** It is laughing at you. */
const giggle: Sound = k => {
  const f = between(900, 1050);
  for (let i = 0; i < 6; i++)
    call(
      k,
      i * 0.095,
      0.075,
      f * (1 + (i % 2) * 0.28 - i * 0.03),
      f * (1.2 - i * 0.03),
      0.2,
      0.05,
      ['bandpass', 2300, 1.4],
      'triangle',
    );
};
/** What each says, in the order of LEGENDS. */
export const CALLS: readonly Sound[] = [moan, whoop, howl, clatter, thunder, giggle];
/** What each says when it has been hit. */
export const oof: Sound = k => {
  const f = between(120, 150);
  call(k, 0, 0.22, f * 1.3, f * 0.8, 0.4, 0.4, ['bandpass', 600, 1.1]);
};
/** Something very heavy comes down. */
export const slam: Sound = k => {
  k.tone({ wave: 'sine', from: 120, to: 26, t: k.t, len: 0.6, vol: 1, out: k.out });
  k.hiss(k.crunch, k.t, 0.5, 1, k.out, ['lowpass', 1500, 90]);
  k.hiss(k.noise, k.t + 0.03, 0.8, 0.4, k.out, ['bandpass', 500, 160]);
};
/** A step from the same. */
export const tread: Sound = k => {
  k.tone({ wave: 'sine', from: 84, to: 32, t: k.t, len: 0.2, vol: 0.7, out: k.out });
  k.hiss(k.crunch, k.t, 0.12, 0.4, k.out, ['lowpass', 700, 140]);
};
/** A lungful of lake. */
export const gulp: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.9, 1],
      [1.2, 0],
    ],
    'bandpass',
    260,
    0.9,
    900,
  );
  m.hiss(m.noise, m.t, 1.3, 0.8, m.out, ['bandpass', 320, 1000]);
  k.tone({ wave: 'sine', from: 90, to: 210, t: k.t, len: 1.1, vol: 0.4, hold: true, out: k.out });
};
export const jet: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.05, 1],
      [1, 0.85],
      [1.5, 0],
    ],
    'bandpass',
    1300,
    0.5,
    700,
  );
  m.hiss(m.noise, m.t, 1.5, 1.1, m.out, ['bandpass', 1500, 800]);
  m.hiss(m.crunch, m.t, 1.3, 0.7, m.out, ['lowpass', 700, 300]);
};
export const heave: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.08, 1],
      [0.4, 0],
    ],
    'bandpass',
    500,
    0.8,
    1300,
  );
  m.hiss(m.noise, m.t, 0.4, 0.8, m.out, ['bandpass', 600, 1400]);
  call(k, 0, 0.3, 110, 150, 0.4, 0.5, ['bandpass', 520, 1]);
};
/** Lightning, and near. */
export const crack: Sound = k => {
  k.hiss(k.noise, k.t, 0.09, 1.2, k.out, ['highpass', 2600, 900]);
  k.hiss(k.crunch, k.t + 0.03, 1.1, 1, k.out, ['lowpass', 1800, 110]);
  k.tone({ wave: 'sawtooth', from: 900, to: 60, t: k.t, len: 0.12, vol: 0.3, out: k.out });
};
/** It has had enough: all the wind goes out of it. */
export const sulk: Sound = k => {
  for (const [i, f] of [196, 185, 174, 147].entries()) {
    const m = mouth(
      k,
      i * 0.36,
      [
        [0.05, 1],
        [i === 3 ? 0.9 : 0.28, 0.8],
        [i === 3 ? 1.2 : 0.35, 0],
      ],
      'bandpass',
      520,
      1.4,
      380,
    );
    m.tone({
      wave: 'sawtooth',
      from: f,
      to: i === 3 ? f * 0.84 : f,
      t: m.t,
      len: i === 3 ? 1.2 : 0.35,
      vol: 0.4,
      hold: true,
      vibrato: i === 3,
      out: m.out,
    });
  }
};
