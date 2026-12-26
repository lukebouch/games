// What the toys sound like. All made here, and whatever has a pitch keeps to one scale in the key of the song
// Splashdown plays, so that bells, chimes and a piano going off together still sound like music.
import type { Sound } from '../../../engine/sounds.ts';
import { keynote } from '../sound/music.ts';

type Kit = Parameters<Sound>[0];
const between = (low: number, high: number) => low + Math.random() * (high - low);
/**
 * The five notes of a pentatonic scale on the song's keynote, counted up from the one near middle C. No two of them
 * clash.
 */
const STEPS = [0, 2, 4, 7, 9];
export const note = (i: number) =>
  440 * 2 ** ((keynote() + 12 + STEPS[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5) - 69) / 12);
/**
 * The same sounds through a gain of its own, that goes from silence to each of these by its second from the start, and
 * through a filter if there is one.
 */
function shaped(
  k: Kit,
  gains: readonly (readonly [at: number, gain: number])[],
  filter?: readonly [type: BiquadFilterType, hz: number, q?: number, to?: number],
): Kit {
  const c = k.out.context;
  const out = c.createGain();
  const end = k.t + gains[gains.length - 1][0];
  out.gain.setValueAtTime(0, k.t);
  for (const [at, gain] of gains) out.gain.linearRampToValueAtTime(gain, k.t + at);
  if (filter) {
    const f = c.createBiquadFilter();
    f.type = filter[0];
    f.frequency.setValueAtTime(filter[1], k.t);
    f.Q.value = filter[2] ?? 0.7;
    if (filter[3]) f.frequency.exponentialRampToValueAtTime(filter[3], end);
    out.connect(f).connect(k.out);
  } else {
    out.connect(k.out);
  }
  return { ...k, out };
}
/** Up and down between two gains, `n` times over, for a rasp or a trill. */
const shake = (n: number, at: number, each: number, low: number, high: number, end: number): [number, number][] => [
  ...Array.from({ length: n }, (_, i): [number, number] => [at + i * each, i % 2 ? low : high]),
  [end, 0],
];
/** The same a moment later. */
const late = (k: Kit, by: number): Kit => ({ ...k, t: k.t + by });
/** One sound after another: each starts at its second. */
export const after =
  (...all: readonly (readonly [at: number, s: Sound])[]): Sound =>
  k => {
    for (const [at, s] of all) s(late(k, at));
  };

// ---- Things that ring
/**
 * Cast bronze: a hum an octave down, the note, its minor third, fifth and octave, and hard partials that die at once.
 * `f` in hertz, `long` in seconds.
 */
function cast({ t, out, tone, hiss, noise }: Kit, f: number, vol: number, long: number) {
  for (const [of, v, l, beat] of [
    [0.5, 0.2, 1, 1.003],
    [1, 0.3, 0.8, 1.0015],
    [1.189, 0.14, 0.55, 0],
    [1.5, 0.08, 0.4, 0],
    [2.003, 0.19, 0.48, 1.0012],
    [2.68, 0.06, 0.2, 0],
    [3.02, 0.07, 0.17, 0],
    [4.16, 0.05, 0.1, 0],
  ]) {
    tone({ wave: 'sine', from: f * of, t, len: long * l, vol: vol * v, out });
    if (beat) tone({ wave: 'sine', from: f * of * beat, t, len: long * l * 0.9, vol: vol * v * 0.6, out });
  }
  hiss(noise, t, 0.05, vol * 0.2, out, ['bandpass', 3400, 1800]);
}
export const bell =
  (i: number): Sound =>
  k => {
    cast(k, note(i), 1, 3.6);
    cast(late(k, 0.62), note(i), 0.55, 3);
  };
