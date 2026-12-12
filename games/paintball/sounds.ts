import type { Kit } from '../../shared/client/audio.ts';

export type Sound = (k: Kit) => void;
const between = (low: number, high: number) => low + Math.random() * (high - low);

// The pop and the low note move together. The air and the little clack as the marker
// cycles vary independently so even a sustained burst doesn't repeat the same sample.
type Marker = { pop: number; body: number; air: number; decay: number; clack: number; level: number };
function marker(m: Marker): Sound {
  return ({ t, out, tone, hiss, noise, crunch }) => {
    const pitch = between(0.91, 1.09), length = m.decay * between(0.84, 1.16), vol = m.level * between(0.91, 1.06);
    const air = m.air * between(0.77, 1.23);
    hiss(noise, t, length * 0.48, vol * 0.32, out, ['bandpass', air, air * 0.28]);
    tone({ wave: 'triangle', from: m.pop * pitch, to: m.body, t, len: length * 0.33, vol: vol * 0.29, out });
    tone({ wave: 'sine', from: m.body * pitch, to: m.body * 0.36, t: t + 0.002, len: length * 0.75, vol: vol * 0.44, out });
    tone({ wave: 'sine', from: m.body * 0.62 * pitch, to: 48, t: t + 0.012, len: length, vol: vol * 0.27, out });
    hiss(crunch, t + 0.006, length * 1.2, vol * 0.22, out, ['lowpass', air * 0.4, 240]);
    hiss(noise, t + m.clack * between(0.82, 1.18), 0.035, vol * between(0.12, 0.24), out, ['bandpass', 1750 * pitch, 610]);
  };
}
export const shot = marker({ pop: 610, body: 198, air: 2900, decay: 0.18, clack: 0.042, level: 1 });
export const pop = marker({ pop: 920, body: 295, air: 4100, decay: 0.115, clack: 0.026, level: 0.82 });
const crack = marker({ pop: 1120, body: 145, air: 3700, decay: 0.34, clack: 0.11, level: 1.18 });
export const rattle = marker({ pop: 460, body: 163, air: 2200, decay: 0.095, clack: 0.022, level: 0.79 });
const automatic = marker({ pop: 740, body: 235, air: 3250, decay: 0.14, clack: 0.063, level: 0.95 });

export const snipe: Sound = k => {
  crack(k);
  k.hiss(k.crunch, k.t + between(0.045, 0.08), 0.39, 0.17, k.out, ['bandpass', 640, 160]);
};
export const sentry: Sound = k => {
  automatic(k);
  knock(k, k.t + between(0.07, 0.09), 520, 0.14);
};

/** A close pass, rising into a brief whistle and falling away. */
export const whiz: Sound = ({ t, out, tone, hiss, noise }) => {
  const pitch = between(1250, 1810);
  hiss(noise, t, 0.08, 0.26, out, ['bandpass', 900, 4200]);
  tone({ wave: 'sine', from: pitch, to: pitch * 0.48, t: t + 0.018, len: 0.058, vol: 0.085, out });
  hiss(noise, t + 0.021, 0.09, 0.34, out, ['bandpass', pitch * 2, 570]);
};

export const toss: Sound = ({ t, out, hiss, noise, crunch }) => {
  hiss(crunch, t, 0.09, 0.15, out, ['lowpass', between(700, 1100), 280]);
  hiss(noise, t + 0.015, between(0.16, 0.23), 0.27, out, ['bandpass', 530, between(1600, 2800)]);
};
export const boom: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  const size = between(0.85, 1.17);
  tone({ wave: 'sine', from: 155 / size, to: 36, t, len: 0.5 * size, vol: 0.58, out });
  hiss(crunch, t, 0.46 * size, 0.46, out, ['lowpass', 1700 / size, 160]);
  hiss(noise, t, 0.13, 0.37, out, ['bandpass', between(2100, 3600), 700]);
  hiss(crunch, t + between(0.04, 0.085), 0.63 * size, 0.28, out, ['lowpass', 560, 100]);
};

/** A short knock with a hard edge, for handling equipment. */
function knock({ out, tone, hiss, noise }: Kit, t: number, hz: number, vol: number) {
  const f = hz * between(0.87, 1.13);
  tone({ wave: 'triangle', from: f, to: f * 0.54, t, len: between(0.045, 0.08), vol, out });
  hiss(noise, t, 0.038, vol * 0.82, out, ['bandpass', between(1800, 3700), 800]);
}
export const placed: Sound = k => {
  knock(k, k.t, 138, 0.42);
  k.hiss(k.crunch, k.t, 0.16, 0.23, k.out, ['lowpass', 940, 250]);
  for (const i of [1, 2]) k.tone({ wave: 'p25', from: 440 * i, t: k.t + 0.1 + i * 0.1, len: 0.07, vol: 0.16, out: k.out });
};
export const swap: Sound = k => {
  knock(k, k.t, 185, 0.22);
  k.hiss(k.noise, k.t + 0.025, 0.22, 0.15, k.out, ['bandpass', between(450, 750), 1800]);
  knock(k, k.t + 0.2, 315, 0.24);
};
export const click: Sound = k => knock(k, k.t, 960, 0.13);
export const empty: Sound = k => {
  knock(k, k.t, 260, 0.21);
  knock(k, k.t + between(0.023, 0.042), 530, 0.09);
};

