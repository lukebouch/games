// What the animals people ride sound like: their feet, by what those come down on, what each has to say, and the water
// going by.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';
import { between, blow, call, moo, mouth, snort, type Kit } from '../wildlife/sounds.ts';
import type { Name } from './kinds.ts';

/** What a foot comes down on. */
export type Under = 'turf' | 'earth' | 'sand' | 'rock' | 'snow' | 'boards' | 'water';
/** How heavy each comes down, how high that sounds, and how hard its feet are. */
const FEET: Record<Name, readonly [heavy: number, high: number, hard: number]> = {
  horse: [0.62, 1, 1],
  bison: [1.35, 0.8, 0.7],
  ostrich: [0.4, 1.25, 0.25],
  tortoise: [0.8, 0.55, 0.1],
  moose: [0.8, 0.8, 0.9],
  dolphin: [0, 1, 0],
};
/** One foot coming down, `late` seconds from now. */
function foot(k: Kit, kind: Name, on: Under, loud: number, late: number) {
  const [heavy, high, hard] = FEET[kind];
  const t = k.t + late;
  const v = loud * between(0.85, 1.1);
  const f = high * between(0.93, 1.07);
  const { out, tone, hiss, noise, crunch } = k;
  // The weight of it, whatever it lands on.
  tone({
    wave: 'sine',
    from: 96 * f,
    to: 40 * f,
    t,
    len: 0.09 + 0.05 * heavy,
    vol: (on === 'snow' || on === 'sand' ? 0.24 : 0.42) * heavy * v,
    out,
  });
  if (on === 'rock') {
    tone({ wave: 'triangle', from: 1050 * f, to: 720 * f, t, len: 0.035, vol: 0.34 * hard * v, out });
    tone({ wave: 'sine', from: 1720 * f, to: 1500 * f, t, len: 0.02, vol: 0.12 * hard * v, out });
    hiss(noise, t, 0.03, 0.2 * v, out, ['bandpass', 2600 * f, 1500]);
  } else if (on === 'boards') {
    tone({ wave: 'triangle', from: 310 * f, to: 175 * f, t, len: 0.11, vol: 0.55 * v, out });
    tone({ wave: 'sine', from: 560 * f, to: 420 * f, t, len: 0.05, vol: 0.22 * hard * v, out });
    hiss(crunch, t, 0.05, 0.22 * v, out, ['bandpass', 760, 400]);
  } else if (on === 'sand') hiss(noise, t, 0.12, 0.2 * v, out, ['bandpass', 1500 * f, 620]);
  else if (on === 'snow') {
    hiss(crunch, t, 0.13, 0.42 * v, out, ['bandpass', 1900 * f, 900]);
    hiss(noise, t + 0.03, 0.07, 0.1 * v, out, ['bandpass', 3600, 2400]);
  } else if (on === 'water') {
    hiss(noise, t, 0.16, 0.34 * v, out, ['bandpass', 1300 * f, 480]);
    hiss(crunch, t + 0.02, 0.2, 0.26 * v, out, ['lowpass', 700, 200]);
  } else {
    hiss(crunch, t, 0.06, (0.2 + 0.24 * heavy) * v, out, ['lowpass', (on === 'earth' ? 760 : 520) * f, 170]);
    if (on === 'earth') tone({ wave: 'triangle', from: 260 * f, to: 150 * f, t, len: 0.05, vol: 0.24 * hard * v, out });
  }
}
/** One foot, or at a gallop two close together. */
export const hoof =
  (kind: Name, on: Under, loud: number, gap = 0): Sound =>
  k => {
    foot(k, kind, on, loud, 0);
    if (gap) foot(k, kind, on, loud * 0.8, gap);
  };
/** All of it down at once, after a jump. */
export const lands =
  (kind: Name, on: Under, hard: number): Sound =>
  k => {
    for (const [i, late] of [0, 0.035, 0.09, 0.13].entries())
      foot(k, kind, on, (0.8 + 0.7 * hard) * (1 - i * 0.12), late);
    if (hard > 0.5) k.tone({ wave: 'sine', from: 120, to: 34, t: k.t, len: 0.24, vol: 0.4 * hard, out: k.out });
  };
/** Leather, as somebody sits down on it. */
export const creak: Sound = k => {
  for (const [late, f] of [
    [0, 210],
    [0.07, 260],
    [0.15, 190],
  ])
    call(k, late, 0.06, f * between(0.95, 1.05), f * 1.25, 0.12, 0.3, ['bandpass', 1250, 3]);
  k.hiss(k.crunch, k.t, 0.14, 0.14, k.out, ['bandpass', 620, 300]);
};