/** A big one swells after it is struck, as the shimmer builds. */
export const gong: Sound = k => {
  const f = note(-5) * 0.75;
  const { t, out, tone, hiss, noise, crunch } = k;
  for (const [of, v, l] of [
    [1, 0.5, 6],
    [1.007, 0.35, 6],
    [1.48, 0.28, 4.5],
    [2.02, 0.25, 4],
    [2.51, 0.16, 3.4],
    [2.9, 0.12, 2.6],
  ])
    tone({ wave: 'sine', from: f * of * 1.02, to: f * of, t, len: l, vol: v, out });
  hiss(crunch, t, 0.3, 0.6, out, ['lowpass', 500, 120]);
  const wash = shaped(
    k,
    [
      [0.05, 0.05],
      [0.55, 0.3],
      [1.4, 0.18],
      [4, 0],
    ],
    ['bandpass', 1500, 0.5, 700],
  );
  hiss(noise, t, 4.6, 0.5, wash.out);
  for (let i = 0; i < 9; i++)
    tone({
      wave: 'sine',
      from: f * (3.3 + i * 0.77 + between(0, 0.2)),
      t: t + 0.05,
      len: 2.6 - i * 0.16,
      vol: 0.035,
      out: wash.out,
    });
};
/** A long brass tube on a string. */
export const chime =
  (i: number): Sound =>
  ({ t, out, tone, hiss, noise }) => {
    const f = note(i) * 2;
    for (const [of, v, l] of [
      [1, 0.3, 2.8],
      [1.003, 0.16, 2.6],
      [2.76, 0.12, 1.2],
      [5.4, 0.05, 0.4],
    ])
      tone({ wave: 'sine', from: f * of, t, len: l, vol: v, out });
    hiss(noise, t, 0.02, 0.1, out, ['bandpass', 5200, 2400]);
  };
/** An upright that has stood out in the rain: two strings a little apart. */
export const key =
  (i: number): Sound =>
  ({ t, out, tone, hiss, noise }) => {
    const f = note(i);
    for (const off of [1, 1.008]) tone({ wave: 'triangle', from: f * off, t, len: 1.3, vol: 0.3, out });
    tone({ wave: 'p25', from: f * 2.003, t, len: 0.4, vol: 0.08, out });
    tone({ wave: 'sine', from: f / 2, t, len: 0.9, vol: 0.12, out });
    hiss(noise, t, 0.02, 0.2, out, ['bandpass', 2400, 1200]);
  };
/** Something hollow with a skin on it. */
export const tub =
  (i: number): Sound =>
  ({ t, out, tone, hiss, crunch }) => {
    const f = note(i) / 2;
    tone({ wave: 'sine', from: f * 1.7, to: f, t, len: 0.42, vol: 0.6, out });
    tone({ wave: 'triangle', from: f * 2.9, to: f * 2.2, t, len: 0.09, vol: 0.2, out });
    hiss(crunch, t, 0.05, 0.24, out, ['lowpass', 1500, 400]);
  };

// ---- Tunes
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
/**
 * The records in the jukebox, about nine seconds each: a surf twang, a slow waltz, a boogie and something for the
 * seaside.
 */
