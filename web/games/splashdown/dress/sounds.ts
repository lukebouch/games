// What can be heard at the places that are different today, and what answers paint there with.
import type { Sound } from '../../paintball/sounds.ts';
import { swell } from '../swell.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A wet sheet, caught by the wind. */
export const flap: Sound = ({ t, out, hiss, crunch, noise }) => { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const at = t + i * between(0.11, 0.19); hiss(crunch, at, 0.09, between(0.1, 0.2), out, ['lowpass', between(500, 900), 160]); hiss(noise, at, 0.05, 0.05, out, ['bandpass', between(1200, 2200)]); } };
/** Suds, going up and over. */
export const gurgle: Sound = ({ t, out, tone }) => { for (let i = 0; i < 7; i++) { const hz = between(260, 720); tone({ wave: 'sine', from: hz, to: hz * between(1.5, 2.3), t: t + i * between(0.05, 0.1), len: 0.07, vol: 0.11, out }); } };
/** Whoever is under the sheet. */
export const wail: Sound = ({ t, out, tone }) => { for (const [k, vol] of [[1, 0.16], [2.01, 0.05], [3.02, 0.025]]) { tone({ wave: 'sine', from: 330 * k, to: 640 * k, t, len: 0.55, vol, out, hold: true }); tone({ wave: 'sine', from: 640 * k, to: 250 * k, t: t + 0.55, len: 1.1, vol, out, hold: true }); } };
/** China, struck: a pot, and the cups taking it up. */
export const chime: Sound = ({ t, out, tone, hiss, noise }) => { hiss(noise, t, 0.03, 0.1, out, ['highpass', 3000]); for (let i = 0; i < 4; i++) { const hz = between(1500, 2700); for (const [k, vol, len] of [[1, 0.07, 0.7], [2.7, 0.03, 0.3]]) tone({ wave: 'sine', from: hz * k, t: t + i * between(0.05, 0.13), len, vol, out }); } };
/** Somebody who will not be joining in: in, and out with a whistle. */
export const snore: Sound = ({ t, out, tone, hiss, crunch }) => { for (let i = 0; i < 14; i++) tone({ wave: 'sawtooth', from: 74 + i, to: 60, t: t + i * 0.075, len: 0.06, vol: 0.05 * Math.sin((i + 1) / 15 * Math.PI) + 0.02, out }); hiss(crunch, t, 1, 0.09, out, ['bandpass', 260, 420]); tone({ wave: 'sine', from: 900, to: 520, t: t + 1.35, len: 0.8, vol: 0.035, out, hold: true }); };
/** Something hollow, pleased with itself. */
export const cackle: Sound = ({ t, out, tone, hiss, noise }) => { for (let i = 0; i < 6; i++) { const at = t + i * 0.17, hz = 210 - i * 14; tone({ wave: 'sawtooth', from: hz * 1.25, to: hz, t: at, len: 0.12, vol: 0.12, out }); tone({ wave: 'triangle', from: hz * 2.5, to: hz * 1.9, t: at, len: 0.12, vol: 0.09, out }); hiss(noise, at, 0.06, 0.05, out, ['bandpass', 900]); } };
/** It doesn't know either. */
export const moo: Sound = ({ t, out, tone, hiss, crunch }) => { for (const [k, vol] of [[1, 0.16], [2, 0.09], [3, 0.05], [4.02, 0.02]]) { tone({ wave: 'sawtooth', from: 118 * k, to: 164 * k, t, len: 0.35, vol, out, hold: true }); tone({ wave: 'sawtooth', from: 164 * k, to: 122 * k, t: t + 0.35, len: 0.95, vol, out, hold: true }); } hiss(crunch, t, 1.2, 0.05, out, ['bandpass', 420, 260]); };
/** Something that is not from here, ticking over: one piece of it, which the next begins halfway through. */
export const hum: Sound = k => { const g = swell(k, 0.09, 2.8); for (const [hz, wave] of [[92, 'sawtooth'], [92.7, 'sawtooth'], [368, 'sine'], [553, 'sine']] as const) k.tone({ wave, from: hz, to: hz * 1.02, t: k.t, len: 2.8, vol: hz > 200 ? 0.25 : 0.4, out: g, hold: true }); };
/** A bear, spoken to in the bath. */
export const growl: Sound = ({ t, out, tone, hiss, crunch }) => { for (let i = 0; i < 12; i++) { const hz = 62 + 22 * Math.sin(i / 11 * Math.PI) + (i % 2) * 9; tone({ wave: 'sawtooth', from: hz, to: hz * 0.88, t: t + i * 0.07, len: 0.075, vol: 0.2 * Math.sin((i + 1) / 13 * Math.PI) + 0.03, out }); } hiss(crunch, t, 0.9, 0.24, out, ['bandpass', 340, 150]); };
/** Rubber, stood on. */
export const squeak: Sound = ({ t, out, tone }) => { const hz = between(560, 700); tone({ wave: 'triangle', from: hz, to: hz * 1.9, t, len: 0.16, vol: 0.2, out, hold: true }); tone({ wave: 'triangle', from: hz * 1.8, to: hz * 0.75, t: t + 0.2, len: 0.24, vol: 0.15, out, hold: true }); };
