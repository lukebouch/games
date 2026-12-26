// What the rides sound like. Those that go on are made in pieces, PIECE seconds long, each laid half over the last.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

/** How long each piece of a noise that goes on is. The next starts halfway through it. */
export const PIECE = 0.6;
const between = (low: number, high: number) => low + Math.random() * (high - low);
/** Wheels singing along a zip line's cable at `v` metres a second: higher the faster, with a tick for each strand. */
export const whirr =
  (v: number): Sound =>
  k => {
    const f = Math.min(1, v / 18);
    const hz = 150 + 520 * f;
    const out = swell(k, 0.25 + 0.5 * f, PIECE);
    k.tone({ wave: 'sawtooth', from: hz, t: k.t, len: PIECE, vol: 0.045, out, hold: true });
    k.tone({ wave: 'triangle', from: hz * 2.01, t: k.t, len: PIECE, vol: 0.09, out, hold: true });
    k.tone({ wave: 'sine', from: hz * 3.02 + 14, t: k.t, len: PIECE, vol: 0.05 * f, out, hold: true });
    k.hiss(k.noise, k.t, PIECE * 9, 0.16 * f, out, ['bandpass', 900 + 2600 * f]);
    for (let i = 0; i < 4 + 8 * f; i++)
      k.hiss(k.crunch, k.t + (PIECE * i) / (4 + 8 * f), 0.02, 0.1, out, ['bandpass', 2400]);
  };
/** Two hands' worth of strap taken in one. */
export const clunk: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  hiss(crunch, t, 0.06, 0.4, out, ['bandpass', 1500]);
  tone({ wave: 'square', from: 320, to: 190, t, len: 0.05, vol: 0.12, out });
  tone({ wave: 'triangle', from: 1450, to: 1380, t: t + 0.03, len: 0.22, vol: 0.1, out });
  hiss(noise, t + 0.05, 0.16, 0.16, out, ['bandpass', 700, 1700]);
};
/** Brakes at the end of a line, and boots on a mat. */
export const brake: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sawtooth', from: 980, to: 420, t, len: 0.32, vol: 0.05, out });
  hiss(noise, t, 0.34, 0.2, out, ['bandpass', 2600, 1100]);
  for (const late of [0.2, 0.34]) {
    hiss(crunch, t + late, 0.09, 0.4, out, ['lowpass', 520, 150]);
    tone({ wave: 'sine', from: 120, to: 60, t: t + late, len: 0.09, vol: 0.25, out });
  }
};
/** Let go: the cable springs back. */
export const twang: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const [hz, vol] of [
    [196, 0.2],
    [294, 0.1],
    [588, 0.05],
  ])
    tone({ wave: 'triangle', from: hz * 1.06, to: hz, t, len: 0.5, vol, out, vibrato: true });
  hiss(noise, t, 0.18, 0.2, out, ['bandpass', 1300, 400]);
};
/** A cable car going along at `v` metres a second, wheels over rope. */
export const hum =
  (v: number): Sound =>
  k => {
    const f = Math.min(1, v / 9);
    const out = swell(k, 0.25 + 0.5 * f, PIECE);
    const hz = 62 + 60 * f;
    for (const m of [1, 1.503, 2.01])
      k.tone({ wave: 'triangle', from: hz * m, t: k.t, len: PIECE, vol: 0.12 / m, out, hold: true });
    k.hiss(k.crunch, k.t, PIECE * 9, 0.16, out, ['lowpass', 260 + 300 * f]);
    k.hiss(k.noise, k.t, PIECE * 9, 0.05 * f, out, ['bandpass', 1700]);
  };
/** Over the wheels of a pylon: da-dum, da-dum. */
export const clatter: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (const [i, late] of [0, 0.11, 0.3, 0.41].entries()) {
    hiss(crunch, t + late, 0.06, 0.4 - i * 0.05, out, ['bandpass', 700, 300]);
    tone({ wave: 'sine', from: 150, to: 80, t: t + late, len: 0.08, vol: 0.2, out });
  }
};
/** Ding ding, and off. */
export const ding: Sound = ({ t, out, tone }) => {
  for (const late of [0, 0.26]) {
    for (const [hz, vol] of [
      [1320, 0.2],
      [2643, 0.1],
      [3480, 0.05],
    ])
      tone({ wave: 'sine', from: hz, t: t + late, len: 0.7, vol, out });
  }
};
export const gates: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  hiss(noise, t, 0.3, 0.14, out, ['bandpass', 1500, 2200]);
  hiss(crunch, t + 0.28, 0.07, 0.5, out, ['bandpass', 1100, 400]);
  tone({ wave: 'triangle', from: 210, to: 140, t: t + 0.28, len: 0.1, vol: 0.25, out });
};
/** Up steps, in at the back, and along inside a pipe. */
export const climbIn: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 6; i++) {
    const late = i * 0.13 + between(0, 0.03);
    tone({ wave: 'sine', from: 230 + i * 12, to: 150, t: t + late, len: 0.16, vol: 0.2, out });
    hiss(crunch, t + late, 0.07, 0.25, out, ['bandpass', 500 + i * 60]);
  }
};
/** A barrel being wound up, a ratchet's worth at a time. */
export const winding: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 9; i++) {
    hiss(noise, t + i * 0.1, 0.03, 0.22, out, ['bandpass', 1900 + i * 60]);
    tone({ wave: 'square', from: 150 + i * 16, t: t + i * 0.1, len: 0.03, vol: 0.05, out });
  }
};
/** A match put to it. It spits for `len` seconds. */
export const fizz =
  (len: number): Sound =>
  ({ t, out, hiss, noise }) => {
    hiss(noise, t, 0.2, 0.3, out, ['highpass', 2500]);
    for (let i = 0; i < len * 22; i++)
      hiss(noise, t + i / 22 + between(0, 0.03), 0.05, between(0.05, 0.17), out, ['bandpass', between(3200, 6200)]);
  };
