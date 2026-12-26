// Knocks, creaks and bangs.
import type { Sound } from '../../../../engine/sounds.ts';
import { between, type Kit, late, note, shaped } from './shape.ts';

export function knock({ t, out, tone, hiss, noise }: Kit, hz: number, vol: number) {
  const f = hz * between(0.92, 1.08);
  tone({ wave: 'triangle', from: f, to: f * 0.54, t, len: 0.08, vol, out });
  hiss(noise, t, 0.04, vol * 0.7, out, ['bandpass', 2600, 800]);
}

export const wood: Sound = k => {
  knock(k, 210, 0.5);
  k.tone({ wave: 'sine', from: 150, to: 88, t: k.t, len: 0.16, vol: 0.32, out: k.out });
};

export const stone: Sound = k => {
  knock(k, 120, 0.5);
  k.hiss(k.crunch, k.t, 0.2, 0.4, k.out, ['lowpass', 900, 200]);
};

/** Stone dragged over stone. */
export const grind =
  (long = 1.2): Sound =>
  k => {
    const s = shaped(
      k,
      [
        [0.08, 0.7],
        [long * 0.8, 0.6],
        [long, 0],
      ],
      ['lowpass', 620, 1, 420],
    );
    for (let at = 0; at < long; at += between(0.05, 0.09)) k.hiss(k.crunch, k.t + at, 0.12, between(0.25, 0.7), s.out);
    k.tone({ wave: 'sawtooth', from: 42, to: 37, t: k.t, len: long, vol: 0.3, out: s.out, hold: true });
  };

export const tin: Sound = k => {
  const f = between(560, 720);
  for (const [of, v] of [
    [1, 0.2],
    [1.48, 0.14],
    [2.63, 0.1],
    [3.9, 0.05],
  ])
    k.tone({ wave: 'triangle', from: f * of, t: k.t, len: 0.22, vol: v, out: k.out });
  k.hiss(k.crunch, k.t, 0.04, 0.3, k.out, ['bandpass', 2000, 900]);
};

export const thud: Sound = ({ t, out, tone, hiss, crunch }) => {
  tone({ wave: 'sine', from: 118, to: 40, t, len: 0.3, vol: 0.6, out });
  hiss(crunch, t, 0.24, 0.42, out, ['lowpass', 700, 130]);
};

export const crash: Sound = k => {
  thud(k);
  for (let i = 0; i < 9; i++) {
    const q = late(k, 0.04 + i * between(0.04, 0.08));
    knock(q, between(180, 900), 0.24 * (1 - i / 11));
  }
  k.hiss(k.crunch, k.t, 0.7, 0.4, k.out, ['lowpass', 2200, 300]);
};

/** Tons of it, from first crack to last pebble. */
export const rumble =
  (long = 3): Sound =>
  k => {
    const s = shaped(
      k,
      [
        [0.2, 0.9],
        [long * 0.6, 1],
        [long, 0],
      ],
      ['lowpass', 300, 0.8],
    );
    k.hiss(k.crunch, k.t, long * 3, 0.9, s.out);
    for (let at = 0.1; at < long; at += between(0.09, 0.22))
      k.tone({ wave: 'sine', from: between(60, 110), to: 34, t: k.t + at, len: 0.3, vol: 0.5, out: s.out });
    for (let at = 0.3; at < long + 0.8; at += between(0.08, 0.2)) knock(late(k, at), between(140, 520), 0.12);
  };

export const creak: Sound = k => {
  const hz = between(60, 84);
  const s = shaped(
    k,
    [
      [0.04, 3.4],
      [0.8, 0],
    ],
    ['bandpass', between(900, 1400), 5],
  );
  k.tone({ wave: 'sawtooth', from: hz, to: hz * 1.8, t: k.t, len: 0.38, vol: 0.4, hold: true, out: s.out });
  k.tone({
    wave: 'sawtooth',
    from: hz * 1.6,
    to: hz * 0.8,
    t: k.t + 0.42,
    len: 0.36,
    vol: 0.3,
    hold: true,
    out: s.out,
  });
};

