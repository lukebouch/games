// What can be heard at the places that are different today, and what answers paint there with.
import type { Sound } from '../../paintball/sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A wet sheet, caught by the wind. */
export const flap: Sound = ({ t, out, hiss, crunch, noise }) => { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const at = t + i * between(0.11, 0.19); hiss(crunch, at, 0.09, between(0.1, 0.2), out, ['lowpass', between(500, 900), 160]); hiss(noise, at, 0.05, 0.05, out, ['bandpass', between(1200, 2200)]); } };
/** Suds, going up and over. */
export const gurgle: Sound = ({ t, out, tone }) => { for (let i = 0; i < 7; i++) { const hz = between(260, 720); tone({ wave: 'sine', from: hz, to: hz * between(1.5, 2.3), t: t + i * between(0.05, 0.1), len: 0.07, vol: 0.11, out }); } };
/** Whoever is under the sheet. */
export const wail: Sound = ({ t, out, tone }) => { for (const [k, vol] of [[1, 0.16], [2.01, 0.05], [3.02, 0.025]]) { tone({ wave: 'sine', from: 330 * k, to: 640 * k, t, len: 0.55, vol, out, hold: true }); tone({ wave: 'sine', from: 640 * k, to: 250 * k, t: t + 0.55, len: 1.1, vol, out, hold: true }); } };
