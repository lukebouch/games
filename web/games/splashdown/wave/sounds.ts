// The great wave as it is heard: the lighthouse's siren and the gulls first, a rumble that is felt before it is seen, the roar as it breaks, and the hiss of it draining off the beach.
import type { Sound } from '../../paintball/sounds.ts';

/** Seconds that one piece of a noise that goes on lasts. The next starts halfway, and the two fade into each other. */
export const PIECE = 1.6;
const between = (low: number, high: number) => low + Math.random() * (high - low);
type Kit = Parameters<Sound>[0];
/** Swells and fades, so that pieces laid half over each other are as loud all through. */
function swell({ t, out }: Kit, vol: number) {
  const g = out.context.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + PIECE / 2); g.gain.linearRampToValueAtTime(0, t + PIECE);
  g.connect(out);
  return g;
}
function dull({ out }: Kit, hz: number) {
  const f = out.context.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = hz; f.connect(out);
  return f;
}
/** Seconds a wail lasts, from the first turn of the handle until it has wound down. */
export const WAIL = 8.5;
/** Wound up by hand to a howl on two notes, held, and let run down. `near` is 1 beside it, and less further off, where only the low of it carries. */
export const siren = (near: number): Sound => k => {
  const out = dull(k, 700 + 2600 * near * near);
  for (const [low, high, vol] of [[118, 392, 0.17], [157, 523, 0.13]]) {
    k.tone({ wave: 'sawtooth', from: low, to: high, t: k.t, len: 2.5, vol, out, hold: true });
    k.tone({ wave: 'sawtooth', from: high, to: high * 1.012, t: k.t + 2.45, len: 2.6, vol, out, hold: true });
    k.tone({ wave: 'sawtooth', from: high, to: low * 0.8, t: k.t + 5, len: 3.4, vol, out });
  }
};
/** A few gulls crying out as they go over. */
export const cries: Sound = ({ t, out, tone }) => {
  for (let i = 0, at = t; i < 4; i++) {
    const f = between(1250, 1600), n = 2 + Math.floor(Math.random() * 4);
    for (let j = 0; j < n; j++) { const len = between(0.13, 0.2); tone({ wave: 'triangle', from: f * 1.35, to: f * 0.86, t: at, len, vol: 0.085, out }); tone({ wave: 'p25', from: f * 1.35, to: f * 0.86, t: at, len, vol: 0.02, out }); at += len + between(0.02, 0.07); }
    at += between(0.1, 0.5);
  }
};
/** More felt than heard. */
export const rumble: Sound = k => {
  const out = swell(k, 1);
  k.hiss(k.crunch, k.t, PIECE * 9, 0.9, out, ['lowpass', 95]);
  for (const hz of [31, 38.5, 47]) k.tone({ wave: 'sine', from: hz * between(0.97, 1.03), t: k.t, len: PIECE, vol: 0.22, out, hold: true });
};
/** Tons of water coming down. `near` is 1 right under it: from far off it is only a low roll. */
export const roar = (near: number): Sound => k => {
  const out = swell(k, 1);
  k.hiss(k.crunch, k.t, PIECE * 9, 0.7, out, ['lowpass', 260 + 900 * near]);
  k.hiss(k.noise, k.t, PIECE * 9, 0.5 * near, out, ['bandpass', between(600, 900)]);
  k.hiss(k.noise, k.t, PIECE * 9, 0.22 * near * near, out, ['highpass', 3200]);
};
/** Thin water running over sand, full of bubbles going out. */
export const drain: Sound = k => {
  const out = swell(k, 1);
  k.hiss(k.noise, k.t, PIECE * 9, 0.2, out, ['highpass', between(4200, 5600)]);
  k.hiss(k.noise, k.t, PIECE * 9, 0.13, out, ['bandpass', between(1300, 2100)]);
  for (let i = 0; i < 7; i++) k.tone({ wave: 'sine', from: between(900, 2400), to: between(2400, 3600), t: k.t + between(0, PIECE), len: 0.03, vol: 0.02, out });
};
/** It lands on something: a slap, and all of it falling back. */
export const slam: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 90, to: 30, t, len: 0.6, vol: 0.5, out });
  hiss(crunch, t, 0.7, 0.6, out, ['lowpass', 1100, 160]);
  hiss(noise, t + 0.08, 1.5, 0.34, out, ['bandpass', 1500, 500]);
};
