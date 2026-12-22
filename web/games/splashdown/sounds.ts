// The plane, the air rushing by and the parachute.
import type { Sound } from '../paintball/sounds.ts';

/** Seconds that one piece of a noise that goes on lasts. The next starts halfway, and the two fade into each other. */
export const PIECE = 1.2;
const between = (low: number, high: number) => low + Math.random() * (high - low);
/** Swells and fades, so that pieces laid half over each other are as loud all through. */
function swell({ t, out }: Parameters<Sound>[0], vol: number) {
  const g = out.context.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + PIECE / 2); g.gain.linearRampToValueAtTime(0, t + PIECE);
  g.connect(out);
  return g;
}
/** Going by at `v` metres a second. */
export const rush = (v: number): Sound => k => {
  const f = Math.min(1, v / 45), out = swell(k, 0.05 + 0.4 * f * f);
  k.hiss(k.noise, k.t, PIECE * 9, 0.6, out, ['bandpass', 350 + 900 * f]);
  k.hiss(k.crunch, k.t, PIECE * 9, 0.45 * f, out, ['lowpass', 260 + 200 * f]);
};
export const engines: Sound = k => {
  const out = swell(k, 0.5);
  for (const hz of [58, 58.7, 116.5]) k.tone({ wave: 'sawtooth', from: hz, t: k.t, len: PIECE, vol: hz > 100 ? 0.035 : 0.08, out, hold: true });
  k.hiss(k.crunch, k.t, PIECE * 9, 0.3, out, ['lowpass', 320]);
  k.hiss(k.noise, k.t, PIECE * 9, 0.09, out, ['bandpass', 900]);
};
/** The cloth cracks open, and thumps as it fills. */
export const unfurl: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  for (let i = 0; i < 7; i++) hiss(noise, t + i * 0.055 + between(0, 0.02), 0.05, 0.3, out, ['bandpass', between(900, 1900), 500]);
  hiss(crunch, t + 0.36, 0.3, 0.6, out, ['lowpass', 900, 140]);
  tone({ wave: 'sine', from: 120, to: 44, t: t + 0.36, len: 0.28, vol: 0.5, out });
  hiss(noise, t + 0.5, 0.7, 0.16, out, ['bandpass', 1500, 500]);
};
/** It rustles down onto the grass. */
export const crumple: Sound = ({ t, out, hiss, noise }) => {
  for (let i = 0; i < 9; i++) hiss(noise, t + i * 0.17 + between(0, 0.08), between(0.1, 0.24), 0.17 * (1 - i / 12), out, ['bandpass', between(1100, 2600), 700]);
};
