// What treasure hunts sound like: paper, a pencil, a spade going in, and everything that comes up. All made here, out
// of what the toys and animals are made of.
import type { Sound } from '../../../engine/sounds.ts';
import { swell } from '../swell.ts';
import {
  boing,
  chirp,
  clunk,
  crash,
  creak,
  deluge,
  fanfare,
  fizz,
  grind,
  grumble,
  gush,
  knock,
  note,
  patter,
  poof,
  pop,
  rumble,
  rustle,
  stone,
  thud,
  tin,
  winding,
  wood,
} from '../toys/sounds.ts';
import { between, call, roar } from '../wildlife/sounds.ts';
import type { FindId } from './finds.ts';

type Kit = Parameters<Sound>[0];
const late = (k: Kit, by: number): Kit => ({ ...k, t: k.t + by });
/** A few notes, by how long after the first and which. */
const tune = (
  k: Kit,
  all: readonly (readonly [at: number, i: number, long?: number])[],
  vol: number,
  wave = 'triangle',
) => {
  for (const [at, i, long = 0.3] of all) k.tone({ wave, from: note(i), t: k.t + at, len: long, vol, out: k.out });
};

// ---- Paper
/** A sheet unfolded, and four notes that don't say how they end. */
export const unfold: Sound = k => {
  rustle(k);
  rustle(late(k, 0.16));
  tune(
    late(k, 0.2),
    [
      [0, 5],
      [0.12, 6],
      [0.24, 8],
      [0.42, 7, 0.9],
    ],
    0.13,
  );
  tune(late(k, 0.62), [[0, 2, 0.8]], 0.09, 'sine');
};
/** It is let go of. */
export const flutter: Sound = rustle;
/** A pencil in a hurry: over, back, over, back, and a tick for the cross. */
export const scribble: Sound = k => {
  for (let i = 0, at = 0; i < 10; i++) {
    const long = between(0.05, 0.12);
    k.hiss(k.noise, k.t + at, long, between(0.1, 0.2), k.out, ['bandpass', i % 2 ? 4300 : 3300, i % 2 ? 3300 : 4500]);
    at += long + between(0, 0.03);
  }
  for (const at of [1.1, 1.26]) k.hiss(k.noise, k.t + at, 0.09, 0.34, k.out, ['bandpass', 2900, 1700]);
};
/** Every drop of it. */
export const ran: Sound = k => {
  for (let i = 0; i < 4; i++)
    k.tone({
      wave: 'sine',
      from: note(7 - i * 2) * 0.99,
      to: note(6 - i * 2),
      t: k.t + i * 0.16,
      len: 0.3,
      vol: 0.14,
      out: k.out,
    });
};
/** Six legs on sand, in no order. */
export const scuttle: Sound = k => {
  for (let i = 0; i < 9; i++)
    k.hiss(k.noise, k.t + i * 0.034 + between(0, 0.015), 0.018, between(0.12, 0.3), k.out, [
      'bandpass',
      between(1900, 3600),
      1500,
    ]);
};
/** Glass against whatever it is that the sea has in it. */
export const clink: Sound = k => {
  for (const [at, f] of [
    [0, 2350],
    [0.13, 2710],
  ]) {
    for (const [of, v] of [
      [1, 0.09],
      [2.31, 0.05],
      [3.9, 0.025],
    ])
      k.tone({ wave: 'sine', from: f * of * between(0.99, 1.01), t: k.t + at, len: 0.35, vol: v, out: k.out });
  }
};

// ---- Digging
/** The blade goes in, `deep` spadefuls down: lower every time, and the last meets something that isn't earth. */
export const bite =
  (deep: number): Sound =>
  k => {
    k.hiss(k.crunch, k.t, 0.13, 0.85, k.out, ['bandpass', 1500 - deep * 130, 420]);
    k.hiss(k.noise, k.t, 0.05, 0.4, k.out, ['highpass', 2600, 1900]);
    k.tone({ wave: 'sine', from: 170 - deep * 13, to: 52, t: k.t, len: 0.2, vol: 0.75, out: k.out });
    k.tone({ wave: 'triangle', from: 1240, to: 1150, t: k.t + 0.004, len: 0.09, vol: 0.09, out: k.out });
    if (deep >= 5) {
      knock(late(k, 0.05), 300, 0.6);
      knock(late(k, 0.12), 205, 0.5);
    }
  };
/** Earth landing on earth. */
export const heap: Sound = k => {
  k.hiss(k.crunch, k.t, 0.22, 0.42, k.out, ['lowpass', 900, 220]);
  for (let i = 0; i < 6; i++)
    k.hiss(k.crunch, k.t + 0.05 + i * between(0.03, 0.05), 0.05, between(0.08, 0.2), k.out, [
      'bandpass',
      between(500, 1300),
      400,
    ]);
};

