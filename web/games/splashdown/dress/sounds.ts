// What can be heard at the places that are different today, and what answers water there with.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** A wet sheet, caught by the wind. */
export const flap: Sound = ({ t, out, hiss, crunch, noise }) => {
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const at = t + i * between(0.11, 0.19);
    hiss(crunch, at, 0.09, between(0.1, 0.2), out, ['lowpass', between(500, 900), 160]);
    hiss(noise, at, 0.05, 0.05, out, ['bandpass', between(1200, 2200)]);
  }
};
/** Suds, going up and over. */
export const gurgle: Sound = ({ t, out, tone }) => {
  for (let i = 0; i < 7; i++) {
    const hz = between(260, 720);
    tone({
      wave: 'sine',
      from: hz,
      to: hz * between(1.5, 2.3),
      t: t + i * between(0.05, 0.1),
      len: 0.07,
      vol: 0.11,
      out,
    });
  }
};
/** Whoever is under the sheet. */
export const wail: Sound = ({ t, out, tone }) => {
  for (const [k, vol] of [
    [1, 0.16],
    [2.01, 0.05],
    [3.02, 0.025],
  ]) {
    tone({ wave: 'sine', from: 330 * k, to: 640 * k, t, len: 0.55, vol, out, hold: true });
    tone({ wave: 'sine', from: 640 * k, to: 250 * k, t: t + 0.55, len: 1.1, vol, out, hold: true });
  }
};
/** China, struck: a pot, and the cups taking it up. */
export const chime: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.03, 0.1, out, ['highpass', 3000]);
  for (let i = 0; i < 4; i++) {
    const hz = between(1500, 2700);
    for (const [k, vol, len] of [
      [1, 0.07, 0.7],
      [2.7, 0.03, 0.3],
    ])
      tone({ wave: 'sine', from: hz * k, t: t + i * between(0.05, 0.13), len, vol, out });
  }
};
/** Somebody who will not be joining in: in, and out with a whistle. */
export const snore: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 14; i++)
    tone({
      wave: 'sawtooth',
      from: 74 + i,
      to: 60,
      t: t + i * 0.075,
      len: 0.06,
      vol: 0.05 * Math.sin(((i + 1) / 15) * Math.PI) + 0.02,
      out,
    });
  hiss(crunch, t, 1, 0.09, out, ['bandpass', 260, 420]);
  tone({ wave: 'sine', from: 900, to: 520, t: t + 1.35, len: 0.8, vol: 0.035, out, hold: true });
};
/** Something hollow, pleased with itself. */
export const cackle: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 6; i++) {
    const at = t + i * 0.17;
    const hz = 210 - i * 14;
    tone({ wave: 'sawtooth', from: hz * 1.25, to: hz, t: at, len: 0.12, vol: 0.12, out });
    tone({ wave: 'triangle', from: hz * 2.5, to: hz * 1.9, t: at, len: 0.12, vol: 0.09, out });
    hiss(noise, at, 0.06, 0.05, out, ['bandpass', 900]);
  }
};
/** It doesn't know either. */
export const moo: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (const [k, vol] of [
    [1, 0.16],
    [2, 0.09],
    [3, 0.05],
    [4.02, 0.02],
  ]) {
    tone({ wave: 'sawtooth', from: 118 * k, to: 164 * k, t, len: 0.35, vol, out, hold: true });
    tone({ wave: 'sawtooth', from: 164 * k, to: 122 * k, t: t + 0.35, len: 0.95, vol, out, hold: true });
  }
  hiss(crunch, t, 1.2, 0.05, out, ['bandpass', 420, 260]);
};
/** Something that is not from here, ticking over: one piece of it, which the next begins halfway through. */
export const hum: Sound = k => {
  const g = swell(k, 0.09, 2.8);
  for (const [hz, wave] of [
    [92, 'sawtooth'],
    [92.7, 'sawtooth'],
    [368, 'sine'],
    [553, 'sine'],
  ] as const)
    k.tone({ wave, from: hz, to: hz * 1.02, t: k.t, len: 2.8, vol: hz > 200 ? 0.25 : 0.4, out: g, hold: true });
};
/** A bear, spoken to in the bath. */
export const growl: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 12; i++) {
    const hz = 62 + 22 * Math.sin((i / 11) * Math.PI) + (i % 2) * 9;
    tone({
      wave: 'sawtooth',
      from: hz,
      to: hz * 0.88,
      t: t + i * 0.07,
      len: 0.075,
      vol: 0.2 * Math.sin(((i + 1) / 13) * Math.PI) + 0.03,
      out,
    });
  }
  hiss(crunch, t, 0.9, 0.24, out, ['bandpass', 340, 150]);
};
/** Rubber, stood on. */
export const squeak: Sound = ({ t, out, tone }) => {
  const hz = between(560, 700);
  tone({ wave: 'triangle', from: hz, to: hz * 1.9, t, len: 0.16, vol: 0.2, out, hold: true });
  tone({ wave: 'triangle', from: hz * 1.8, to: hz * 0.75, t: t + 0.2, len: 0.24, vol: 0.15, out, hold: true });
};
/** A waltz off an old record: eight bars, and then it starts again. */
const TUNE = [
  [7, 11, 14],
  [14, 11, 7],
  [9, 12, 16],
  [16, 14, 12],
  [11, 14, 19],
  [19, 16, 14],
  [12, 9, 6],
  [7, 7, -1],
];
export const waltz: Sound = ({ t, out, tone, hiss, crunch }) => {
  const beat = 0.275;
  const hz = (n: number) => 262 * 2 ** (n / 12);
  hiss(crunch, t, beat * 24, 0.018, out, ['highpass', 2400]);
  TUNE.forEach((bar, i) => {
    const root = [7, 7, 2, 2, 7, 7, 2, 7][i] - 12;
    tone({ wave: 'triangle', from: hz(root), to: hz(root), t: t + i * 3 * beat, len: 0.24, vol: 0.11, out });
    for (const b of [1, 2]) {
      for (const n of [root + 16, root + 19])
        tone({ wave: 'triangle', from: hz(n), to: hz(n), t: t + (i * 3 + b) * beat, len: 0.1, vol: 0.035, out });
    }
    bar.forEach((n, b) => {
      if (n >= 0) {
        for (const [k, vol] of [
          [1, 0.075],
          [2.01, 0.03],
        ])
          tone({
            wave: 'sine',
            from: hz(n + 12) * k,
            to: hz(n + 12) * k,
            t: t + (i * 3 + b) * beat,
            len: 0.34,
            vol,
            out,
          });
      }
    });
  });
};
/** The needle, right across it. */
export const scrape: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.28, 0.2, out, ['bandpass', 2600]);
  tone({ wave: 'sawtooth', from: 900, to: 240, t, len: 0.22, vol: 0.06, out });
};
/** Something very large, woken. */
export const grumble: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 18; i++) {
    const hz = 46 + 20 * Math.sin((i / 17) * Math.PI) + (i % 3) * 5;
    tone({ wave: 'sawtooth', from: hz, to: hz * 0.9, t: t + i * 0.08, len: 0.09, vol: 0.13, out });
  }
  hiss(crunch, t + 0.15, 0.7, 0.3, out, ['lowpass', 900]);
};
/** Somebody small, very pleased with themselves. */
export const giggle: Sound = ({ t, out, tone }) => {
  const hz = between(520, 720);
  const n = 4 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const f = hz * (1 + 0.12 * Math.sin(i * 1.7));
    for (const [k, vol] of [
      [1, 0.09],
      [2, 0.03],
    ])
      tone({ wave: 'triangle', from: f * k * 1.18, to: f * k * 0.92, t: t + i * 0.115, len: 0.075, vol, out });
  }
};
/** Something thrown into a full tin. */
export const splosh: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  tone({ wave: 'sine', from: 190, to: 70, t, len: 0.22, vol: 0.3, out });
  hiss(crunch, t, 0.3, 0.3, out, ['lowpass', 1500]);
  hiss(noise, t + 0.32, 0.25, 0.08, out, ['bandpass', 1900]);
};
/** A sheep, with an opinion. */
export const bleat: Sound = ({ t, out, tone }) => {
  const hz = between(290, 360);
  for (let i = 0; i < 9; i++)
    tone({
      wave: 'sawtooth',
      from: hz * (1.06 - i * 0.012),
      to: hz * (0.95 - i * 0.012),
      t: t + i * 0.055,
      len: 0.05,
      vol: 0.09,
      out,
    });
};
/** A large clock, one second of it. */
export const tick: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.012, 0.16, out, ['bandpass', 2300]);
  tone({ wave: 'square', from: 1250, to: 900, t, len: 0.018, vol: 0.05, out });
  hiss(noise, t + 0.5, 0.012, 0.1, out, ['bandpass', 1600]);
};
/** Clockwork, let go of: its spring, and the wheels it turns. */
export const ratchet: Sound = ({ t, out, tone, hiss, noise }) => {
  for (let i = 0; i < 22; i++) {
    const at = t + i * 0.035 + i * i * 0.0011;
    hiss(noise, at, 0.012, 0.13, out, ['bandpass', 3000 - i * 60]);
    tone({ wave: 'square', from: 420 + (i % 4) * 60, to: 380, t: at, len: 0.014, vol: 0.035, out });
  }
  tone({ wave: 'triangle', from: 160, to: 520, t, len: 0.3, vol: 0.14, out });
};
/** A whistle, blown by somebody with a hat to go with it. */
export const peep: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const [at, len] of [
    [0, 0.12],
    [0.2, 0.5],
  ]) {
    for (let i = 0; i < len / 0.03; i++)
      tone({
        wave: 'sine',
        from: i % 2 ? 2350 : 2680,
        to: i % 2 ? 2350 : 2680,
        t: t + at + i * 0.03,
        len: 0.032,
        vol: 0.12,
        out,
      });
    hiss(noise, t + at, len, 0.05, out, ['bandpass', 2600]);
  }
};
/** A large one, struck once by somebody who meant it. */
export const gong: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.06, 0.18, out, ['bandpass', 700]);
  for (const [hz, vol, len] of [
    [98, 0.24, 4.2],
    [147.5, 0.12, 3.4],
    [223, 0.09, 2.6],
    [311, 0.06, 1.9],
    [468, 0.035, 1.2],
  ]) {
    tone({ wave: 'sine', from: hz * 1.015, to: hz, t, len, vol, out });
    tone({ wave: 'sine', from: hz * 1.024, to: hz * 1.009, t: t + 0.02, len, vol: vol * 0.7, out });
  }
};
/** One bar on the big drum, and on the little ones beside it. */
export const drums: Sound = ({ t, out, tone, hiss, crunch, noise }) => {
  for (const [at, big] of [
    [0, 1],
    [0.4, 0],
    [0.6, 0],
    [0.8, 1],
    [1.2, 1],
    [1.4, 0],
    [1.6, 1],
    [2, 0],
    [2.2, 0],
    [2.4, 1],
    [2.7, 1],
    [2.95, 0],
  ]) {
    if (big) {
      tone({ wave: 'sine', from: 118, to: 52, t: t + at, len: 0.24, vol: 0.3, out });
      hiss(crunch, t + at, 0.05, 0.12, out, ['lowpass', 700]);
    } else {
      tone({ wave: 'triangle', from: 330, to: 210, t: t + at, len: 0.07, vol: 0.09, out });
      hiss(noise, t + at, 0.03, 0.07, out, ['bandpass', 1900]);
    }
  }
};
/** A paper dragon, or whoever is under it. */
export const roar: Sound = ({ t, out, tone, hiss, crunch }) => {
  for (let i = 0; i < 20; i++) {
    const hz = 92 + 58 * Math.sin((i / 19) * Math.PI) + (i % 2) * 14;
    tone({ wave: 'sawtooth', from: hz * 1.1, to: hz * 0.92, t: t + i * 0.05, len: 0.055, vol: 0.13, out });
  }
  hiss(crunch, t, 1, 0.3, out, ['bandpass', 640]);
};
/** A colander, with somebody in it. */
export const clank: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.02, 0.16, out, ['highpass', 2200]);
  for (const [hz, vol] of [
    [640, 0.12],
    [1013, 0.08],
    [1702, 0.05],
    [2390, 0.03],
  ])
    tone({ wave: 'sine', from: hz, to: hz * 0.985, t, len: 0.55, vol, out });
};
/** A shelf of snow, letting go. */
export const flump: Sound = ({ t, out, hiss, crunch }) => {
  hiss(crunch, t, 0.35, 0.16, out, ['lowpass', 900]);
  hiss(crunch, t + 0.3, 0.16, 0.3, out, ['lowpass', 380]);
};
