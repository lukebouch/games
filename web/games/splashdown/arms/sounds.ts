// What the odd guns and everything thrown or set down sound like.
import type { Sound } from '../../paintball/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);

// ---- Guns
/** A great cough of black powder, with bits rattling out after it. */
export const blast: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  const size = between(0.93, 1.07);
  tone({ wave: 'sine', from: 165 * size, to: 38, t, len: 0.36, vol: 0.62, out });
  hiss(crunch, t, 0.34, 0.6, out, ['lowpass', 2400 * size, 180]);
  hiss(noise, t, 0.07, 0.42, out, ['bandpass', 1900, 600]);
  // The brass of it rings.
  tone({ wave: 'triangle', from: 392 * size, to: 380 * size, t: t + 0.02, len: 0.4, vol: 0.09, out });
  for (let i = 0; i < 5; i++) tone({ wave: 'triangle', from: between(500, 1100), to: 260, t: t + 0.05 + i * between(0.02, 0.04), len: 0.03, vol: 0.09, out });
};
/** A spring let go. */
export const sproing: Sound = ({ t, out, tone, hiss, noise }) => {
  const f = between(205, 235);
  hiss(noise, t, 0.03, 0.22, out, ['bandpass', 1500, 700]);
  tone({ wave: 'triangle', from: f, to: f * 2.1, t, len: 0.09, vol: 0.42, out });
  for (let i = 0; i < 4; i++) tone({ wave: 'p25', from: f * (2.1 - i * 0.12), to: f * (1.6 - i * 0.1), t: t + 0.05 + i * 0.045, len: 0.05, vol: 0.12 * (1 - i * 0.2), out });
};
/** Rubber on something hard. */
export const boink: Sound = ({ t, out, tone, hiss, noise }) => {
  const f = between(260, 340);
  tone({ wave: 'sine', from: f, to: f * 1.9, t, len: 0.08, vol: 0.4, out });
  tone({ wave: 'triangle', from: f * 0.5, to: f * 0.9, t, len: 0.05, vol: 0.2, out });
  hiss(noise, t, 0.02, 0.12, out, ['bandpass', 1800, 900]);
};
/** One long breath through a wet ring. */
export const blow: Sound = ({ t, out, tone, hiss, noise }) => {
  const f = between(300, 380);
  hiss(noise, t, 0.16, 0.12, out, ['bandpass', 900, 1700]);
  tone({ wave: 'sine', from: f, to: f * 2.3, t: t + 0.02, len: 0.13, vol: 0.22, out });
  tone({ wave: 'sine', from: f * 1.7, to: f * 3.1, t: t + 0.08, len: 0.08, vol: 0.12, out });
};
/** A bubble goes, with a wet little snap. */
export const burst: Sound = ({ t, out, tone, hiss, noise }) => {
  tone({ wave: 'sine', from: between(720, 900), to: 1900, t, len: 0.035, vol: 0.34, out });
  hiss(noise, t + 0.01, 0.06, 0.2, out, ['bandpass', 3000, 1100]);
  tone({ wave: 'sine', from: 240, to: 110, t: t + 0.015, len: 0.08, vol: 0.14, out });
};
/** Elastic, close by the ear, and no more than that. */
export const twang: Sound = ({ t, out, tone, hiss, noise }) => {
  const f = between(150, 172);
  tone({ wave: 'sawtooth', from: f * 1.3, to: f, t, len: 0.11, vol: 0.14, out });
  tone({ wave: 'triangle', from: f * 2.6, to: f * 2, t, len: 0.07, vol: 0.18, out });
  hiss(noise, t + 0.01, 0.12, 0.13, out, ['bandpass', 700, 2400]);
};
/** A water balloon lands. */
export const slosh: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 210, to: 62, t, len: 0.16, vol: 0.4, out });
  hiss(noise, t, 0.05, 0.34, out, ['bandpass', 2300, 900]);
  hiss(crunch, t + 0.015, 0.3, 0.42, out, ['bandpass', 900, 240]);
  for (let i = 0; i < 5; i++) { const f = between(420, 900); tone({ wave: 'sine', from: f, to: f * 1.5, t: t + 0.09 + i * 0.05, len: 0.05, vol: 0.06, out }); }
};