// ---- What comes up
/** Where it says so, how far on into the one before. */
const chord = (k: Kit, from: number, long: number, vol: number) => {
  for (const i of [0, 2, 4]) k.tone({ wave: 'triangle', from: note(from + i), t: k.t, len: long, vol, out: k.out });
};
const oink: Sound = k => {
  call(k, 0, 0.16, 210, 330, 0.5, 1, ['bandpass', 900, 2.5]);
  call(k, 0.2, 0.22, 260, 190, 0.5, 1.1, ['bandpass', 760, 2.5]);
};
const china: Sound = k => {
  k.hiss(k.noise, k.t, 0.08, 0.7, k.out, ['highpass', 3200, 2300]);
  for (let i = 0; i < 9; i++)
    k.tone({
      wave: 'sine',
      from: between(1700, 5200),
      t: k.t + i * between(0.01, 0.03),
      len: between(0.05, 0.2),
      vol: 0.08,
      out: k.out,
    });
};
/** Gold, a great deal of it, for as long as that. */
const gold =
  (n: number): Sound =>
  k => {
    for (let i = 0; i < n; i++) {
      const f = between(2300, 4600);
      const t = k.t + i * between(0.03, 0.05);
      k.tone({ wave: 'sine', from: f, t, len: 0.16, vol: 0.075, out: k.out });
      k.tone({ wave: 'sine', from: f * 1.51, t, len: 0.09, vol: 0.045, out: k.out });
    }
  };
/** He was having such a nice dream. */
const cross: Sound = k => {
  for (let i = 0; i < 9; i++) {
    const f = between(420, 640);
    call(k, i * 0.17 + between(0, 0.03), between(0.08, 0.14), f, f * between(0.7, 1.5), 0.42, 0.7, [
      'bandpass',
      between(1100, 1900),
      1.6,
    ]);
  }
};
const yawn: Sound = k => {
  call(k, 0, 0.85, 88, 61, 0.7, 0.9, ['bandpass', 420, 0.9, 190]);
};
/** Very big, very slow, and a long way down. */
const turnsOver: Sound = k => {
  roar(late(k, 0.1));
  rumble(2.2)(k);
  yawn(late(k, 1.1));
};
const glug: Sound = k => {
  for (let i = 0; i < 12; i++) {
    const f = between(150, 260) * (1 + i * 0.045);
    k.tone({ wave: 'sine', from: f, to: f * 1.9, t: k.t + i * between(0.11, 0.17), len: 0.09, vol: 0.32, out: k.out });
  }
};
const tuning: Sound = k => {
  k.hiss(k.noise, k.t, 0.5, 0.3, k.out, ['bandpass', 1200, 3000]);
  k.tone({ wave: 'sine', from: 600, to: 2500, t: k.t + 0.06, len: 0.3, vol: 0.07, out: k.out });
  k.tone({ wave: 'sine', from: 2300, to: 880, t: k.t + 0.34, len: 0.2, vol: 0.07, out: k.out });
};
const bones: Sound = k => {
  for (let i = 0; i < 8; i++) knock(late(k, i * between(0.05, 0.08)), between(620, 1200), 0.24);
};
const tada: Sound = k => {
  tune(
    k,
    [
      [0, 5, 0.12],
      [0.1, 7, 0.12],
      [0.2, 10, 0.7],
    ],
    0.17,
  );
  chord(late(k, 0.2), 5, 0.7, 0.08);
};
/**
 * A band that has been playing in the dark for sixty years, through a speaker the size of a plum. One phrase, `n` being
 * which.
 */
export const PHRASE = 2.4;
export const dance =
  (n: number): Sound =>
  k => {
    const c = k.out.context;
    const small = c.createBiquadFilter();
    small.type = 'bandpass';
    small.frequency.value = 1300;
    small.Q.value = 0.8;
    small.connect(k.out);
    const q = { ...k, out: small };
    const step = PHRASE / 16;
    const up = [
      [7, 9, 10, 9, 7, 5],
      [8, 10, 11, 10, 8, 7],
      [7, 9, 10, 12, 10, 9],
      [10, 9, 7, 5, 4, 5],
    ][n % 4];
    up.forEach((i, j) =>
      q.tone({
        wave: 'p25',
        from: note(i),
        t: k.t + [0, 3, 4, 6, 9, 12][j] * step,
        len: [0.4, 0.16, 0.24, 0.4, 0.4, 0.55][j],
        vol: 0.26,
        vibrato: true,
        out: small,
      }),
    );
    for (let i = 0; i < 8; i++)
      q.tone({
        wave: 'triangle',
        from: note(i % 2 ? 2 : [0, 0, -2, -1][n % 4]) / (i % 2 ? 1 : 2),
        t: k.t + i * 2 * step,
        len: 0.15,
        vol: 0.4,
        out: small,
      });
    q.hiss(k.noise, k.t, PHRASE, 0.05, small);
  };