/** A drum roll `len` seconds long, louder and louder, with a hush on the end of it. */
export const roll =
  (len: number): Sound =>
  ({ t, out, tone, hiss, noise, duck }) => {
    duck();
    for (let i = 0, n = len * 23; i < n; i++) {
      const u = i / n;
      const late = i / 23;
      const vol = 0.1 + 0.26 * u * u;
      hiss(noise, t + late, 0.07, vol * (i % 2 ? 0.75 : 1), out, ['bandpass', 1900, 900]);
      tone({ wave: 'triangle', from: 215, to: 170, t: t + late, len: 0.06, vol: vol * 0.7, out });
    }
  };
export const boom: Sound = ({ t, out, tone, hiss, noise, crunch, duck }) => {
  duck();
  tone({ wave: 'sine', from: 120, to: 26, t, len: 1.1, vol: 0.95, out });
  tone({ wave: 'triangle', from: 210, to: 40, t, len: 0.3, vol: 0.5, out });
  hiss(crunch, t, 0.9, 1, out, ['lowpass', 1500, 90]);
  hiss(noise, t, 0.3, 0.6, out, ['bandpass', 1700, 300]);
  hiss(crunch, t + 0.12, 1.7, 0.35, out, ['lowpass', 360, 60]);
  // Cymbals, as it is a circus.
  hiss(noise, t + 0.05, 1.3, 0.2, out, ['highpass', 5200]);
};
/** Going up fast through the air and leaving a whistle behind. */
export const wheee: Sound = ({ t, out, tone, hiss, noise }) => {
  tone({ wave: 'sine', from: 420, to: 1250, t, len: 0.55, vol: 0.12, out, vibrato: true });
  tone({ wave: 'sine', from: 1250, to: 700, t: t + 0.55, len: 0.9, vol: 0.1, out, vibrato: true });
  hiss(noise, t, 1.1, 0.2, out, ['bandpass', 700, 2200]);
};
/** Down in a puff. */
export const poof: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  hiss(crunch, t, 0.35, 0.55, out, ['lowpass', 800, 120]);
  hiss(noise, t, 0.5, 0.22, out, ['bandpass', 1100, 300]);
  tone({ wave: 'sine', from: 130, to: 48, t, len: 0.22, vol: 0.45, out });
};
/** Boing: it goes down as they land and springs up past where it began, higher for a bigger jump. */
export const boing =
  (k: number): Sound =>
  ({ t, out, tone, hiss, crunch }) => {
    const hz = 128 + 60 * k;
    hiss(crunch, t, 0.07, 0.35, out, ['lowpass', 600]);
    tone({ wave: 'sine', from: hz, to: hz * 0.7, t, len: 0.07, vol: 0.5, out });
    for (const [m, vol] of [
      [1, 0.42],
      [2.02, 0.16],
      [3.03, 0.07],
    ]) {
      tone({ wave: 'sine', from: hz * m * 0.8, to: hz * m * 2.5, t: t + 0.05, len: 0.26, vol, out });
      tone({
        wave: 'sine',
        from: hz * m * 2.5,
        to: hz * m * 1.7,
        t: t + 0.28,
        len: 0.42,
        vol: vol * 0.55,
        out,
        vibrato: true,
      });
    }
  };
/** Deep under the ground, `f` of the way to going off, with a bubble now and then. */
export const rumble =
  (f: number): Sound =>
  k => {
    const out = swell(k, 0.35 + 0.65 * f, PIECE);
    k.tone({ wave: 'sine', from: 34 + 14 * f, t: k.t, len: PIECE, vol: 0.4, out, hold: true });
    k.tone({ wave: 'triangle', from: 51 + 20 * f + between(-2, 2), t: k.t, len: PIECE, vol: 0.2, out, hold: true });
    k.hiss(k.crunch, k.t, PIECE * 9, 0.4, out, ['lowpass', 130 + 170 * f]);
    for (let i = 0; i < 2 + 5 * f; i++) {
      const hz = between(170, 420);
      k.tone({ wave: 'sine', from: hz, to: hz * 1.9, t: k.t + between(0, PIECE * 0.8), len: 0.07, vol: 0.12, out });
    }
  };
/** Off it goes. */
export const whoosh: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  tone({ wave: 'sine', from: 85, to: 30, t, len: 0.8, vol: 0.7, out });
  hiss(crunch, t, 1.1, 0.8, out, ['lowpass', 500, 1600]);
  hiss(noise, t, 1.4, 0.5, out, ['bandpass', 500, 3200]);
};
/** A column of water and steam standing in the air, `f` of its full height. */
export const gush =
  (f: number): Sound =>
  k => {
    const out = swell(k, 0.25 + 0.55 * f, PIECE);
    k.hiss(k.noise, k.t, PIECE * 9, 0.42, out, ['lowpass', 1500 + 2200 * f]);
    k.hiss(k.noise, k.t, PIECE * 9, 0.25, out, ['bandpass', 3300]);
    k.hiss(k.crunch, k.t, PIECE * 9, 0.5, out, ['lowpass', 220]);
  };
