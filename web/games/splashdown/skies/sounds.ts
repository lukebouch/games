// Rain, wind and thunder.
import type { Sound } from '../../paintball/sounds.ts';
import { PIECE } from '../sounds.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** As in ../sounds.ts: pieces laid half over each other are as loud all through. */
function swell({ t, out }: Parameters<Sound>[0], vol: number) {
  const g = out.context.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + PIECE / 2); g.gain.linearRampToValueAtTime(0, t + PIECE);
  g.connect(out);
  return g;
}
/** Rain, `hard` from 0 to 1, heard out in it or, dull and drumming, from `under` a roof. */
export const raining = (hard: number, under: boolean): Sound => k => {
  const out = swell(k, (under ? 0.5 : 0.34) * (0.35 + 0.65 * hard));
  k.hiss(k.noise, k.t, PIECE * 9, 0.5, out, ['bandpass', under ? 620 : 2600]);
  k.hiss(k.crunch, k.t, PIECE * 9, under ? 0.4 : 0.16, out, ['lowpass', under ? 480 : 900]);
  // A few drops near enough to be heard one by one.
  for (let i = 0; i < 5 + 7 * hard; i++) k.hiss(k.noise, k.t + between(0, PIECE), 0.03, between(0.1, 0.3), out, ['bandpass', under ? between(500, 1100) : between(2200, 5200)]);
};
/** Wind that blows `wind` times as hard as a breeze. It rises and falls a little with each piece. */
export const blowing = (wind: number): Sound => k => {
  const f = Math.min(1, (wind - 1) / 2.4), out = swell(k, 0.05 + 0.3 * f);
  k.hiss(k.noise, k.t, PIECE * 9, 0.6, out, ['bandpass', between(240, 420) + 260 * f]);
  k.hiss(k.crunch, k.t, PIECE * 9, 0.4, out, ['lowpass', 220]);
  if (f > 0.5) k.hiss(k.noise, k.t, PIECE * 9, 0.09 * f, out, ['bandpass', between(900, 1300)]);
};
/** `near` is from 0, a long way off, to 1, right here: a rumble, and close by a crack before it. */
export const thunder = (near: number): Sound => ({ t, out, hiss, tone, noise, crunch }) => {
  if (near > 0.45) for (const late of [0, 0.05, 0.13]) hiss(noise, t + late, 0.12, 0.5 * near, out, ['bandpass', between(1200, 2600), 300]);
  tone({ wave: 'sine', from: 62, to: 28, t: t + 0.02, len: 1.6, vol: 0.32 + 0.3 * near, out });
  for (let i = 0; i < 6; i++) hiss(crunch, t + i * between(0.24, 0.42), between(0.7, 1.4), (0.5 - i * 0.06) * (0.55 + 0.45 * near), out, ['lowpass', between(140, 260) + 420 * near, 70]);
};