/** Water that isn't going to stop, a piece of it. */
export const SPOUT = 1;
export const spout: Sound = k => {
  const out = swell(k, 1, SPOUT);
  k.hiss(k.noise, k.t, SPOUT * 3, 0.5, out, ['bandpass', 1500, 1100]);
  k.hiss(k.crunch, k.t, SPOUT * 3, 0.6, out, ['lowpass', 520, 380]);
};
/** From somewhere about knee height. */
export const peep: Sound = k => {
  const f = between(1500, 1900);
  call(k, 0, 0.09, f, f * 1.5, 0.3, 0.05, ['bandpass', 2600, 0.8], 'triangle');
  if (Math.random() < 0.6) call(k, 0.13, 0.13, f * 1.3, f * 0.85, 0.3, 0.05, ['bandpass', 2400, 0.8], 'triangle');
};
/** It has gone the last of the way. */
export const ends: Sound = k => {
  gush(0.5, 0.5)(k);
  for (let i = 0; i < 3; i++) knock(late(k, 0.4 + i * 0.16), 150, 0.4);
};

/**
 * What is heard of each as it comes up: at which second, what, and how loud. The last of each says whether that went
 * well.
 */
export const HEARD: Record<FindId, readonly (readonly [at: number, sound: Sound, loud?: number])[]> = {
  savings: [
    [0.1, oink],
    [0.62, tin, 0.6],
    [1, china],
    [1.05, gold(24)],
    [1.2, fanfare(true)],
  ],
  trunk: [
    [0.1, thud],
    [0.85, creak],
    [1.15, tin, 0.7],
    [1.4, fanfare()],
  ],
  crate: [
    [0.1, wood],
    [0.8, crash],
    [0.95, poof],
    [1.2, fanfare()],
  ],
  capsule: [
    [0.15, grind(0.6)],
    [0.7, winding(0.35)],
    [0.95, fizz(1.2)],
    [1.05, pop],
    [1.35, fanfare()],
    [1.75, tin],
  ],
  boot: [
    [0.1, thud],
    [0.75, grumble],
    [1.9, fanfare()],
  ],
  mole: [
    [0.05, heap],
    [0.3, heap],
    [0.62, pop],
    [0.75, cross],
    [2.2, grumble, 0.8],
    [2.4, fanfare()],
  ],
  main: [
    [0.02, tin],
    [0.25, fizz(0.5)],
    [0.74, deluge, 0.7],
    [1.9, fanfare()],
  ],
  toe: [
    [0, turnsOver, 1.2],
    [2.3, fanfare()],
  ],
  gnome: [
    [0.1, stone],
    [0.6, tada],
    [1.1, fanfare()],
  ],
  plug: [
    [0.2, pop, 1.2],
    [0.45, glug],
    [0.6, gush(3, 0.5), 0.7],
    [1.7, fanfare()],
    [2.1, glug, 0.8],
  ],
  egg: [
    [0.6, wood, 0.5],
    [0.9, wood, 0.6],
    [1.25, china, 0.6],
    [1.75, china],
    [1.95, peep],
    [2.3, fanfare()],
  ],
  jack: [
    [0.05, wood],
    [0.35, winding(0.8)],
    [1.15, boing],
    [1.2, tada],
    [1.35, patter(12, 1300)],
  ],
  wireless: [
    [0.1, clunk],
    [0.6, tuning],
    [2, fanfare()],
  ],
  hand: [
    [0.1, bones],
    [0.9, bones, 0.7],
    [2, fanfare()],
    [3.15, chirp(2), 0.5],
  ],
  spade: [
    [0.05, stone],
    [0.4, tin, 0.7],
    [
      0.9,
      (k =>
        tune(
          k,
          [
            [0, 4],
            [0.24, 3],
            [0.48, 2, 0.6],
          ],
          0.15,
        )) as Sound,
    ],
    [1.5, fanfare()],
  ],
  tube: [
    [0.1, tin, 0.7],
    [0.8, winding(0.3)],
    [1.12, pop],
    [
      1.35,
      (k =>
        tune(
          k,
          [
            [0, 5],
            [0.12, 6],
            [0.24, 8],
            [0.36, 10, 0.9],
          ],
          0.15,
        )) as Sound,
    ],
  ],
  hoard: [
    [0, rumble(1), 0.7],
    [0.15, thud],
    [1, creak],
    [1.1, gold(46)],
    [1.3, fanfare(true), 1.2],
  ],
};
