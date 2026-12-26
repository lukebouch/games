// What is heard once, now and then, each in a few takes so that no two are quite alike.
import { TAU, DT, type Luck, from, tape, filter, lay, sing, bow, along, strike, echo, sum, brook } from './tape.ts';

/** A whistled note: nearly pure, wavering by `shake` of its pitch `rate` times a second. */
const whistle = (long: number, hz: (u: number) => number, shake = 0, rate = 0, over = 0.06) =>
  sing(long, u => hz(u) * (1 + shake * Math.sin(TAU * rate * u * long)), [1, over], bow(0.18));
/** Notes one after another: each [seconds in, its sound, how loud]. */
const phrase = (long: number, notes: readonly (readonly [at: number, x: Float32Array, g?: number])[]) => {
  const x = tape(long);
  for (const [at, n, g] of notes) lay(x, n, at, g ?? 1);
  return x;
};
const FOREST: readonly (readonly [number, number])[] = [
  [0.11, 0.2],
  [0.19, 0.14],
  [0.31, 0.09],
  [0.46, 0.05],
];
/**
 * What a croak comes out of: a mouth that lets through what is around so many hertz, as narrowly as `q` says, and how
 * often a second the buzz shakes and how deeply.
 */
type Throat = { mouth: number; q: number; rough: number; depth: number; loud?: (u: number) => number };
/** Rough, as a throat is: the buzz itself shakes. */
function croak(long: number, hz: (u: number) => number, { mouth, q, rough, depth, loud = bow(0.15) }: Throat) {
  const x = sing(long, hz, [1, 0.95, 0.9, 0.8, 0.72, 0.64, 0.56, 0.5, 0.43, 0.38, 0.32, 0.27], loud);
  for (let i = 0; i < x.length; i++) x[i] *= 1 - depth * (0.5 + 0.5 * Math.sin(TAU * rough * i * DT));
  return sum(x.length, [filter(x, 'band', mouth, q), 1], [filter(x, 'band', mouth * 2.3, q), 0.35]);
}

