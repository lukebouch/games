// Toys that play a tune: the records in the jukebox, and a fanfare or the opposite of one.
import type { Sound } from '../../../../engine/sounds.ts';
import { knock } from './knocks.ts';
import { type Kit, late, note, shaped } from './shape.ts';

/** `at` in quavers, then the step of the scale. */
type Line = readonly (readonly [at: number, step: number, long?: number])[];

function play(k: Kit, line: Line, quaver: number, voice: (k: Kit, f: number, long: number) => void) {
  for (const [at, i, long] of line) voice(late(k, at * quaver), note(i), (long ?? 1) * quaver);
}

const twang = ({ t, out, tone }: Kit, f: number, long: number) => {
  tone({ wave: 'sawtooth', from: f * 1.012, to: f, t, len: Math.max(0.2, long * 1.4), vol: 0.09, out });
  tone({ wave: 'triangle', from: f, t, len: Math.max(0.3, long * 1.8), vol: 0.17, out });
};

const pluck = ({ t, out, tone }: Kit, f: number, long: number) => {
  tone({ wave: 'sine', from: f * 2, t, len: 0.9, vol: 0.2, out });
  tone({ wave: 'sine', from: f * 6.1, t, len: 0.16, vol: 0.05, out });
};

const organ = ({ t, out, tone }: Kit, f: number, long: number) => {
  for (const [of, v] of [
    [1, 0.12],
    [2, 0.07],
    [3, 0.03],
  ])
    tone({ wave: 'sine', from: f * of, t, len: long, vol: v, out, hold: true, vibrato: true });
};

const thump = ({ t, out, tone }: Kit) => tone({ wave: 'sine', from: 130, to: 46, t, len: 0.16, vol: 0.4, out });

const snap = ({ t, out, hiss, noise, crunch }: Kit) => {
  hiss(noise, t, 0.11, 0.2, out, ['bandpass', 1900, 1100]);
  hiss(crunch, t, 0.06, 0.14, out, ['lowpass', 1600, 500]);
};

const tss = ({ t, out, hiss, noise }: Kit) => hiss(noise, t, 0.04, 0.07, out, ['highpass', 7000]);

