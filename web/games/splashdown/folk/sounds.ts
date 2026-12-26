// What is heard of the island's people: a voice each, made up out of tones and never a word in it, the Professor's one
// tune, and what they get up to.
import type { Sound } from '../../../engine/sounds.ts';
import type { Voice } from './people.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** Where the mouth is for each vowel, as the two pitches that ring in it. */
const VOWELS: Record<string, readonly [number, number]> = {
  a: [760, 1250],
  e: [520, 1850],
  i: [330, 2250],
  o: [500, 900],
  u: [350, 800],
  y: [330, 2100],
};
/** The most syllables anyone gets out. After that it is only the tune of it. */
const MOST = 17;

/**
 * Something said, by its own vowels, stops and questions, in somebody's voice. `mood` is how much higher and quicker
 * than usual.
 */
export const murmur =
  (v: Voice, words: string, mood = 0): Sound =>
  ({ t, out, tone, hiss, noise }) => {
    const each = 1 / (v.quick * (1 + mood * 0.25));
    const hz = v.hz * (1 + mood * 0.14);
    let at = t;
    let n = 0;
    for (const say of words.toLowerCase().split(/(?<=[.,!?])\s+/)) {
      const beats = say.match(/[aeiouy]+[^aeiouy]*/g) ?? [];
      const asks = say.endsWith('?');
      const cries = say.endsWith('!');
      for (const [i, b] of beats.entries()) {
        if (n++ > MOST) return;
        const u = beats.length > 1 ? i / (beats.length - 1) : 1;
        const last = i === beats.length - 1;
        const [low, high] = VOWELS[b[0]];
        // Up a little to begin with and down to the end, unless it is a question, and in steps that are nearly notes.
        const tune =
          (asks ? u * u * 1.5 - 0.3 : 0.7 - u * 1.2) + (((i * 5) % 4) - 1.5) * 0.35 + (cries && i < 2 ? 0.8 : 0);
        const f = hz * (1 + tune * v.sing);
        const len = each * (last ? 1.5 : 0.82) * between(0.92, 1.08);
        const to = f * (last ? (asks ? 1.16 : 0.84) : 0.97);
        tone({
          wave: v.reed,
          from: f,
          to,
          t: at,
          len,
          vol: v.reed === 'square' ? 0.035 : v.reed === 'sawtooth' ? 0.045 : 0.13,
          out,
        });
        tone({
          wave: 'sine',
          from: Math.round(low / f) * f,
          to: Math.round(low / f) * to,
          t: at,
          len: len * 0.9,
          vol: 0.075,
          out,
        });
        tone({
          wave: 'sine',
          from: Math.round(high / f) * f,
          to: Math.round(high / f) * to,
          t: at,
          len: len * 0.7,
          vol: 0.022,
          out,
        });
        if (v.breath) hiss(noise, at, len, v.breath * 0.16, out, ['bandpass', high, low * 1.5]);
        if (/[sztkcxf]/.test(b)) hiss(noise, at + len * 0.75, 0.035, 0.05, out, ['bandpass', 4200, 3000]);
        at += each * (last ? 1.35 : 1);
      }
      at += each * 0.7;
    }
  };

const late = (k: Parameters<Sound>[0], by: number) => ({ ...k, t: k.t + by });
const oom: Sound = ({ t, out, tone, hiss, crunch }) => {
  tone({ wave: 'sawtooth', from: 58, to: 62, t, len: 0.03, vol: 0.05, out });
  hiss(crunch, t, 0.05, 0.05, out, ['lowpass', 600, 200]);
};
/**
 * In F, as near as he can get. Steps of the scale over it for the tuba and for the squeezed bit that goes over the top,
 * eight quavers to a bar.
 */