export const CALL = {
  /** Six small birds of the woods and meadows, a take each. */
  bird(r: Luck, take: number) {
    const f = from(r, 0.95, 1.06);
    switch (take % 6) {
      // Two clear notes, the second lower: a chickadee in spring.
      case 0:
        return echo(
          phrase(1.1, [
            [0, whistle(0.38, along(3950 * f, 3900 * f))],
            [0.45, whistle(0.24, along(3380 * f, 3360 * f)), 0.85],
            [0.71, whistle(0.3, along(3360 * f, 3330 * f)), 0.8],
          ]),
          1.6,
          FOREST,
          3200,
        );
      // A thrush: a flute with a shiver at the end of it.
      case 1:
        return echo(
          phrase(1.3, [
            [0, whistle(0.13, along(2100 * f, 2150 * f))],
            [0.17, whistle(0.22, along(2750 * f, 2720 * f))],
            [0.42, whistle(0.2, along(2350 * f, 2380 * f))],
            [0.64, whistle(0.55, along(3500 * f, 3300 * f), 0.045, 34), 0.5],
          ]),
          2,
          FOREST,
          3200,
        );
      // A robin: up and down in twos and threes, cheerfully.
      case 2:
        return echo(
          phrase(
            2,
            [2500, 2900, 2350, 2800, 2450, 3050, 2600].map(
              (hz, i) =>
                [
                  i * 0.25 + (i > 3 ? 0.18 : 0),
                  whistle(0.19, along(hz * f * 0.92, hz * f * 1.08, hz * f * 0.96)),
                  0.7 + 0.3 * (i % 2),
                ] as const,
            ),
          ),
          2.5,
          FOREST,
          3200,
        );
      // A warbler: thin and quick, and quicker.
      case 3:
        return echo(
          phrase(
            1.5,
            Array.from(
              { length: 11 },
              (_, i) =>
                [
                  i * 0.12 - i * i * 0.0025,
                  whistle(0.075, along((4700 - i * 60) * f, (3900 - i * 40) * f)),
                  0.4 + 0.06 * i,
                ] as const,
            ),
          ),
          1.9,
          FOREST,
          3600,
        );
      // A sparrow: three sweet notes and a buzz.
      case 4:
        return echo(
          phrase(1.7, [
            [0, whistle(0.16, along(3300 * f, 3300 * f))],
            [0.26, whistle(0.16, along(3300 * f, 3320 * f))],
            [0.52, whistle(0.16, along(3300 * f, 3300 * f))],
            [0.8, whistle(0.5, along(4300 * f, 4250 * f), 0.06, 58), 0.55],
            [1.36, whistle(0.12, along(2900 * f, 2600 * f)), 0.7],
          ]),
          2.1,
          FOREST,
          3200,
        );
      // A meadowlark: a slide, a tumble.
      default:
        return echo(
          phrase(1.6, [
            [0, whistle(0.34, along(3100 * f, 2550 * f))],
            [0.4, whistle(0.3, along(3500 * f, 3000 * f))],
            [0.76, whistle(0.1, along(2600 * f, 2900 * f))],
            [0.88, whistle(0.1, along(3100 * f, 2500 * f))],
            [1, whistle(0.3, along(2700 * f, 2050 * f))],
          ]),
          2,
          FOREST,
          3200,
        );
    }
  },
  /** A woodpecker: a roll on a hollow trunk, slackening at the end. */
  woodpecker(r: Luck) {
    const many = 12 + Math.floor(r() * 8);
    const pitch = from(r, 760, 980);
    const x = tape(1.6);
    let at = 0.02;
    for (let i = 0; i < many; i++) {
      lay(
        x,
        strike(0.06, [
          [pitch, 1, 0.035],
          [pitch * 1.9, 0.5, 0.02],
          [pitch * 3.3, 0.3, 0.01],
        ]),
        at,
        Math.min(1, 0.4 + i * 0.12) * (1 - (0.5 * i) / many),
      );
      at += 0.044 + 0.012 * (i / many) ** 2;
    }
    return echo(
      x,
      2,
      [
        [0.13, 0.3],
        [0.24, 0.2],
        [0.41, 0.11],
      ],
      1400,
    );
  },
  /**
   * A loon on the lake: a wail that climbs, holds and falls, and the far shore giving it back. The third take is its
   * laugh.
   */
  loon(r: Luck, take: number) {
    const f = from(r, 0.96, 1.05);
    const tones = [1, 0.22, 0.09, 0.03];
    const x =
      take % 3 === 2
        ? phrase(
            1.8,
            Array.from(
              { length: 9 },
              (_, i) =>
                [
                  i * 0.17,
                  sing(0.16, along(880 * f, 1230 * f, 900 * f), tones, bow(0.4)),
                  0.6 + 0.4 * Math.sin(i * 0.35),
                ] as const,
            ),
          )
        : phrase(2.4, [
            [
              0,
              sing(
                take % 3 ? 2.2 : 1.9,
                take % 3
                  ? along(640 * f, 660 * f, 980 * f, 1000 * f, 990 * f, 700 * f)
                  : along(690 * f, 1010 * f, 1020 * f, 1000 * f, 760 * f),
                tones,
                u => bow(0.25)(u) ** 0.6,
              ),
            ],
          ]);
    return echo(
      x,
      4.4,
      [
        [0.42, 0.24],
        [0.71, 0.17],
        [1.15, 0.1],
        [1.7, 0.06],
      ],
      1500,
    );
  },
  /** Gulls: one crying over and over, or a squabble. */
  gull(r: Luck, take: number) {
    const x = tape(3);
    const many = [3, 5, 1, 4][take % 4];
    const f = from(r, 0.92, 1.1);
    for (let i = 0; i < many; i++) {
      const l = take % 4 === 1 ? 0.2 : from(r, 0.34, 0.5);
      const p = 1100 * f * from(r, 0.96, 1.05);
      lay(
        x,
        filter(
          sing(l, along(p * 0.75, p * 1.12, p, p * 0.72), [1, 0.85, 0.6, 0.42, 0.25, 0.12], bow(0.15)),
          'band',
          1900,
          0.8,
        ),
        0.05 + i * (take % 4 === 1 ? 0.25 : 0.54),
        1 - 0.12 * i,
      );
    }
    return x;
  },
  /** A raven: two or three croaks from the back of the throat. */
  raven(r: Luck, take: number) {
    const x = tape(2.2);
    const p = from(r, 250, 300);
    for (let i = 0; i < 2 + (take % 2); i++)
      lay(
        x,
        croak(0.36, along(p, p * 1.06, p * 0.84), { mouth: 1250, q: 2.4, rough: 74, depth: 0.75 }),
        0.03 + i * from(r, 0.52, 0.6),
        1 - 0.15 * i,
      );
    return echo(
      x,
      2.8,
      [
        [0.27, 0.2],
        [0.46, 0.12],
      ],
      1500,
    );
  },
  /** A cock crowing. */
  rooster(r: Luck) {
    const p = 520 * from(r, 0.95, 1.08);
    const tones = [1, 0.9, 0.7, 0.5, 0.35, 0.2];
    return filter(
      phrase(2.2, [
        [0, sing(0.2, along(p * 0.8, p), tones, bow(0.2))],
        [0.26, sing(0.17, along(p * 1.2, p * 1.3), tones, bow(0.2))],
        [0.48, sing(0.3, along(p * 1.25, p * 1.55, p * 1.4), tones, bow(0.2))],
        [0.82, sing(1.05, along(p * 1.5, p * 1.62, p * 1.5, p * 0.95), tones, bow(0.12))],
      ]),
      'band',
      1350,
      0.8,
    );
  },
  /** A cow with something on her mind. */
  cow(r: Luck, take: number) {
    const p = from(r, 98, 122);
    const l = from(r, 1.3, 1.9);
    const x = sing(
      l,
      take % 2 ? along(p, p * 1.32, p * 1.28, p * 0.9) : along(p * 0.92, p * 1.12, p * 1.05, p * 0.82),
      [1, 0.9, 0.85, 0.7, 0.6, 0.5, 0.4, 0.32, 0.25, 0.2],
      bow(0.25),
    );
    return sum(
      x.length,
      [filter(x, 'low', t => 300 + 520 * Math.min(1, t / (l * 0.4)), 1.6), 1],
      [filter(x, 'band', 1050, 4), 0.25],
    );
  },
  /** Frogs, of three sorts: a bullfrog's two low notes, a run of croaks, and a peeper. */
  frog(r: Luck, take: number) {
    const x = tape(1.9);
    const k = take % 3;
    if (k === 0) {
      for (const [at, l] of [
        [0, 0.32],
        [0.42, 0.55],
      ])
        lay(x, croak(l, along(98, 112, 92), { mouth: 310, q: 2.2, rough: 31, depth: 0.5, loud: bow(0.3) }), at + 0.02);
    } else if (k === 1) {
      for (let i = 0; i < 4 + r() * 3; i++)
        lay(
          x,
          croak(0.15, along(180, 235), { mouth: 720, q: 2, rough: 62, depth: 0.85 }),
          0.02 + i * from(r, 0.24, 0.28),
          0.8,
        );
    } else {
      for (let i = 0; i < 3 + r() * 3; i++)
        lay(x, whistle(0.11, along(2650, 2950), 0, 0, 0.15), 0.02 + i * from(r, 0.28, 0.36), 0.6);
    }
    return x;
  },
  /** A length of bamboo that fills, tips and knocks on its stone, in a temple's garden. */
  bamboo(r: Luck) {
    const p = from(r, 560, 680);
    const x = phrase(1.6, [
      [
        0.55,
        strike(0.4, [
          [p, 1, 0.16],
          [p * 2.7, 0.5, 0.07],
          [p * 5.1, 0.2, 0.03],
        ]),
      ],
      [0.74, strike(0.2, [[p * 1.02, 0.25, 0.09]])],
    ]);
    lay(x, brook(r, 0.55, 60, 600, 2200), 0, 0.12);
    return echo(
      x,
      2.2,
      [
        [0.12, 0.24],
        [0.21, 0.17],
        [0.37, 0.1],
      ],
      2200,
    );
  },
  /** Something in the trees round the temple that nobody has seen: whoops that climb, or a long fluting slide. */
  whoop(r: Luck, take: number) {
    const f = from(r, 0.95, 1.08);
    const x =
      take % 2
        ? phrase(2, [
            [0, whistle(0.7, along(1250 * f, 1290 * f, 1900 * f), 0, 0, 0.12)],
            [0.8, whistle(0.9, along(1900 * f, 1850 * f, 1050 * f), 0, 0, 0.12)],
          ])
        : phrase(
            2.4,
            Array.from(
              { length: 8 },
              (_, i) =>
                [
                  i * 0.27 - i * i * 0.006,
                  sing(0.19, along((520 + i * 62) * f, (840 + i * 85) * f), [1, 0.18, 0.05], bow(0.4)),
                  0.4 + 0.08 * i,
                ] as const,
            ),
          );
    return echo(x, 3, FOREST, 2400);
  },
  /** A parrot: one or two hard squawks. */
  parrot(r: Luck, take: number) {
    const x = tape(1.2);
    for (let i = 0; i < 1 + (take % 3); i++) {
      const p = from(r, 620, 760);
      lay(
        x,
        croak(0.24, along(p, p * 1.25, p * 0.8), { mouth: 2300, q: 1.6, rough: 96, depth: 0.55 }),
        0.02 + i * 0.33,
      );
    }
    return x;
  },
  /** Stones that let go somewhere up a slope, and come to rest. */
  stones(r: Luck) {
    const x = tape(3);
    const many = 16 + Math.floor(r() * 12);
    let at = 0.02;
    for (let i = 0; i < many; i++) {
      const p = from(r, 700, 2300);
      lay(
        x,
        strike(0.08, [
          [p, 1, 0.03],
          [p * 1.62, 0.6, 0.02],
          [p * 2.4, 0.4, 0.012],
        ]),
        at,
        (0.25 + 0.75 * r()) * Math.sin(Math.PI * Math.min(1, 0.15 + i / many)),
      );
      at += from(r, 0.03, 0.15) * (1 + (1.4 * i) / many);
      if (at > 2.4) break;
    }
    return echo(
      x,
      3.4,
      [
        [0.21, 0.28],
        [0.37, 0.19],
        [0.6, 0.1],
      ],
      1600,
    );
  },
  /** Everyone on a ride as it drops: up, and all the way down. */
  whee(r: Luck) {
    const x = tape(2.4);
    for (let i = 0; i < 9; i++) {
      const p = from(r, 520, 980);
      const l = from(r, 1.3, 1.9);
      lay(
        x,
        filter(
          sing(l, along(p, p * from(r, 1.3, 1.6), p * 1.35, p * 0.8), [1, 0.7, 0.5, 0.3, 0.2, 0.1], bow(0.22)),
          'band',
          from(r, 1100, 1700),
          1,
        ),
        from(r, 0, 0.35),
        from(r, 0.4, 1),
      );
    }
    return filter(x, 'low', 3200);
  },
};
