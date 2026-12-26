import type { Sound } from '../../../engine/sounds.ts';
import type { Visitor } from './models/parts.ts';

const between = (low: number, high: number) => low + Math.random() * (high - low);
/** What a painted thing answers with. */
export const ANSWERS: Record<NonNullable<Visitor['answers']>[number]['sound'], Sound> = {
  /** Up goes the puck with a slide whistle, and rings the bell. */
  bell: ({ t, out, tone }) => {
    tone({ wave: 'sine', from: 320, to: 1500, t, len: 0.42, vol: 0.12, out, hold: true });
    for (const [k, vol, len] of [
      [1, 0.26, 1.7],
      [2.76, 0.12, 1],
      [5.4, 0.06, 0.5],
    ]) {
      tone({ wave: 'sine', from: 1180 * k, t: t + 0.44, len, vol, out });
      tone({ wave: 'sine', from: 1186 * k, t: t + 0.44, len, vol: vol * 0.6, out });
    }
  },
  /** A big soft bang, and paper all over the place. */
  boom: ({ t, out, tone, hiss, noise, crunch }) => {
    tone({ wave: 'sine', from: 170, to: 34, t, len: 0.6, vol: 0.6, out });
    hiss(crunch, t, 0.5, 0.5, out, ['lowpass', 1500, 140]);
    for (let i = 0; i < 12; i++) hiss(noise, t + 0.2 + i * 0.07, 0.05, 0.09, out, ['highpass', between(2500, 5000)]);
    [523, 659, 784, 1047].forEach((hz, i) =>
      tone({ wave: 'square', from: hz, t: t + 0.32 + i * 0.09, len: i > 2 ? 0.4 : 0.1, vol: 0.05, out }),
    );
  },
  /** Rubber, being trodden on. */
  squeak: ({ t, out, tone, hiss, crunch }) => {
    hiss(crunch, t, 0.12, 0.3, out, ['lowpass', 900, 200]);
    const hz = between(420, 560);
    tone({ wave: 'triangle', from: hz, to: hz * 2.1, t: t + 0.03, len: 0.2, vol: 0.2, out, hold: true });
    tone({ wave: 'triangle', from: hz * 2, to: hz * 0.8, t: t + 0.26, len: 0.3, vol: 0.16, out, hold: true });
  },
  horn: ({ t, out, tone }) => {
    for (const [at, len] of [
      [0, 0.16],
      [0.24, 0.5],
    ]) {
      for (const hz of [349, 440, 523])
        tone({ wave: 'sawtooth', from: hz, t: t + at, len, vol: 0.075, out, hold: true });
    }
  },
  clang: ({ t, out, tone, hiss, noise }) => {
    hiss(noise, t, 0.05, 0.4, out, ['highpass', 1800]);
    for (const [hz, vol, len] of [
      [410, 0.24, 1],
      [1043, 0.15, 0.8],
      [1712, 0.1, 0.6],
      [2540, 0.06, 0.4],
    ])
      tone({ wave: 'triangle', from: hz * between(0.98, 1.02), t, len, vol, out });
  },
  /** Sixty-six million years of being cross. */
  roar: ({ t, out, tone, hiss, crunch, noise }) => {
    hiss(crunch, t, 1.5, 0.6, out, ['bandpass', 520, 130]);
    hiss(noise, t, 0.05, 0.5, out, ['highpass', 1500]);
    for (let i = 0; i < 16; i++) {
      const u = i / 16;
      const hz = 95 + 70 * Math.sin(u * Math.PI) + (i % 2) * 14;
      tone({
        wave: 'sawtooth',
        from: hz,
        to: hz * 0.9,
        t: t + 0.08 + i * 0.08,
        len: 0.085,
        vol: 0.2 * Math.sin(Math.PI * (u * 0.85 + 0.12)),
        out,
        hold: true,
      });
    }
  },
  woof: ({ t, out, tone, hiss, noise }) => {
    for (const at of [0, 0.22]) {
      tone({ wave: 'sawtooth', from: 420, to: 190, t: t + at, len: 0.11, vol: 0.2, out });
      tone({ wave: 'triangle', from: 640, to: 260, t: t + at, len: 0.12, vol: 0.2, out });
      hiss(noise, t + at, 0.08, 0.16, out, ['bandpass', 900, 500]);
    }
  },
  /** A burner, full on. */
  whoosh: ({ t, out, tone, hiss, noise, crunch }) => {
    hiss(noise, t, 1.5, 0.4, out, ['bandpass', 500, 900]);
    hiss(crunch, t, 1.4, 0.4, out, ['lowpass', 700, 300]);
    tone({ wave: 'sine', from: 70, to: 90, t, len: 1.3, vol: 0.2, out, hold: true });
  },
  /** Every ice-cream van's tune, a little flat. */
  jingle: ({ t, out, tone }) => {
    [659, 523, 587, 392, 392, 587, 659, 523].forEach((hz, i) => {
      const at = t + i * 0.2 + (i > 3 ? 0.2 : 0);
      tone({ wave: 'sine', from: hz * 1.98, t: at, len: 0.5, vol: 0.12, out });
      tone({ wave: 'triangle', from: hz * 4, t: at, len: 0.16, vol: 0.05, out });
    });
  },
  /** Somebody from a long way off, saying hello. */
  chirp: ({ t, out, tone }) => {
    [880, 1320, 990, 1760, 1480].forEach((hz, i) =>
      tone({
        wave: i % 2 ? 'square' : 'sine',
        from: hz,
        to: hz * (i % 2 ? 0.8 : 1.3),
        t: t + i * 0.11,
        len: 0.1,
        vol: 0.09,
        out,
        hold: true,
      }),
    );
  },
};
