// What the railway sounds like: an engine at work, its whistle and its bell, wheels over the joints, brakes, a
// crossing's warning, and whatever the wagon carries when it is hit.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

/**
 * Seconds that one piece of a noise that goes on lasts. The next starts halfway through, and the two fade into each
 * other.
 */
export const PIECE = 0.6;
const between = (low: number, high: number) => low + Math.random() * (high - low);

/**
 * One stroke of the engine, `late` seconds from now, `hard` how much work there is in it from 0 to 1, and `fast` how
 * short that makes it. Every fourth is a little louder.
 */
export const chuff =
  (late: number, hard: number, fast: number, n: number): Sound =>
  ({ t, out, tone, hiss, noise, crunch }) => {
    const at = t + late;
    const long = 0.3 - 0.19 * fast;
    const v = (0.35 + 0.65 * hard) * (n % 4 ? 0.82 : 1);
    hiss(noise, at, long, 0.5 * v, out, ['bandpass', 620 + between(-40, 40), 260]);
    hiss(crunch, at, long * 0.8, 0.75 * v, out, ['lowpass', 520 + 500 * hard, 130]);
    tone({ wave: 'sine', from: 104, to: 44, t: at, len: long * 0.75, vol: 0.5 * v, out });
  };
/** Iron wheels on iron rails, `v` from 0 to 1, and all of it thrown back by a tunnel. */
export const roll =
  (v: number, tunnel: boolean): Sound =>
  k => {
    const out = swell(k, (0.1 + 0.5 * v) * (tunnel ? 1.5 : 1), PIECE);
    const len = PIECE * 3;
    k.hiss(k.crunch, k.t, len, 0.6, out, ['lowpass', 150 + 190 * v]);
    k.hiss(k.noise, k.t, len, 0.07 * v, out, ['bandpass', 1500]);
    if (tunnel) {
      k.hiss(k.crunch, k.t, len, 0.6, out, ['bandpass', 240]);
      k.tone({ wave: 'triangle', from: 71, t: k.t, len: PIECE, vol: 0.13 * v, out, hold: true });
    }
  };
/**
 * Two pairs of wheels over the joint between two rails: da-dum, da-dum. `gap` is the seconds between the two of a pair.
 */
export const joint =
  (gap: number, tunnel: boolean): Sound =>
  ({ t, out, tone, hiss, crunch }) => {
    for (const [late, v] of [
      [0, 1],
      [gap, 0.75],
      [gap * 3.4, 0.9],
      [gap * 4.4, 0.7],
    ]) {
      hiss(crunch, t + late, 0.05, 0.42 * v, out, ['bandpass', 760, 330]);
      tone({ wave: 'triangle', from: 205, to: 118, t: t + late, len: 0.055, vol: 0.26 * v, out });
      if (tunnel) hiss(crunch, t + late + 0.09, 0.09, 0.2 * v, out, ['lowpass', 420, 140]);
    }
  };
/** Brake blocks on wheels, `v` from 0 to 1: it sings lower the slower it goes. */
export const brakes =
  (v: number): Sound =>
  k => {
    const out = swell(k, 0.4 * Math.min(1, v * 3 + 0.2), PIECE);
    const f = 1500 + 700 * v;
    for (const [m, vol] of [
      [1, 0.045],
      [1.012, 0.035],
      [1.51, 0.02],
    ])
      k.tone({ wave: 'triangle', from: f * m, to: (f - 50) * m, t: k.t, len: PIECE, vol, out, hold: true });
    k.hiss(k.noise, k.t, PIECE * 3, 0.09, out, ['bandpass', 3000]);
  };