/** Going round and round, slower and slower, wanting oil. */
export const squeal =
  (turns = 9): Sound =>
  k => {
    let at = 0;
    for (let i = 0; i < turns; i++) {
      const f = 1500 - i * 46;
      k.tone({
        wave: 'sine',
        from: f * 0.86,
        to: f,
        t: k.t + at,
        len: 0.1,
        vol: 0.09 * (1 - i / turns / 1.5),
        out: k.out,
      });
      k.tone({ wave: 'triangle', from: f * 1.5, to: f * 1.3, t: k.t + at + 0.05, len: 0.06, vol: 0.03, out: k.out });
      at += 0.13 + i * 0.045;
    }
  };

export const boing: Sound = ({ t, out, tone }) => {
  for (let i = 0; i < 7; i++)
    tone({
      wave: 'triangle',
      from: 190 + i * 14,
      to: 430 - i * 26,
      t: t + i * 0.085,
      len: 0.1,
      vol: 0.3 * (1 - i / 8),
      out,
    });
  tone({ wave: 'sawtooth', from: 95, to: 260, t, len: 0.5, vol: 0.05, out });
};

export const pop: Sound = ({ t, out, tone, hiss, noise, crunch }) => {
  hiss(crunch, t, 0.07, 0.8, out, ['lowpass', 5200, 900]);
  hiss(noise, t, 0.03, 0.6, out, ['highpass', 1800]);
  tone({ wave: 'sine', from: 620, to: 120, t, len: 0.06, vol: 0.4, out });
};

export const poof: Sound = ({ t, out, hiss, noise, tone }) => {
  hiss(noise, t, 0.34, 0.5, out, ['lowpass', 1500, 240]);
  tone({ wave: 'sine', from: 300, to: 700, t: t + 0.02, len: 0.13, vol: 0.12, out });
};

export const rustle: Sound = ({ t, out, hiss, noise }) => {
  for (let i = 0; i < 5; i++)
    hiss(noise, t + i * 0.05 + between(0, 0.03), between(0.06, 0.14), 0.24 * (1 - i / 7), out, [
      'bandpass',
      between(1800, 3800),
      1100,
    ]);
};

/** Sweets, letters, gum: small things tumbling out. */
export const patter =
  (n = 12, hz = 1100): Sound =>
  k => {
    for (let i = 0; i < n; i++) {
      const f = hz * between(0.7, 1.4);
      k.tone({
        wave: 'triangle',
        from: f,
        to: f * 0.7,
        t: k.t + 0.12 + i * between(0.05, 0.075),
        len: 0.05,
        vol: 0.14 * (1 - i / n / 1.6),
        out: k.out,
      });
    }
  };

/** A machine makes up its mind, and drops one. */
export const vend: Sound = k => {
  const s = shaped(
    k,
    [
      [0.05, 1],
      [0.7, 0.9],
      [0.78, 0],
    ],
    ['lowpass', 700],
  );
  k.tone({ wave: 'sawtooth', from: 58, to: 74, t: k.t, len: 0.76, vol: 0.4, hold: true, out: s.out });
  k.tone({ wave: 'sine', from: note(7), t: k.t, len: 0.09, vol: 0.14, out: k.out });
  knock(late(k, 0.74), 330, 0.3);
  tin(late(k, 0.86));
  knock(late(k, 0.98), 180, 0.4);
};

export const nope: Sound = ({ t, out, tone }) => {
  for (const at of [0, 0.2]) {
    for (const f of [98, 104]) tone({ wave: 'sawtooth', from: f, t: t + at, len: 0.15, vol: 0.15, hold: true, out });
  }
};

export const ding =
  (i = 7): Sound =>
  ({ t, out, tone }) => {
    const f = note(i) * 2;
    tone({ wave: 'sine', from: f, t, len: 0.7, vol: 0.24, out });
    tone({ wave: 'sine', from: f * 2.71, t, len: 0.2, vol: 0.08, out });
  };

export const tick: Sound = k => knock(k, 1500, 0.14);

/** Buttons, valves and switches. */
export const clunk: Sound = k => {
  knock(k, 240, 0.34);
  knock(late(k, 0.07), 130, 0.4);
};

/** Cogs winding up. */
export const winding =
  (long = 1): Sound =>
  k => {
    for (let at = 0, gap = 0.12; at < long; at += gap, gap *= 0.93) {
      k.tone({ wave: 'triangle', from: 1240 + at * 500, to: 640, t: k.t + at, len: 0.027, vol: 0.13, out: k.out });
      k.hiss(k.noise, k.t + at, 0.02, 0.1, k.out, ['bandpass', 2650, 1400]);
    }
  };