/** The tunes on the records, in quavers and steps of the scale. */
const SURF: Line = [
  [0, 5],
  [1, 5],
  [2, 7],
  [3, 8],
  [4, 7],
  [6, 5],
  [8, 4],
  [9, 4],
  [10, 5],
  [11, 7],
  [12, 5, 3],
  [16, 5],
  [17, 5],
  [18, 7],
  [19, 8],
  [20, 9],
  [22, 8],
  [24, 10],
  [25, 9],
  [26, 8],
  [27, 7],
  [28, 8, 3],
  [32, 5],
  [33, 7],
  [34, 8],
  [36, 10, 2],
  [38, 8],
  [40, 7],
  [42, 5, 4],
];
const WALTZ: Line = [
  [0, 7, 2],
  [2, 8],
  [3, 9, 2],
  [5, 8],
  [6, 7, 2],
  [8, 5],
  [9, 4, 3],
  [12, 5, 2],
  [14, 7],
  [15, 8, 2],
  [17, 7],
  [18, 5, 5],
  [24, 7, 2],
  [26, 8],
  [27, 10, 2],
  [29, 9],
  [30, 8, 2],
  [32, 7],
  [33, 5, 4],
];
const BOOGIE: Line = [
  [4, 7],
  [5, 8],
  [6, 10],
  [7, 8, 2],
  [12, 7],
  [13, 8],
  [14, 10],
  [15, 8, 2],
  [18, 9],
  [19, 8],
  [20, 7],
  [21, 5, 2],
  [28, 7],
  [29, 8],
  [30, 10],
  [31, 12, 2],
  [34, 10],
  [36, 9],
  [38, 8],
  [40, 7],
  [44, 5, 3],
];
const SEASIDE: Line = [
  [0, 4, 2],
  [2, 5, 2],
  [4, 7, 3],
  [7, 5],
  [8, 7, 2],
  [10, 8, 2],
  [12, 9, 4],
  [16, 8, 2],
  [18, 7, 2],
  [20, 8, 3],
  [23, 7],
  [24, 5, 2],
  [26, 4, 2],
  [28, 5, 4],
  [32, 7, 2],
  [34, 8, 2],
  [36, 10, 3],
  [39, 8],
  [40, 7, 2],
  [42, 5, 3],
];
const surf: Sound = k => {
  const quaver = 0.19;
  play(k, SURF, quaver, twang);
  for (let i = 0; i < 46; i++) {
    if (i % 4 === 0) thump(late(k, i * quaver));
    if (i % 4 === 2) snap(late(k, i * quaver));
    tss(late(k, i * quaver));
  }
  play(
    k,
    [0, 0, 0, 0, -2, -2, 0, 0, 0, 0, -1].map((s, i) => [i * 4, s - 5, 3] as const),
    quaver,
    organ,
  );
};
const waltz: Sound = k => {
  const quaver = 0.24;
  play(k, WALTZ, quaver, pluck);
  for (let i = 0; i < 36; i += 3) {
    play(
      k,
      [
        [i, [-5, -3, -4, -5][(i / 3) % 4], 1],
        [i + 1, 0],
        [i + 1, 2],
        [i + 2, 0],
        [i + 2, 2],
      ],
      quaver,
      pluck,
    );
  }
};
const boogie: Sound = k => {
  const quaver = 0.17;
  for (let i = 0; i < 48; i++) {
    const root = [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 0][Math.floor(i / 4)] - 5;
    play(k, [[i, root + [0, 2, 3, 4][i % 4], 0.8]], quaver, twang);
    if (i % 4 === 0) thump(late(k, i * quaver));
    if (i % 4 === 2) snap(late(k, i * quaver));
  }
  play(k, BOOGIE, quaver, organ);
};
const seaside: Sound = k => {
  const quaver = 0.2;
  play(k, SEASIDE, quaver, organ);
  for (let i = 0; i < 44; i += 2) {
    play(k, [[i, i % 4 ? 2 : -5]], quaver, pluck);
    if (i % 4) snap(late(k, i * quaver));
    else thump(late(k, i * quaver));
  }
};
/**
 * The records in the jukebox, about nine seconds each: a surf twang, a slow waltz, a boogie and something for the
 * seaside.
 */
const RECORDS: readonly Sound[] = [surf, waltz, boogie, seaside];
export const record =
  (n: number): Sound =>
  k => {
    knock(k, 420, 0.25);
    const s = shaped(late(k, 0.55), [
      [0.02, 0.85],
      [8.4, 0.85],
      [9.4, 0],
    ]);
    k.hiss(k.noise, k.t + 0.1, 0.5, 0.1, k.out, ['highpass', 3000]);
    RECORDS[n % RECORDS.length](s);
  };

const GREAT: Line = [
  [0, 5],
  [1, 7],
  [2, 8],
  [3, 10],
  [4, 9],
  [5, 10],
  [6, 12, 5],
  [6, 10, 5],
  [6, 7, 5],
];
const WELL: Line = [
  [0, 5],
  [1, 7],
  [2, 8],
  [3, 10, 3],
];
/** Up the scale and home, for something well done. `big` for the best. */
export const fanfare =
  (big = false): Sound =>
  k => {
    play(k, big ? GREAT : WELL, big ? 0.13 : 0.1, (q, f, l) => {
      twang(q, f, l);
      pluck(q, f, l);
    });
  };
export const sorry: Sound = k =>
  play(
    k,
    [
      [0, 3, 2],
      [2, 2, 2],
      [4, 1, 2],
      [6, 0, 5],
    ],
    0.14,
    (q, f, l) =>
      q.tone({ wave: 'sawtooth', from: f, to: f * 0.94, t: q.t, len: l * 1.1, vol: 0.12, out: q.out, hold: true }),
  );