/** Its cowcatcher in deep snow. */
export const plough: Sound = k => {
  const out = swell(k, 0.55, PIECE);
  k.hiss(k.crunch, k.t, PIECE * 3, 0.55, out, ['bandpass', 480]);
  k.hiss(k.noise, k.t, PIECE * 3, 0.2, out, ['bandpass', 2300]);
};
/** It takes up the slack: every coupling in turn, for whoever is by one of them. */
export const couple: Sound = ({ t, out, tone, hiss, crunch }) => {
  hiss(crunch, t, 0.09, 0.8, out, ['bandpass', 1100, 420]);
  for (const [f, v] of [
    [318, 0.2],
    [521, 0.09],
    [743, 0.05],
  ])
    tone({ wave: 'triangle', from: f, to: f * 0.93, t, len: 0.2, vol: v, out });
  tone({ wave: 'sine', from: 96, to: 48, t, len: 0.14, vol: 0.4, out });
};
/** Steam with nothing to do while it stands: a leak here and there, and a tick as something cools. */
export const simmer: Sound = k => {
  const out = swell(k, 0.34, PIECE);
  k.hiss(k.noise, k.t, PIECE * 3, 0.12, out, ['bandpass', 2600]);
  k.hiss(k.noise, k.t, PIECE * 3, 0.1, out, ['bandpass', 900]);
  if (Math.random() < 0.3)
    k.tone({
      wave: 'triangle',
      from: between(900, 1300),
      to: 700,
      t: k.t + between(0.05, 0.4),
      len: 0.03,
      vol: 0.05,
      out: k.out,
    });
};
/** Water blown out of the cylinders as it sets off. */
export const cocks: Sound = ({ t, out, hiss, noise }) => {
  hiss(noise, t, 0.75, 0.5, out, ['bandpass', 3100, 1500]);
  hiss(noise, t, 0.5, 0.25, out, ['bandpass', 1300, 700]);
};
/** More steam than it knows what to do with. */
export const lift: Sound = k => {
  const out = swell(k, 0.8, 2.6);
  k.hiss(k.noise, k.t, 7, 0.3, out, ['highpass', 1800]);
  k.hiss(k.noise, k.t, 7, 0.3, out, ['bandpass', 1000]);
};

/** What its whistle can say, as when each blast begins and how long it is, in seconds. */
export const CALLS = {
  /** For a level crossing: long, long, short, long. */ crossing: [
    [0, 1.25],
    [1.65, 1.25],
    [3.25, 0.35],
    [3.95, 1.9],
  ],
  /** For somewhere that only needs a warning, such as a tunnel. */ long: [[0, 1.6]],
  /** Setting off. */ off: [
    [0, 0.32],
    [0.55, 0.5],
  ],
  /** For whoever is on the line. */ look: [
    [0, 0.16],
    [0.26, 0.16],
    [0.52, 0.16],
    [0.78, 0.42],
  ],
  /** Somebody hit it. */ hit: [[0, 0.7]],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;
export type Call = keyof typeof CALLS;
/** Four pipes blown at once, that take a moment to get up to their notes and sag as they are let go. */
const PIPES = [349, 440, 523, 659];
export const whistle =
  (call: Call): Sound =>
  ({ t, out, tone, hiss, noise }) => {
    for (const [at, long] of CALLS[call])
      PIPES.forEach((f, i) => {
        const s = t + at + i * 0.012;
        const up = Math.min(0.09, long * 0.3);
        const vol = [0.1, 0.12, 0.1, 0.075][i];
        tone({ wave: 'triangle', from: f * 0.93, to: f, t: s, len: up, vol, out, hold: true });
        tone({ wave: 'triangle', from: f, t: s + up, len: long - up, vol, out, hold: true, vibrato: long > 0.9 });
        tone({ wave: 'sine', from: f * 2.003, t: s + up, len: long - up, vol: vol * 0.3, out, hold: true });
        tone({ wave: 'triangle', from: f, to: f * 0.86, t: s + long, len: 0.2, vol, out });
        if (!i) {
          hiss(noise, s, long * 1.6, 0.1, out, ['bandpass', 1900]);
          hiss(noise, s, 0.12, 0.22, out, ['bandpass', 900, 1700]);
        }
      });
  };
/** Its own bell, `v` how hard it swings. */
export const clang =
  (v: number): Sound =>
  ({ t, out, tone, hiss, crunch }) => {
    hiss(crunch, t, 0.02, 0.3 * v, out, ['bandpass', 2600]);
    for (const [f, vol, len] of [
      [587, 0.15, 1.3],
      [1177, 0.11, 0.9],
      [1489, 0.07, 0.6],
      [2390, 0.05, 0.3],
      [3140, 0.03, 0.16],
    ])
      tone({ wave: 'sine', from: f, to: f * 0.998, t, len, vol: vol * v, out });
  };
/** A crossing's bell, twice a second. */
export const warning: Sound = ({ t, out, tone, hiss, crunch }) => {
  hiss(crunch, t, 0.015, 0.22, out, ['bandpass', 3200]);
  for (const [f, vol, len] of [
    [1046, 0.15, 0.4],
    [2112, 0.08, 0.26],
    [2790, 0.05, 0.16],
  ])
    tone({ wave: 'sine', from: f, t, len, vol, out });
};
/** A gate comes down, or goes up. */
export const arm: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 7; i++) hiss(crunch, t + i * 0.13, 0.03, 0.16, out, ['bandpass', 1500 - i * 60]);
  tone({ wave: 'triangle', from: 150, to: 84, t: t + 0.95, len: 0.12, vol: 0.3, out });
};