const RECORDS: readonly Sound[] = [
  k => {
    const q = 0.19;
    play(
      k,
      [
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
      ],
      q,
      twang,
    );
    for (let i = 0; i < 46; i++) {
      if (i % 4 === 0) thump(late(k, i * q));
      if (i % 4 === 2) snap(late(k, i * q));
      tss(late(k, i * q));
    }
    play(
      k,
      [0, 0, 0, 0, -2, -2, 0, 0, 0, 0, -1].map((s, i) => [i * 4, s - 5, 3] as const),
      q,
      organ,
    );
  },
  k => {
    const q = 0.24;
    play(
      k,
      [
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
      ],
      q,
      pluck,
    );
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
        q,
        pluck,
      );
    }
  },
  k => {
    const q = 0.17;
    for (let i = 0; i < 48; i++) {
      const root = [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 0][Math.floor(i / 4)] - 5;
      play(k, [[i, root + [0, 2, 3, 4][i % 4], 0.8]], q, twang);
      if (i % 4 === 0) thump(late(k, i * q));
      if (i % 4 === 2) snap(late(k, i * q));
    }
    play(
      k,
      [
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
      ],
      q,
      organ,
    );
  },
  k => {
    const q = 0.2;
    play(
      k,
      [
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
      ],
      q,
      organ,
    );
    for (let i = 0; i < 44; i += 2) {
      play(k, [[i, i % 4 ? 2 : -5]], q, pluck);
      if (i % 4) snap(late(k, i * q));
      else thump(late(k, i * q));
    }
  },
];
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
/** Up the scale and home, for something well done. `big` for the best. */
export const fanfare =
  (big = false): Sound =>
  k => {
    play(
      k,
      big
        ? [
            [0, 5],
            [1, 7],
            [2, 8],
            [3, 10],
            [4, 9],
            [5, 10],
            [6, 12, 5],
            [6, 10, 5],
            [6, 7, 5],
          ]
        : [
            [0, 5],
            [1, 7],
            [2, 8],
            [3, 10, 3],
          ],
      big ? 0.13 : 0.1,
      (q, f, l) => {
        twang(q, f, l);
        pluck(q, f, l);
      },
    );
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

// ---- Knocks, creaks and bangs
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

// ---- Water, air and fire
/** Water rushing out for that long. */
export const gush =
  (long: number, hard = 1): Sound =>
  k => {
    const s = shaped(k, [
      [0.12, 26 * hard],
      [long * 0.7, 22 * hard],
      [long, 0],
    ]);
    k.hiss(k.noise, k.t, long + 1, 0.008, s.out, ['bandpass', 1500, 1100]);
    k.hiss(k.crunch, k.t, long + 1, 0.007, s.out, ['lowpass', 480, 300]);
    for (let at = 0.2; at < long; at += between(0.09, 0.2)) {
      const f = between(300, 700);
      k.tone({ wave: 'sine', from: f, to: f * 1.6, t: k.t + at, len: 0.06, vol: 0.05 * hard, out: k.out });
    }
  };
/** All of it at once. */
export const deluge: Sound = k => {
  thud(k);
  const s = shaped(k, [
    [0.06, 1],
    [0.7, 0.8],
    [2.6, 0],
  ]);
  k.hiss(k.noise, k.t, 3.2, 0.8, s.out, ['lowpass', 2600, 500]);
  k.hiss(k.crunch, k.t, 2.6, 0.7, s.out, ['lowpass', 500, 140]);
};
export const steam: Sound = k => {
  const s = shaped(k, [
    [0.5, 0.05],
    [1.6, 0.22],
    [3.4, 0.2],
    [4, 0],
  ]);
  for (const up of [1, 1.26, 1.006])
    k.tone({
      wave: 'sine',
      from: 900 * up,
      to: 1480 * up,
      t: k.t,
      len: 4,
      vol: 0.3,
      hold: true,
      vibrato: true,
      out: s.out,
    });
  k.hiss(k.noise, k.t, 5, 0.2, s.out, ['bandpass', 3000, 4200]);
};
export const fizz =
  (long: number): Sound =>
  k => {
    const s = shaped(
      k,
      [
        [0.05, 1],
        [long - 0.1, 1.1],
        [long, 0],
      ],
      ['highpass', 2400],
    );
    for (let at = 0; at < long; at += 0.045) k.hiss(k.noise, k.t + at, 0.05, between(0.08, 0.32), s.out);
  };
/** A rocket away, and its burst high over everyone, `size` from 0 to 1. */
export const whoosh: Sound = ({ t, out, tone, hiss, noise }) => {
  hiss(noise, t, 0.9, 0.3, out, ['bandpass', 700, 3400]);
  tone({ wave: 'sine', from: 420, to: 1900, t: t + 0.05, len: 0.95, vol: 0.09, vibrato: true, hold: true, out });
};
export const bang =
  (size = 0.5): Sound =>
  k => {
    const { t, out, tone, hiss, noise, crunch } = k;
    tone({ wave: 'sine', from: 150 - 60 * size, to: 32, t, len: 0.6, vol: 0.7, out });
    hiss(crunch, t, 0.6 + size * 0.4, 0.6, out, ['lowpass', 1500, 120]);
    hiss(noise, t, 0.05, 0.4, out, ['highpass', 1500]);
    if (size > 0.4) {
      for (let i = 0; i < 16; i++) hiss(noise, t + 0.3 + i * between(0.03, 0.07), 0.04, 0.12, out, ['highpass', 3200]);
    }
  };
export const foghorn: Sound = k => {
  const s = shaped(
    k,
    [
      [0.25, 0.8],
      [2, 0.75],
      [2.5, 0],
    ],
    ['lowpass', 520, 1],
  );
  for (const [of, v] of [
    [1, 0.5],
    [1.498, 0.3],
    [2.002, 0.2],
    [0.5, 0.3],
  ])
    k.tone({
      wave: 'sawtooth',
      from: 73.4 * of * 0.985,
      to: 73.4 * of,
      t: k.t,
      len: 2.5,
      vol: v,
      hold: true,
      out: s.out,
    });
};
export const ping: Sound = ({ t, out, tone }) => {
  for (let i = 0; i < 4; i++) {
    tone({ wave: 'sine', from: 1320, to: 1290, t: t + i * 0.9, len: 0.75, vol: 0.2, out });
    tone({ wave: 'sine', from: 1320, t: t + i * 0.9 + 0.3, len: 0.5, vol: 0.06, out });
  }
};
/** Nothing on. */
export const snow =
  (long = 0.5): Sound =>
  ({ t, out, hiss, noise }) => {
    for (let at = 0; at < long; at += 0.1) hiss(noise, t + at, 0.14, 0.16, out, ['bandpass', 2600, 2200]);
  };

// ---- Voices
/** One syllable: a buzz through a mouth that goes from one vowel to another. */
function say(k: Kit, f: number, to: number, long: number, vol: number, from = 500, open = 1000) {
  const s = shaped(
    k,
    [
      [0.025, 1.5],
      [long * 0.7, 1.2],
      [long, 0],
    ],
    ['bandpass', from, 2.4, open],
  );
  k.tone({ wave: 'sawtooth', from: f, to, t: k.t, len: long, vol, hold: true, out: s.out });
  k.tone({ wave: 'p25', from: f * 1.005, to: to * 1.005, t: k.t, len: long, vol: vol * 0.7, hold: true, out: s.out });
}
export const giggle: Sound = k => {
  const f = between(430, 560);
  for (let i = 0; i < 6; i++)
    say(late(k, i * 0.105), f * (1 + (i % 2) * 0.12 - i * 0.03), f * 0.9, 0.075, 0.4 * (1 - i / 9), 900, 1900);
};
/** Somebody is in there. */
export const oi: Sound = k => {
  say(k, 150, 210, 0.16, 0.7, 420, 700);
  say(late(k, 0.17), 205, 120, 0.3, 0.7, 700, 1700);
};
export const grumble: Sound = k => {
  for (let i = 0; i < 6; i++)
    say(
      late(k, i * 0.15 + between(0, 0.04)),
      between(105, 150),
      between(90, 125),
      between(0.09, 0.15),
      0.5,
      between(300, 480),
      between(420, 900),
    );
};
/** Whoever is at the other end of the line. */
export const gibber: Sound = k => {
  const s = shaped(
    k,
    [
      [0.01, 1],
      [1.7, 1],
      [1.8, 0],
    ],
    ['bandpass', 1500, 1.2],
  );
  for (let i = 0; i < 11; i++)
    say(
      { ...late(k, i * 0.15), out: s.out },
      between(230, 420),
      between(210, 400),
      between(0.07, 0.13),
      0.7,
      between(500, 900),
      between(900, 2200),
    );
};
export const squawk: Sound = k => {
  say(k, 720, 1150, 0.12, 0.5, 1400, 2600);
  say(late(k, 0.16), 980, 560, 0.24, 0.5, 2400, 1200);
};
export const yelp: Sound = k => {
  say(k, 520, 900, 0.1, 0.5, 900, 1800);
  say(late(k, 0.1), 900, 420, 0.22, 0.5, 1800, 900);
};
export const croak: Sound = k => {
  for (const at of [0, 0.34]) {
    const s = shaped(late(k, at), shake(10, 0.012, 0.022, 0.3, 1.6, 0.26), ['bandpass', 520, 2]);
    k.tone({ wave: 'sawtooth', from: 98, to: 118, t: k.t + at, len: 0.25, vol: 0.6, hold: true, out: s.out });
  }
};
export const cuckoo: Sound = ({ t, out, tone, hiss, noise }) => {
  for (const [at, i, l] of [
    [0, 7, 0.2],
    [0.27, 5, 0.34],
  ]) {
    const f = note(i) * 1.5;
    tone({ wave: 'sine', from: f * 0.98, to: f, t: t + at, len: l, vol: 0.4, hold: true, out });
    tone({ wave: 'triangle', from: f, t: t + at, len: l, vol: 0.08, hold: true, out });
    hiss(noise, t + at, l, 0.03, out, ['bandpass', f * 2, f]);
  }
};
/** A small bird on one note. */
export const chirp =
  (i: number): Sound =>
  ({ t, out, tone }) => {
    const f = note(i) * 4;
    tone({ wave: 'sine', from: f * 0.9, to: f, t, len: 0.06, vol: 0.2, out });
    tone({ wave: 'sine', from: f, t: t + 0.05, len: 0.26, vol: 0.24, vibrato: true, hold: true, out });
  };
/** A swarm, up and down in pitch as it goes about somebody's head. */
export const bees =
  (long: number): Sound =>
  k => {
    const s = shaped(
      k,
      [
        [0.3, 1],
        [long * 0.8, 0.9],
        [long, 0],
      ],
      ['bandpass', 900, 0.7],
    );
    for (const [f, g] of [
      [196, 0.16],
      [208, 0.13],
      [231, 0.1],
    ]) {
      for (let at = 0, up = true; at < long; at += 0.31, up = !up)
        k.tone({
          wave: 'sawtooth',
          from: f * (up ? 0.94 : 1.1),
          to: f * (up ? 1.1 : 0.94),
          t: k.t + at,
          len: 0.33,
          vol: g,
          hold: true,
          out: s.out,
        });
    }
  };
export const ringing: Sound = k => {
  for (const at of [0, 0.42]) {
    const s = shaped(late(k, at), shake(14, 0.01, 0.024, 0.25, 1, 0.36));
    for (const f of [1180, 1480])
      k.tone({ wave: 'sine', from: f, t: k.t + at, len: 0.36, vol: 0.18, hold: true, out: s.out });
  }
};
export const honk: Sound = ({ t, out, tone }) => {
  for (const [at, l] of [
    [0, 0.12],
    [0.2, 0.34],
  ]) {
    for (const f of [349, 440]) tone({ wave: 'sawtooth', from: f, t: t + at, len: l, vol: 0.11, hold: true, out });
  }
};
/** Air going out of something, rudely, and being blown back in. */
export const deflate: Sound = k => {
  const s = shaped(
    k,
    [
      [0.03, 1],
      [0.9, 0.7],
      [1.15, 0],
    ],
    ['bandpass', 760, 1.2, 320],
  );
  k.tone({ wave: 'sawtooth', from: 170, to: 62, t: k.t, len: 1.15, vol: 0.5, hold: true, vibrato: true, out: s.out });
  k.hiss(k.noise, k.t, 1.2, 0.2, k.out, ['bandpass', 1300, 500]);
};
export const inflate: Sound = k => {
  const s = shaped(
    k,
    [
      [0.8, 0.5],
      [1, 0],
    ],
    ['lowpass', 900, 1, 1800],
  );
  k.hiss(k.noise, k.t, 2, 0.5, s.out, ['bandpass', 400, 1500]);
};
