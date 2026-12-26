// What the animals say. The engine has a quack, a bleat, a marmot's whistle, an eagle's cry and wings already
// (engine/sounds.ts).
import * as S from '../screen/sounds.ts';
import type { Sound } from '../../../engine/sounds.ts';

export type Kit = Parameters<Sound>[0];
export const between = (low: number, high: number) => low + Math.random() * (high - low);
/** Its loudness drawn point by point, through a filter that may slide. */
export function mouth(
  k: Kit,
  late: number,
  gains: readonly (readonly [at: number, gain: number])[],
  filter: BiquadFilterType,
  from: number,
  q: number,
  to = from,
): Kit {
  const c = k.out.context;
  const t = k.t + late;
  const g = c.createGain();
  const f = c.createBiquadFilter();
  const end = t + gains[gains.length - 1][0];
  g.gain.setValueAtTime(0, t);
  for (const [at, gain] of gains) g.gain.linearRampToValueAtTime(gain, t + at);
  f.type = filter;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.linearRampToValueAtTime(to, end);
  g.connect(f).connect(k.out);
  return { ...k, t, out: g };
}
/** One voice, with a breath of roughness in it. */
export function call(
  k: Kit,
  late: number,
  long: number,
  from: number,
  to: number,
  vol: number,
  rough: number,
  filter: [BiquadFilterType, number, number, number?],
  wave = 'sawtooth',
) {
  const m = mouth(
    k,
    late,
    [
      [long * 0.12, 1],
      [long * 0.7, 0.85],
      [long, 0],
    ],
    filter[0],
    filter[1],
    filter[2],
    filter[3],
  );
  m.tone({ wave: wave as 'sawtooth', from, to, t: m.t, len: long, vol, hold: true, out: m.out });
  m.tone({
    wave: wave as 'sawtooth',
    from: from * 1.012,
    to: to * 0.99,
    t: m.t,
    len: long,
    vol: vol * 0.6,
    hold: true,
    out: m.out,
  });
  if (rough) m.hiss(m.crunch, m.t, long * 2, vol * rough, m.out, ['bandpass', filter[1], filter[1] * 0.7]);
}