/** What is on the wagon, when it is hit. The animals speak for themselves. */
export const KNOCKED: Record<string, Sound> = {
  hay: ({ t, out, hiss, noise }) => {
    hiss(noise, t, 0.24, 0.3, out, ['bandpass', 1500, 600]);
    for (let i = 0; i < 5; i++) hiss(noise, t + 0.05 + i * 0.05, 0.03, 0.12, out, ['bandpass', between(2200, 3800)]);
  },
  logs: ({ t, out, tone, hiss, crunch }) => {
    [262, 196, 233].forEach((f, i) => {
      tone({ wave: 'triangle', from: f, to: f * 0.8, t: t + i * 0.09, len: 0.11, vol: 0.34 - i * 0.08, out });
      hiss(crunch, t + i * 0.09, 0.03, 0.3, out, ['bandpass', 900]);
    });
  },
  crates: ({ t, out, tone, hiss, crunch }) => {
    tone({ wave: 'triangle', from: 170, to: 92, t, len: 0.13, vol: 0.45, out });
    hiss(crunch, t, 0.08, 0.6, out, ['lowpass', 1300, 300]);
    for (let i = 0; i < 4; i++)
      tone({ wave: 'triangle', from: between(700, 1000), t: t + 0.09 + i * 0.05, len: 0.05, vol: 0.07, out });
  },
  boat: ({ t, out, tone, hiss, crunch }) => {
    tone({ wave: 'sine', from: 156, to: 118, t, len: 0.4, vol: 0.5, out });
    tone({ wave: 'triangle', from: 312, to: 240, t, len: 0.16, vol: 0.2, out });
    hiss(crunch, t, 0.05, 0.4, out, ['bandpass', 700]);
  },
  // Whichever keys it happened to hit.
  piano: ({ t, out, tone, hiss, crunch }) => {
    const low = Math.floor(between(0, 14));
    for (const [i, late] of [
      [0, 0],
      [1, 0.01],
      [4, 0.02],
      [6, 0.03],
      [11, 0.05],
    ]) {
      const f = 131 * 2 ** ((low + i) / 12);
      tone({ wave: 'triangle', from: f, t: t + late, len: 1.1, vol: 0.17, out });
      tone({ wave: 'sine', from: f * 2, t: t + late, len: 0.7, vol: 0.07, out });
      tone({ wave: 'sine', from: f * 3, t: t + late, len: 0.35, vol: 0.03, out });
    }
    hiss(crunch, t, 0.03, 0.2, out, ['bandpass', 1200]);
  },
};