const F = 87.31;
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const note = (i: number) => F * 2 ** ((SCALE[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7)) / 12);
const BASS = [
  [0, -3],
  [0, -3],
  [3, 0],
  [4, 0],
] as const;
const OVER = [
  [7, 9, 11, null, 11, 9, 7, null],
  [8, 9, 8, 7, 4, null, null, null],
  [10, 12, 10, 9, 7, null, 9, null],
  [8, 11, 10, 8, 7, null, null, null],
] as const;
/** Seconds each bar of it lasts, which is how long they take to jig from one foot to the other and back twice. */
export const BAR = (4 * Math.PI) / 7.4;
/** One bar. `half` is without the drum, for as long as a stick is missing. */
export const oompah =
  (bar: number, half: boolean): Sound =>
  k => {
    const q = BAR / 8;
    const n = bar % 4;
    for (let i = 0; i < 4; i++) {
      const p = late(k, i * q * 2);
      const root = BASS[n][i >> 1];
      if (i % 2 === 0) {
        oom(p);
        p.tone({ wave: 'sawtooth', from: note(root), t: p.t, len: q * 1.5, vol: 0.1, out: p.out });
        p.tone({ wave: 'sine', from: note(root), t: p.t, len: q * 1.7, vol: 0.34, out: p.out });
        if (!half) {
          p.tone({ wave: 'sine', from: 105, to: 44, t: p.t, len: 0.16, vol: 0.35, out: p.out });
        }
      } else {
        for (const up of [9, 11])
          p.tone({ wave: 'square', from: note(root + up), t: p.t, len: q * 0.6, vol: 0.022, out: p.out });
        p.hiss(p.noise, p.t, 0.07, 0.07, p.out, ['highpass', 6000]);
      }
    }
    OVER[n].forEach((step, i) => {
      if (step !== null && (bar >> 2) % 3 !== 2) {
        const p = late(k, i * q);
        p.tone({
          wave: 'triangle',
          from: note(step + 7) * between(0.992, 1.008),
          t: p.t,
          len: q * 1.3,
          vol: 0.09,
          out: p.out,
          vibrato: true,
        });
        p.tone({ wave: 'square', from: note(step + 7), t: p.t, len: q, vol: 0.012, out: p.out });
      }
    });
  };

/** A pick into hard ground, which now and then has something in it. */
export const pick: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  const f = between(1450, 1900);
  hiss(crunch, t, 0.09, 0.5, out, ['lowpass', 1400, 300]);
  hiss(noise, t, 0.02, 0.3, out, ['bandpass', 3400, 2200]);
  tone({ wave: 'triangle', from: f, to: f * 0.985, t, len: 0.22, vol: 0.07, out });
  tone({ wave: 'sine', from: 140, to: 60, t, len: 0.1, vol: 0.3, out });
};
export const sweep: Sound = ({ t, out, hiss, noise }) => {
  hiss(noise, t, 0.32, 0.1, out, ['bandpass', 1700, 3200]);
  hiss(noise, t + 0.05, 0.22, 0.06, out, ['highpass', 4200]);
};
/** Up into the balloon. */
export const burner: Sound = ({ t, out, hiss, noise, crunch }) => {
  hiss(noise, t, 1.3, 0.4, out, ['lowpass', 900, 260]);
  hiss(crunch, t, 1.1, 0.3, out, ['bandpass', 340, 200]);
};
/** One breath into a party balloon. */
export const puff: Sound = ({ t, out, hiss, noise, tone }) => {
  hiss(noise, t, 0.3, 0.2, out, ['bandpass', 700, 2300]);
  tone({ wave: 'triangle', from: 420, to: 900, t: t + 0.27, len: 0.09, vol: 0.06, out });
};
export const row: Sound = ({ t, out, hiss, noise, tone }) => {
  tone({ wave: 'sawtooth', from: 190, to: 240, t, len: 0.09, vol: 0.02, out });
  hiss(noise, t + 0.12, 0.42, 0.2, out, ['lowpass', 1500, 420]);
};
/** Two catches on a suitcase. */
export const click: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const at of [0, 0.13]) {
    hiss(noise, t + at, 0.025, 0.4, out, ['bandpass', 3200, 1800]);
    tone({ wave: 'triangle', from: 900, to: 520, t: t + at, len: 0.04, vol: 0.14, out });
  }
};
/** Breathing out, in bed. */
export const snore: Sound = ({ t, out, hiss, crunch, tone }) => {
  hiss(crunch, t, 0.8, 0.12, out, ['bandpass', 300, 520]);
  tone({ wave: 'sawtooth', from: 62, to: 74, t, len: 0.7, vol: 0.035, out });
  hiss(crunch, t + 1.3, 0.9, 0.05, out, ['bandpass', 1500, 700]);
};
/** You have done something for somebody, or said that you will. */
export const agreed: Sound = ({ t, out, tone }) =>
  [392, 523.25].forEach((f, i) => {
    tone({ wave: 'triangle', from: f, t: t + i * 0.09, len: 0.2, vol: 0.2, out });
    tone({ wave: 'sine', from: f * 2, t: t + i * 0.09, len: 0.14, vol: 0.07, out });
  });
export const thanked: Sound = ({ t, out, tone }) =>
  [392, 493.88, 587.33, 783.99].forEach((f, i) => {
    tone({ wave: 'triangle', from: f, t: t + i * 0.08, len: 0.3, vol: 0.2, out });
    tone({ wave: 'sine', from: f * 2, t: t + i * 0.08, len: 0.22, vol: 0.07, out });
  });
