// Going in, coming up, swimming and breathing. Under water everything is dulled on its way out (engine/spatial.ts), so
// what is heard there is loud and low.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
type Kit = Parameters<Sound>[0];
/** One bubble: a blip that slides up as it rises. */
const blip = ({ tone, out }: Kit, t: number, hz: number, vol: number, len = 0.07) =>
  tone({ wave: 'sine', from: hz, to: hz * between(1.5, 2.1), t, len, vol, out });

/** Into the water, from about 0.2 for a step off a rock to 1 for a fall from high up. */
export const plunge =
  (hard: number): Sound =>
  k => {
    const { t, out, tone, hiss, noise, crunch } = k;
    hiss(noise, t, 0.18 + 0.3 * hard, 0.3 + 0.35 * hard, out, ['bandpass', 1500, 500]);
    hiss(crunch, t + 0.02, 0.35 + 0.5 * hard, 0.35 + 0.4 * hard, out, ['lowpass', 900, 160]);
    tone({ wave: 'sine', from: 130 - 50 * hard, to: 42, t, len: 0.2 + 0.2 * hard, vol: 0.25 + 0.4 * hard, out });
    // What went under with them comes back up.
    for (let i = 0; i < 5 + 12 * hard; i++)
      blip(k, t + 0.18 + i * 0.055 + between(0, 0.04), between(170, 420), 0.13 * (1 - i / 24));
  };
/** A head comes out: water runs off, and a breath. */
export const surface: Sound = ({ t, out, hiss, noise, crunch }) => {
  hiss(noise, t, 0.22, 0.24, out, ['bandpass', 1900, 900]);
  hiss(crunch, t, 0.16, 0.16, out, ['lowpass', 700, 260]);
  for (let i = 0; i < 6; i++)
    hiss(noise, t + 0.12 + i * 0.06 + between(0, 0.03), 0.025, 0.09, out, ['bandpass', between(2400, 4200), 1800]);
};
/** Breathing in hard, after being down too long. */
export const gasp: Sound = ({ t, out, hiss, noise }) => {
  hiss(noise, t + 0.05, 0.32, 0.34, out, ['bandpass', 700, 2300]);
  hiss(noise, t + 0.46, 0.3, 0.17, out, ['bandpass', 1500, 600]);
  hiss(noise, t + 0.82, 0.28, 0.2, out, ['bandpass', 800, 1900]);
};
/** An arm through the water, at the top or down below. */
export const stroke =
  (under: boolean): Sound =>
  ({ t, out, hiss, noise, crunch }) => {
    if (under) {
      hiss(crunch, t, 0.42, 0.42, out, ['lowpass', between(260, 340), 120]);
    } else {
      hiss(noise, t, 0.2, 0.13, out, ['bandpass', between(900, 1300), 500]);
      hiss(crunch, t + 0.02, 0.24, 0.16, out, ['lowpass', 520, 200]);
    }
  };
/** A mouthful let go. */
export const bubbles: Sound = k => {
  const n = 5 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) blip(k, k.t + i * between(0.045, 0.075), between(190, 460), 0.2 * (1 - i / 14), 0.08);
};
/** A breath from a tank: in through the valve, and out again in a rush of bubbles. */
export const regulator: Sound = k => {
  const { t, out, hiss, noise, tone } = k;
  hiss(noise, t, 0.75, 0.3, out, ['bandpass', 520, 760]);
  tone({ wave: 'triangle', from: 210, to: 190, t, len: 0.6, vol: 0.03, out });
  for (let i = 0; i < 16; i++)
    blip(k, t + 1.15 + i * 0.05 + between(0, 0.03), between(150, 400), 0.17 * (1 - i / 22), 0.08);
};
/** Their own heart, louder as the air goes: `near` is 0 as it starts to run low to 1 when it is gone. */
export const heart =
  (near: number): Sound =>
  ({ t, out, tone }) => {
    for (const [late, k] of [
      [0, 1],
      [0.17, 0.7],
    ])
      tone({ wave: 'sine', from: 92, to: 40, t: t + late, len: 0.16, vol: (0.4 + 0.45 * near) * k, out });
  };
/** The deep itself, in pieces laid half over each other, `PIECE` seconds each. */
export const PIECE = 3;
export const deep: Sound = k => {
  const { t, tone, hiss, crunch } = k;
  const g = swell(k, 0.5, PIECE);
  hiss(crunch, t, PIECE * 9, 0.22, g, ['lowpass', 210]);
  for (const hz of [49, 73.4]) tone({ wave: 'sine', from: hz, t, len: PIECE, vol: 0.09, out: g, hold: true });
};