/** Loose paint rattles into the hopper. Keep the final latch tied to the actual reload time. */
export const reload = (long: number): Sound => k => {
  knock(k, k.t, 180, 0.32);
  k.hiss(k.crunch, k.t + 0.09, 0.26, 0.15, k.out, ['bandpass', 400, 1600]);
  for (let at = 0.4; at < long - 0.35; at += between(0.045, 0.085)) {
    const f = between(780, 1460);
    k.tone({ wave: 'triangle', from: f, to: f * 0.56, t: k.t + at, len: between(0.025, 0.06), vol: between(0.11, 0.21), out: k.out });
    k.hiss(k.noise, k.t + at, 0.024, 0.09, k.out, ['highpass', f * 2]);
  }
  knock(k, k.t + long - 0.18, 150, 0.22);
  knock(k, k.t + long - 0.09, 365, 0.33);
};

export const splat: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  const pitch = between(0.78, 1.22);
  tone({ wave: 'sine', from: 295 * pitch, to: 75, t, len: 0.11, vol: 0.34, out });
  tone({ wave: 'sine', from: 130 * pitch, to: 55, t: t + 0.012, len: 0.15, vol: 0.22, out });
  hiss(crunch, t, between(0.08, 0.15), 0.31, out, ['lowpass', 1900 * pitch, 300]);
  hiss(noise, t + between(0.008, 0.032), 0.095, 0.18, out, ['bandpass', 3300 * pitch, 800]);
};
export const ding: Sound = k => {
  splat(k);
  k.tone({ wave: 'sine', from: between(1150, 1350), t: k.t, len: 0.19, vol: 0.2, out: k.out });
};
export const land: Sound = ({ t, out, tone, hiss, crunch }) => {
  tone({ wave: 'triangle', from: between(118, 158), to: 53, t, len: 0.16, vol: 0.3, out });
  hiss(crunch, t + 0.009, between(0.09, 0.15), 0.17, out, ['lowpass', 1350, 290]);
};
export const foot = (wet: boolean): Sound => ({ t, out, hiss, noise, crunch, tone }) => {
  const weight = between(0.82, 1.16);
  tone({ wave: 'sine', from: between(105, 151), to: 59, t, len: 0.085, vol: 0.17 * weight, out });
  if (wet) {
    hiss(noise, t, 0.17, 0.24 * weight, out, ['bandpass', between(950, 1650), 490]);
    hiss(noise, t + between(0.025, 0.06), 0.12, 0.14, out, ['bandpass', 2600, 790]);
  } else {
    hiss(crunch, t, 0.063, 0.11 * weight, out, ['lowpass', between(700, 1300), 300]);
    hiss(noise, t + between(0.015, 0.042), 0.062, 0.12, out, ['bandpass', between(1400, 2700), 650]);
  }
};

// Keep the game's cues in key. Vary the attack and the balance of the lower octave.
function chime(k: Kit, notes: number[], gap: number, wave: string, vol: number, len: number, held = false, last = len) {
  const body = between(0.25, 0.48);
  notes.forEach((note, i) => {
    const t = k.t + gap * i, from = k.n(note), duration = i === notes.length - 1 ? last : len;
    k.tone({ wave, from, t, len: duration, vol: vol * between(0.85, 1), out: k.out, hold: held });
    k.tone({ wave: 'sine', from: from / 2, t, len: duration + 0.08, vol: vol * body, out: k.out });
  });
}
export const earn: Sound = k => chime(k, [2, 4, 6, 9], 0.07, 'p25', 0.2, 0.14);
export const splatted: Sound = k => {
  chime(k, [3, 5, 8], 0.06, 'p25', 0.22, 0.12);
  k.hiss(k.noise, k.t, 0.12, 0.16, k.out, ['lowpass', between(1500, 2300), 400]);
  k.duck();
};
export const safe: Sound = k => {
  k.tone({ wave: 'triangle', from: between(330, 365), to: 300, t: k.t, len: 0.08, vol: 0.29, out: k.out });
  k.tone({ wave: 'sine', from: 165, to: 135, t: k.t, len: 0.12, vol: 0.13, out: k.out });
};
export const out: Sound = k => {
  k.hiss(k.crunch, k.t, 0.32, 0.45, k.out, ['lowpass', between(950, 1500), 160]);
  chime({ ...k, t: k.t + 0.05 }, [6, 4, 2, 0], 0.09, 'p50', 0.2, 0.12);
  k.duck();
};
export const hill = (mine: boolean): Sound => k => chime(k, mine ? [3, 5, 7, 8] : [5, 3, 2], 0.09, 'p25', 0.18, 0.16);
export const point: Sound = k => chime(k, [8], 0, 'sine', 0.14, 0.06);
export const back: Sound = k => {
  k.hiss(k.noise, k.t, 0.25, 0.13, k.out, ['bandpass', 600, between(2100, 3200)]);
  chime(k, [2, 4, 6], 0.06, 'triangle', 0.28, 0.14);
};
export const tick: Sound = k => chime(k, [3], 0, 'p50', 0.2, 0.1);
export const go: Sound = k => chime(k, [3, 5, 7], 0, 'p25', 0.14, 0.5, true);
export const overtime: Sound = k => { chime(k, [8, 5, 8, 10], 0.13, 'sawtooth', 0.2, 0.1, true, 0.5); k.duck(); };
export const over: Sound = k => { chime(k, [7, 7, 8], 0.16, 'sawtooth', 0.2, 0.12, true, 0.6); k.duck(); };