/** A horse with something to shout about: up, and shaking all the way down. */
const whinny: Sound = k => {
  const f = between(0.94, 1.06);
  const m = mouth(
    k,
    0,
    [
      [0.07, 0.8],
      [0.3, 1],
      [1.1, 0.6],
      [1.35, 0],
    ],
    'bandpass',
    1500,
    0.9,
    850,
  );
  m.tone({ wave: 'sawtooth', from: 620 * f, to: 1180 * f, t: m.t, len: 0.2, vol: 0.3, hold: true, out: m.out });
  // The shake: short notes that fall and each start a little lower.
  for (let i = 0; i < 13; i++) {
    const u = i / 13;
    const hz = (1180 - 640 * u) * f;
    m.tone({
      wave: 'sawtooth',
      from: hz * 1.09,
      to: hz * 0.9,
      t: m.t + 0.19 + i * 0.082,
      len: 0.088,
      vol: 0.32 * (1 - u * 0.5),
      hold: true,
      out: m.out,
    });
  }
  m.hiss(m.noise, m.t + 0.1, 1.6, 0.1, m.out, ['bandpass', 1700, 900]);
};
/** Glad to see somebody, down its nose. */
const nicker: Sound = k => {
  const f = between(150, 172);
  const m = mouth(
    k,
    0,
    [
      [0.05, 1],
      [0.5, 0.8],
      [0.75, 0],
    ],
    'bandpass',
    420,
    1.1,
    640,
  );
  for (let i = 0; i < 9; i++)
    m.tone({
      wave: 'sawtooth',
      from: f * 1.12,
      to: f * 0.86,
      t: m.t + i * 0.075,
      len: 0.07,
      vol: 0.5,
      hold: true,
      out: m.out,
    });
};
/** Lips flapping: a long breath with nothing to be done about it. */
const raspberry: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.04, 1],
      [0.35, 0.7],
      [0.6, 0],
    ],
    'bandpass',
    700,
    0.7,
    380,
  );
  for (let i = 0; i < 14; i++)
    m.hiss(m.noise, m.t + i * 0.038 + between(0, 0.006), 0.028, 0.75 - i * 0.03, m.out, ['bandpass', 900, 480]);
};
/** Deep in a throat as long as that: three slow booms. */
const boom: Sound = k => {
  const f = between(66, 76);
  for (const [late, len, v] of [
    [0, 0.24, 0.6],
    [0.36, 0.24, 0.7],
    [0.76, 0.75, 0.9],
  ])
    call(k, late, len, f * 0.92, f, v, 0.05, ['lowpass', 330, 1.4], 'triangle');
};
/** Air let out through an open beak. */
const hissing: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.05, 1],
      [0.5, 0.8],
      [0.85, 0],
    ],
    'bandpass',
    2700,
    0.7,
    1900,
  );
  m.hiss(m.noise, m.t, 0.9, 0.5, m.out, ['bandpass', 3000, 2000]);
  call(k, 0, 0.7, 190, 140, 0.14, 1, ['bandpass', 900, 1]);
};
/** A sigh older than anyone there, as it draws its head in. */
const sigh: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.12, 1],
      [0.6, 0.6],
      [1.2, 0],
    ],
    'bandpass',
    620,
    0.8,
    260,
  );
  m.hiss(m.noise, m.t, 1.3, 0.7, m.out, ['bandpass', 760, 300]);
  call(k, 0.05, 0.8, 74, 58, 0.24, 0.5, ['lowpass', 260, 1]);
};
const grunt: Sound = k => {
  const f = between(68, 82);
  call(k, 0, 0.5, f * 1.15, f * 0.9, 0.5, 0.4, ['bandpass', 290, 1.4, 210]);
};
/** Clicks, faster and faster, and a whistle that goes up and over. */
const chatter: Sound = k => {
  let at = 0;
  for (let i = 0; i < 16; i++) {
    k.hiss(k.noise, k.t + at, 0.008, 0.4, k.out, ['bandpass', between(3400, 5200), 3000]);
    at += 0.06 - i * 0.0028;
  }
  const f = between(0.92, 1.1);
  k.tone({ wave: 'sine', from: 2100 * f, to: 3500 * f, t: k.t + at, len: 0.17, vol: 0.13, hold: true, out: k.out });
  k.tone({ wave: 'sine', from: 3500 * f, to: 2500 * f, t: k.t + at + 0.17, len: 0.2, vol: 0.12, out: k.out });
};
const squeal: Sound = k => {
  const f = between(0.95, 1.1);
  for (const [late, a, b] of [
    [0, 2600, 3900],
    [0.2, 2900, 2200],
  ])
    k.tone({ wave: 'sine', from: a * f, to: b * f, t: k.t + late, len: 0.17, vol: 0.16, hold: true, out: k.out });
};
/** What each says to itself, to whoever gets on, when it has had a fright, and when it won't. */
export const VOICE: Record<Name, { idle: readonly Sound[]; on: Sound; fright: Sound; no: Sound }> = {
  horse: { idle: [raspberry, nicker, blow], on: nicker, fright: whinny, no: raspberry },
  bison: { idle: [snort, grunt], on: grunt, fright: snort, no: snort },
  ostrich: { idle: [boom], on: hissing, fright: hissing, no: hissing },
  tortoise: { idle: [sigh, grunt], on: sigh, fright: sigh, no: sigh },
  moose: { idle: [moo, blow], on: grunt, fright: moo, no: snort },
  dolphin: { idle: [chatter], on: chatter, fright: squeal, no: squeal },
};

/** Seconds that one piece of the water going by lasts. */
export const PIECE = 0.6;
/** Water parted by whatever swims through it, `fast` from 0 to 1. */
export const rush =
  (fast: number): Sound =>
  k => {
    const out = swell(k, 0.25 + 0.6 * fast, PIECE);
    k.hiss(k.noise, k.t, PIECE * 4, 0.34, out, ['bandpass', 520 + 900 * fast]);
    k.hiss(k.crunch, k.t, PIECE * 4, 0.4, out, ['lowpass', 320 + 260 * fast]);
  };