// ---- What is thrown or set down
/** The pot goes off, and the smoke pours out of it. */
export const pour: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 240, to: 70, t, len: 0.14, vol: 0.35, out });
  hiss(crunch, t, 0.12, 0.3, out, ['lowpass', 1300, 300]);
  hiss(noise, t + 0.04, 2.4, 0.3, out, ['bandpass', 1900, 620]);
  hiss(noise, t + 0.1, 1.6, 0.14, out, ['highpass', 4200, 2600]);
};
/** Three quick breaths and it is full. */
export const inflate: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 3; i++) hiss(noise, t + i * 0.13, 0.11, 0.26, out, ['bandpass', 600 + i * 320, 1100 + i * 420]);
  tone({ wave: 'p25', from: 300, to: 780, t: t + 0.1, len: 0.32, vol: 0.09, hold: true, out });
};
/** Rubber takes a hit. */
export const squeak: Sound = ({ t, out, tone, hiss, crunch }) => {
  const f = between(820, 1050);
  hiss(crunch, t, 0.06, 0.22, out, ['lowpass', 1200, 400]);
  tone({ wave: 'p25', from: f, to: f * 1.45, t, len: 0.07, vol: 0.2, hold: true, out }); tone({ wave: 'p25', from: f * 1.4, to: f * 0.9, t: t + 0.09, len: 0.09, vol: 0.16, hold: true, out });
};
/** It goes down as a balloon does when it is let go of. */
export const raspberry: Sound = ({ t, out, tone, hiss, noise }) => {
  let at = 0;
  for (let i = 0; i < 24; i++) { const f = 210 - i * 4 + 26 * Math.sin(i * 1.3); tone({ wave: 'sawtooth', from: f, to: f * 0.82, t: t + at, len: 0.03, vol: 0.2 * (1 - i / 30), out }); at += 0.028 + i * 0.0009; }
  hiss(noise, t, at, 0.16, out, ['bandpass', 1500, 500]);
};
/** Somebody off a bounce pad. */
export const boing: Sound = ({ t, out, tone, hiss, crunch }) => {
  hiss(crunch, t, 0.08, 0.32, out, ['lowpass', 500, 160]);
  tone({ wave: 'sine', from: 92, to: 330, t, len: 0.26, vol: 0.5, hold: true, out });
  tone({ wave: 'p25', from: 184, to: 640, t: t + 0.01, len: 0.22, vol: 0.12, hold: true, out });
  for (let i = 0; i < 5; i++) tone({ wave: 'triangle', from: 330 - i * 12, to: 250 - i * 12, t: t + 0.22 + i * 0.06, len: 0.055, vol: 0.13 * (1 - i / 6), out });
};
/** Hoops spring out and cloth snaps tight. */
export const pitch: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  hiss(noise, t, 0.12, 0.3, out, ['bandpass', 700, 2600]);
  hiss(crunch, t + 0.1, 0.16, 0.5, out, ['lowpass', 1500, 260]);
  tone({ wave: 'sine', from: 170, to: 62, t: t + 0.1, len: 0.17, vol: 0.4, out });
  for (const late of [0.2, 0.27]) hiss(noise, t + late, 0.04, 0.24, out, ['bandpass', 1900, 900]);
};
/** Paint on tight cloth. */
export const thwap: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: between(170, 200), to: 80, t, len: 0.1, vol: 0.34, out });
  hiss(crunch, t, 0.07, 0.34, out, ['lowpass', 1100, 300]); hiss(noise, t, 0.03, 0.16, out, ['bandpass', 2100, 900]);
};
/** It has had enough. */
export const collapse: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'triangle', from: 420, to: 180, t, len: 0.06, vol: 0.3, out });
  hiss(noise, t + 0.05, 0.6, 0.34, out, ['bandpass', 1500, 380]);
  hiss(crunch, t + 0.4, 0.3, 0.42, out, ['lowpass', 700, 140]);
  for (const late of [0.45, 0.53, 0.66]) tone({ wave: 'triangle', from: between(500, 800), to: 300, t: t + late, len: 0.04, vol: 0.13, out });
};
/** One drop flung from a sprinkler: tsk. */
export const tsk: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.05, 0.3, out, ['bandpass', between(4200, 5200), 2300]);
  tone({ wave: 'triangle', from: 950, to: 520, t, len: 0.02, vol: 0.1, out });
};
/** Leaves pushed through. */
export const rustle: Sound = ({ t, out, hiss, noise }) => { for (let i = 0; i < 6; i++) hiss(noise, t + i * 0.05 + between(0, 0.03), 0.07, 0.17 * (1 - i / 8), out, ['bandpass', between(2200, 4200), 1500]); };
