// What a balloon sounds like: its burner, its wicker, its ropes, paint on its cloth, and how quiet it is up there.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

/**
 * Seconds that one piece of whatever goes on lasts. The next starts halfway through, and the two fade into each other.
 */
export const PIECE = 0.6;
const between = (low: number, high: number) => low + Math.random() * (high - low);

/** The burner: a roar with a flutter in it, that shakes more than it hisses. */
export const burner: Sound = k => {
  const { t, tone, hiss, noise, crunch } = k;
  const out = swell(k, 1, PIECE);
  hiss(crunch, t, PIECE * 4, 0.75, out, ['lowpass', 260]);
  hiss(noise, t, PIECE * 4, 0.42, out, ['bandpass', between(480, 560)]);
  hiss(noise, t, PIECE * 4, 0.1, out, ['bandpass', 2300]);
  tone({ wave: 'triangle', from: between(52, 60), to: between(52, 60), t, len: PIECE, vol: 0.16, out, hold: true });
};
/** And it catching. */
export const whoomp: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 105, to: 38, t, len: 0.3, vol: 0.55, out });
  hiss(crunch, t, 0.3, 0.8, out, ['lowpass', 900, 200]);
  hiss(noise, t + 0.02, 0.35, 0.4, out, ['bandpass', 1300, 420]);
};
/** Hot air going out at the top: cloth that flaps, and a long breath. */
export const vent: Sound = k => {
  const { t, hiss, noise } = k;
  const out = swell(k, 0.8, PIECE);
  hiss(noise, t, PIECE * 4, 0.3, out, ['bandpass', 760]);
  for (let i = 0; i < 4; i++) hiss(noise, t + 0.08 + i * between(0.1, 0.13), 0.05, 0.3, out, ['lowpass', 1100, 300]);
};
/** Air leaving by a hole it shouldn't. */
export const leak =
  (much: number): Sound =>
  k => {
    const out = swell(k, 0.5 * much, PIECE);
    k.hiss(k.noise, k.t, PIECE * 4, 0.2, out, ['bandpass', between(3000, 3400)]);
    k.hiss(k.noise, k.t, PIECE * 4, 0.1, out, ['bandpass', 1500]);
  };
/** Wicker taking a weight: a few dry ticks that slide up or down together. */
export const creak: Sound = ({ t, out, tone, hiss, noise }) => {
  const n = 5 + Math.floor(Math.random() * 5);
  const up = Math.random() < 0.5 ? 1 : -1;
  const hz = between(260, 420);
  for (let i = 0; i < n; i++) {
    const at = t + i * between(0.028, 0.05);
    const f = hz * (1 + up * i * 0.035);
    tone({ wave: 'triangle', from: f, to: f * 0.82, t: at, len: 0.03, vol: 0.05, out });
    hiss(noise, at, 0.016, 0.11, out, ['bandpass', f * 5]);
  }
};
/** Four ropes let go, one after the other, and slapping the ground. */
export const letGo: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  for (let i = 0; i < 4; i++) {
    const at = t + i * between(0.09, 0.14);
    const f = between(150, 210);
    tone({ wave: 'triangle', from: f * 1.5, to: f * 0.7, t: at, len: 0.12, vol: 0.2, out });
    hiss(noise, at, 0.05, 0.3, out, ['bandpass', 1900, 700]);
    hiss(crunch, at + 0.24, 0.07, 0.25, out, ['lowpass', 700, 200]);
  }
};
/** Paint through the cloth: a pop, and then the air finds the hole. */
export const tear: Sound = ({ t, out, tone, hiss, noise }) => {
  tone({ wave: 'sine', from: 240, to: 74, t, len: 0.09, vol: 0.42, out });
  hiss(noise, t, 0.05, 0.6, out, ['bandpass', 1500, 500]);
  hiss(noise, t + 0.05, 0.5, 0.2, out, ['bandpass', 2600, 3300]);
};
/** A basket coming down, `hard` from 0 to 1: a thump, and all its wicker at once. */
export const bump =
  (hard: number): Sound =>
  k => {
    const { t, out, tone, hiss, crunch } = k;
    tone({ wave: 'sine', from: 90, to: 36, t, len: 0.18, vol: 0.6 * hard, out });
    hiss(crunch, t, 0.14, 0.6 * hard, out, ['lowpass', 1200, 240]);
    creak({ ...k, t: t + 0.05 });
  };
/** All of the air going out of it. */
export const sigh: Sound = ({ t, out, hiss, noise }) => {
  hiss(noise, t, 2.4, 0.3, out, ['lowpass', 900, 160]);
  for (let i = 0; i < 9; i++) hiss(noise, t + 0.3 + i * between(0.17, 0.24), 0.06, 0.18, out, ['bandpass', 600, 260]);
};
/**
 * The air up there: next to nothing while the balloon goes along with it, and more as it comes up into another wind.
 */
export const aloft =
  (much: number): Sound =>
  k => {
    const out = swell(k, 0.05 + 0.3 * much, PIECE);
    k.hiss(k.noise, k.t, PIECE * 4, 0.4, out, ['bandpass', 240 + 260 * much]);
    k.hiss(k.noise, k.t, PIECE * 4, 0.12, out, ['bandpass', 900 + 500 * much]);
  };