/** A cow, closed mouth first and then open. */
export const moo: Sound = k => {
  const f = between(112, 134);
  const long = between(1.1, 1.5);
  call(k, 0, long, f, f * 0.86, 0.5, 0.1, ['bandpass', 330, 1.2, 760]);
};
/** Air through a big nose, and a rumble under it: a bison or a moose that has had enough. */
export const snort: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.03, 1],
      [0.16, 0.7],
      [0.34, 0],
    ],
    'bandpass',
    900,
    0.8,
    380,
  );
  m.hiss(m.noise, m.t, 0.7, 0.9, m.out, ['bandpass', 1000, 420]);
  call(k, 0.1, 0.8, between(52, 60), 40, 0.55, 0.9, ['lowpass', 380, 0.8]);
};
/** Reared up, with everything it has. */
export const roar: Sound = k => {
  const f = between(78, 92);
  call(k, 0, 1.15, f, f * 0.62, 0.6, 1.4, ['bandpass', 520, 0.8, 260]);
  call(k, 0.04, 1, f * 1.5, f * 0.9, 0.22, 0.6, ['bandpass', 980, 1, 420]);
};
/** A bull elk: a whistle that climbs and hangs there, and grunts after it. */
export const bugle: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.25, 0.5],
      [0.7, 1],
      [1.5, 0.8],
      [1.8, 0],
    ],
    'bandpass',
    900,
    1.4,
    1700,
  );
  const f = between(0.94, 1.06);
  m.tone({ wave: 'triangle', from: 420 * f, to: 1180 * f, t: m.t, len: 0.7, vol: 0.3, hold: true, out: m.out });
  m.tone({
    wave: 'triangle',
    from: 1180 * f,
    to: 1090 * f,
    t: m.t + 0.7,
    len: 1.1,
    vol: 0.3,
    hold: true,
    vibrato: true,
    out: m.out,
  });
  for (let i = 0; i < 3; i++) call(k, 2 + i * 0.28, 0.16, 150, 110, 0.3, 0.6, ['bandpass', 500, 1]);
};
/** A deer blowing through its nose, once. */
export const blow: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.02, 1],
      [0.12, 0.5],
      [0.24, 0],
    ],
    'bandpass',
    2100,
    0.9,
    1100,
  );
  m.hiss(m.noise, m.t, 0.4, 0.7, m.out, ['bandpass', 2300, 1200]);
};
/** Hooves going by at a gallop, one stride of them. */
export const hooves: Sound = k => {
  for (const [i, at] of [0, 0.07, 0.17, 0.24].entries()) {
    k.tone({ wave: 'sine', from: between(92, 108), to: 42, t: k.t + at, len: 0.1, vol: 0.5 - i * 0.05, out: k.out });
    k.hiss(k.crunch, k.t + at, 0.06, 0.3, k.out, ['lowpass', 520, 160]);
  }
};
/** Somebody has been met by a bison. */
export const thump: Sound = k => {
  k.tone({ wave: 'sine', from: 170, to: 38, t: k.t, len: 0.28, vol: 0.8, out: k.out });
  k.hiss(k.crunch, k.t, 0.16, 0.6, k.out, ['lowpass', 1300, 220]);
  k.tone({ wave: 'triangle', from: 320, to: 760, t: k.t + 0.06, len: 0.3, vol: 0.12, out: k.out });
};
export const honk: Sound = k => {
  const f = between(290, 345);
  for (const [at, up] of [
    [0, 1],
    [0.2, 1.22],
  ])
    call(k, at, 0.17, f * up, f * up * 0.9, 0.42, 0.25, ['bandpass', 1050, 1.6]);
};
export const caw: Sound = k => {
  const n = 1 + Math.floor(Math.random() * 3);
  const f = between(440, 520);
  for (let i = 0; i < n; i++) call(k, i * 0.32, 0.22, f, f * 0.78, 0.3, 0.9, ['bandpass', 1500, 1.4, 1100]);
};
export const squawk: Sound = k => {
  const f = between(620, 860);
  for (let i = 0; i < 2; i++)
    call(k, i * 0.24, 0.2, f * (i ? 1.2 : 1), f * 0.7, 0.3, 1.1, ['bandpass', 2300, 1.5, 1500]);
};
/** Deep in the pouch. */
export const croak: Sound = k => {
  const f = between(120, 150);
  for (let i = 0; i < 3; i++) call(k, i * 0.13, 0.1, f, f * 0.8, 0.4, 0.7, ['bandpass', 620, 1.8]);
};
export const bark: Sound = k => {
  const n = 2 + Math.floor(Math.random() * 3);
  const f = between(230, 300);
  for (let i = 0; i < n; i++)
    call(k, i * 0.27 + between(0, 0.04), 0.17, f, f * 0.72, 0.42, 0.6, ['bandpass', 820, 1.2, 560]);
};
export const cluck: Sound = k => {
  const n = 3 + Math.floor(Math.random() * 3);
  const f = between(520, 640);
  for (let i = 0; i < n; i++)
    call(
      k,
      i * 0.17 + between(0, 0.05),
      i === n - 1 ? 0.24 : 0.07,
      f * (i === n - 1 ? 1.4 : 1),
      f * (i === n - 1 ? 0.9 : 0.8),
      0.26,
      0.3,
      ['bandpass', 1500, 1.6],
    );
};
export const crow: Sound = k => {
  const f = between(500, 560);
  for (const [at, len, up, to] of [
    [0, 0.13, 1, 1.1],
    [0.17, 0.12, 1.25, 1.3],
    [0.33, 0.24, 1.5, 1.45],
    [0.6, 0.5, 1.7, 1],
  ])
    call(k, at, len, f * up, f * to, 0.3, 0.35, ['bandpass', 1700, 1.4]);
};
/** A fox or a raccoon that has been hit with paint, or had a fright. */
export const yelp: Sound = k => {
  const f = between(680, 860);
  call(k, 0, 0.14, f, f * 1.5, 0.26, 0.2, ['bandpass', 1700, 1.2]);
  call(k, 0.15, 0.13, f * 1.3, f * 0.8, 0.2, 0.2, ['bandpass', 1500, 1.2]);
};
/** Raccoons laugh, or it sounds like it. */
export const chitter: Sound = k => {
  const f = between(560, 700);
  for (let i = 0; i < 7; i++)
    call(k, i * 0.075, 0.055, f * (1 + (i % 3) * 0.16), f, 0.22, 0.4, ['bandpass', 1900, 1.6]);
};
export const squeal: Sound = k => {
  const f = between(1150, 1500);
  call(k, 0, 0.16, f, f * 0.6, 0.16, 0, ['bandpass', 2200, 1.2], 'triangle');
};
/** Beep, beep. */
export const beep: Sound = k => {
  for (const at of [0, 0.15]) call(k, at, 0.1, 610, 640, 0.24, 0.05, ['bandpass', 1300, 1.4], 'triangle');
};
/** A tail brought down flat on the water. */
export const slap: Sound = k => {
  k.hiss(k.noise, k.t, 0.09, 0.7, k.out, ['bandpass', 1700, 700]);
  k.tone({ wave: 'sine', from: 240, to: 80, t: k.t, len: 0.1, vol: 0.4, out: k.out });
};
/** Claws. */
export const click: Sound = k => {
  for (let i = 0; i < 4; i++)
    k.hiss(k.noise, k.t + i * 0.08 + between(0, 0.03), 0.018, 0.35, k.out, ['bandpass', between(2600, 3600), 2000]);
};
/** A whole flock up at once: it is meant to be heard from a long way off. */
export const burst: Sound = k => {
  const m = mouth(
    k,
    0,
    [
      [0.05, 1],
      [0.7, 0.75],
      [1.9, 0],
    ],
    'bandpass',
    700,
    0.5,
    1500,
  );
  for (let i = 0; i < 26; i++) {
    const at = i * 0.055 + between(0, 0.05);
    m.hiss(m.crunch, m.t + at, 0.08, 0.55 * (1 - i / 34), m.out, ['bandpass', between(520, 1100), 300]);
    m.hiss(m.noise, m.t + at, 0.06, 0.26 * (1 - i / 34), m.out, ['bandpass', between(1900, 3200), 900]);
  }
};
/** Bats pouring out. */
export const pour: Sound = k => {
  S.flutter(k);
  for (let i = 0; i < 16; i++) {
    const f = between(3100, 4700);
    const at = k.t + between(0, 1.8);
    k.tone({ wave: 'sine', from: f, to: f * 1.2, t: at, len: 0.035, vol: 0.05, out: k.out });
    k.hiss(k.crunch, at, 0.05, 0.12, k.out, ['bandpass', 900, 400]);
  }
};
export const { quack, marmot: whistle, eagle: scream, flutter } = S;
