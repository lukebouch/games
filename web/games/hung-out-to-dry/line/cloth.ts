// What laundry looks like, for both the game and its pictures. It must load without three.js.
// Everything hangs from y 0 and is measured down from there, with 0 across its middle. They are 0.8 to 1.8 tall.
import { CLOTH, INK } from '../scene/look.ts';
import { clamp } from '../../../kit/math.ts';

type Pt = readonly [x: number, y: number];
/** The left and right edges of a piece of cloth, as places going down. Both start and end at the same height. */
export type Sheet = { left: Pt[]; right: Pt[]; cols: number };
/**
 * Something sewn or knitted on: a line or a filled shape. `trim` is in the other color, `seam` is a shade darker, and
 * `hole` is cut out.
 */
export type Mark = { how: 'trim' | 'seam' | 'hole'; pts: Pt[]; wide?: number };
export const PLAIN = 0;
export const ACROSS = 1;
export const DOWN = 2;
export const DOTS = 3;
export const GINGHAM = 4;
export const HEARTS = 5;
export const KNIT = 6;
export const STARS = 7;
export const FLOWERS = 8;
export const WIDE = 9;
export const GHOST = 10;
/** How a piece is dyed: its pattern, its color, and the color of the pattern and trim. */
export type Way = readonly [print: number, base: string, other: string];
/**
 * `pins` is how far each side of the middle its clothespins are. No two kinds have the same first way, so a line of
 * different things is of many colors.
 */
export type Garment = { sheets: Sheet[]; marks: Mark[]; pins: number; ways: Way[] };

const flip = (p: Pt[]): Pt[] => p.map(([x, y]) => [-x, y]);
/** A sheet as wide on both sides. */
const even = (left: Pt[], cols: number): Sheet => ({ left, right: flip(left), cols });
/** One for each side. */
const pair = (left: Pt[], right: Pt[], cols: number): Sheet[] => [
  { left, right, cols },
  { left: flip(right), right: flip(left), cols },
];
const line = (how: Mark['how'], wide: number, ...pts: Pt[]): Mark => ({ how, wide, pts });
const fill = (how: Mark['how'], ...pts: Pt[]): Mark => ({ how, pts });
const box = (how: Mark['how'], x0: number, y0: number, x1: number, y1: number) =>
  fill(how, [x0, y0], [x1, y0], [x1, y1], [x0, y1]);
/** What shows of a collar, from one shoulder under the chin to the other. */
const collar = (rx: number, ry: number, wide: number): Mark => ({
  how: 'trim',
  wide,
  pts: Array.from({ length: 11 }, (_, i): Pt => [
    Math.cos((i / 10) * Math.PI) * rx,
    Math.max(0, -0.03 + Math.sin((i / 10) * Math.PI) * ry),
  ]),
});
const round = (how: Mark['how'], x: number, y: number, rx: number, ry = rx, wide?: number): Mark => ({
  how,
  wide,
  pts: Array.from({ length: 19 }, (_, i): Pt => [
    x + Math.cos((i / 18) * 6.2832) * rx,
    y + Math.sin((i / 18) * 6.2832) * ry,
  ]),
});
const both = (...m: Mark[]): Mark[] => m.flatMap(a => [a, { ...a, pts: flip(a.pts) }]);
const buttons = (x: number, from: number, to: number, n: number) =>
  Array.from({ length: n }, (_, i) => round('trim', x, from + ((to - from) * i) / (n - 1), 0.03));

/** A shirt. */
const SHIRT: Garment = {
  pins: 0.4,
  ways: [
    [DOWN, CLOTH.white, CLOTH.blue],
    [PLAIN, CLOTH.yellow, CLOTH.white],
    [GINGHAM, CLOTH.white, CLOTH.red],
    [PLAIN, CLOTH.mint, CLOTH.white],
  ],
  sheets: [
    even(
      [
        [-0.46, 0],
        [-0.55, 0.05],
        [-0.53, 0.4],
        [-0.55, 1.28],
      ],
      8,
    ),
    ...pair(
      [
        [-0.5, 0],
        [-0.62, 0.06],
        [-1, 0.42],
        [-0.86, 0.66],
      ],
      [
        [-0.46, 0],
        [-0.5, 0.2],
        [-0.54, 0.4],
        [-0.86, 0.66],
      ],
      4,
    ),
  ],
  marks: [
    round('hole', 0, -0.03, 0.17, 0.13),
    ...both(
      fill('trim', [0.12, 0], [0.3, 0], [0.2, 0.24], [0.02, 0.1]),
      line('trim', 0.07, [0.99, 0.44], [0.87, 0.64]),
      line('seam', 0.025, [0.5, 0.04], [0.54, 0.4]),
    ),
    line('seam', 0.025, [-0.06, 0.12], [-0.06, 1.28]),
    line('seam', 0.02, [0.06, 0.12], [0.06, 1.28]),
    ...buttons(0, 0.24, 1.12, 5),
    line('seam', 0.022, [0.18, 0.4], [0.42, 0.4], [0.42, 0.68], [0.3, 0.74], [0.18, 0.68], [0.18, 0.4]),
    line('seam', 0.025, [-0.55, 1.22], [0.55, 1.22]),
  ],
};
/** Trousers. */
const TROUSERS: Garment = {
  pins: 0.34,
  ways: [
    [PLAIN, CLOTH.denim, CLOTH.yellow],
    [GINGHAM, CLOTH.cream, CLOTH.brown],
    [PLAIN, CLOTH.red, CLOTH.white],
    [DOWN, CLOTH.cream, CLOTH.navy],
  ],
  sheets: pair(
    [
      [-0.45, 0],
      [-0.5, 0.42],
      [-0.52, 0.9],
      [-0.56, 1.72],
    ],
    [
      [0, 0],
      [0, 0.46],
      [-0.07, 0.6],
      [-0.13, 1.72],
    ],
    5,
  ),
  marks: [
    line('seam', 0.02, [-0.46, 0.13], [0.46, 0.13]),
    ...both(
      box('seam', 0.28, 0, 0.33, 0.16),
      line('trim', 0.022, [0.2, 0.14], [0.26, 0.34], [0.48, 0.4]),
      line('trim', 0.022, [0.52, 1.64], [0.13, 1.64]),
      line('seam', 0.02, [0.48, 0.42], [0.47, 1.6]),
    ),
    line('seam', 0.025, [0, 0.13], [0, 0.46]),
    line('trim', 0.02, [0.09, 0.14], [0.09, 0.34], [0, 0.42]),
    round('trim', 0, 0.065, 0.035),
  ],
};
/** A pair of socks, toes the same way. */
const SOCKS: Garment = {
  pins: 0.42,
  ways: [
    [ACROSS, CLOTH.lilac, CLOTH.yellow],
    [ACROSS, CLOTH.white, CLOTH.red],
    [ACROSS, CLOTH.mint, CLOTH.navy],
    [PLAIN, CLOTH.brown, CLOTH.cream],
  ],
  sheets: [-0.42, 0.42].map((x): Sheet => ({
    cols: 4,
    left: [
      [x - 0.15, 0],
      [x - 0.13, 0.7],
      [x - 0.15, 0.88],
      [x - 0.06, 1.06],
      [x + 0.1, 1.12],
    ],
    right: [
      [x + 0.15, 0],
      [x + 0.14, 0.66],
      [x + 0.38, 0.8],
      [x + 0.46, 0.94],
      [x + 0.38, 1.12],
    ],
  })),
  marks: [-0.42, 0.42].flatMap(x => [
    box('trim', x - 0.15, 0, x + 0.15, 0.13),
    fill('trim', [x - 0.13, 0.7], [x, 0.84], [x - 0.03, 1.08], [x - 0.06, 1.06], [x - 0.15, 0.88]),
    fill(
      'trim',
      [x + 0.26, 0.73],
      [x + 0.38, 0.8],
      [x + 0.46, 0.94],
      [x + 0.38, 1.12],
      [x + 0.24, 1.12],
      [x + 0.3, 0.92],
    ),
    ...[-0.08, 0, 0.08].map(d => line('seam', 0.016, [x + d, 0], [x + d, 0.13])),
  ]),
};
/** A towel, with a fringe. */
const TOWEL: Garment = {
  pins: 0.5,
  ways: [
    [WIDE, CLOTH.white, CLOTH.teal],
    [WIDE, CLOTH.pink, CLOTH.white],
    [PLAIN, CLOTH.yellow, CLOTH.red],
    [WIDE, CLOTH.navy, CLOTH.cream],
  ],
  sheets: [
    even(
      [
        [-0.62, 0],
        [-0.62, 1.5],
      ],
      8,
    ),
  ],
  marks: [
    box('trim', -0.62, 1.24, 0.62, 1.29),
    box('trim', -0.62, 1.33, 0.62, 1.36),
    ...Array.from({ length: 13 }, (_, i) =>
      fill('hole', [-0.62 + i * 0.1, 1.52], [-0.57 + i * 0.1, 1.42], [-0.52 + i * 0.1, 1.52]),
    ),
    line('seam', 0.02, [-0.63, 1.4], [0.63, 1.4]),
  ],
};
/** A summer dress. */
const DRESS: Garment = {
  pins: 0.24,
  ways: [
    [DOTS, CLOTH.yellow, CLOTH.white],
    [FLOWERS, CLOTH.pink, CLOTH.red],
    [DOTS, CLOTH.navy, CLOTH.white],
    [GINGHAM, CLOTH.white, CLOTH.teal],
  ],
  sheets: [
    even(
      [
        [-0.29, 0],
        [-0.32, 0.16],
        [-0.37, 0.3],
        [-0.33, 0.5],
        [-0.27, 0.62],
        [-0.38, 0.78],
        [-0.56, 1.1],
        [-0.72, 1.36],
        [-0.79, 1.54],
      ],
      9,
    ),
  ],
  marks: [
    fill('hole', [-0.19, -0.05], [-0.18, 0.12], [-0.1, 0.22], [0, 0.18], [0.1, 0.22], [0.18, 0.12], [0.19, -0.05]),
    fill('trim', [-0.32, 0.58], [0.32, 0.58], [0.33, 0.68], [-0.33, 0.68]),
    ...both(
      line('seam', 0.022, [0.1, 0.7], [0.2, 1.52]),
      line('seam', 0.022, [0.2, 0.7], [0.46, 1.5]),
      fill('trim', [0.27, 0.62], [0.42, 0.52], [0.46, 0.6], [0.44, 0.72]),
    ),
    line('seam', 0.022, [0, 0.7], [0, 1.54]),
    line('trim', 0.06, [-0.8, 1.5], [0.8, 1.5]),
  ],
};
/** Long johns, all in one, with a flap behind. */
const LONG_JOHNS: Garment = {
  pins: 0.32,
  ways: [
    [PLAIN, CLOTH.red, CLOTH.cream],
    [PLAIN, CLOTH.cream, CLOTH.red],
    [ACROSS, CLOTH.white, CLOTH.blue],
  ],
  sheets: [
    ...pair(
      [
        [-0.4, 0],
        [-0.44, 0.06],
        [-0.38, 0.5],
        [-0.42, 0.9],
        [-0.4, 1.74],
      ],
      [
        [0, 0],
        [0, 1],
        [-0.07, 1.1],
        [-0.17, 1.74],
      ],
      4,
    ),
    ...pair(
      [
        [-0.4, 0],
        [-0.56, 0.12],
        [-0.72, 0.5],
        [-0.86, 0.9],
      ],
      [
        [-0.36, 0],
        [-0.42, 0.3],
        [-0.52, 0.52],
        [-0.66, 0.9],
      ],
      3,
    ),
  ],
  marks: [
    round('hole', 0, -0.03, 0.16, 0.12),
    collar(0.19, 0.15, 0.05),
    ...buttons(0, 0.2, 0.56, 4),
    line('seam', 0.02, [-0.05, 0.12], [-0.05, 0.66]),
    line('seam', 0.035, [-0.27, 0.68], [0.27, 0.68], [0.25, 1.0], [-0.25, 1.0], [-0.27, 0.68]),
    ...both(
      round('trim', 0.21, 0.74, 0.035),
      line('trim', 0.1, [0.67, 0.87], [0.88, 0.87]),
      line('trim', 0.12, [0.16, 1.69], [0.42, 1.69]),
      line('seam', 0.02, [0.36, 0], [0.42, 0.34]),
    ),
  ],
};
/** A bed sheet, one of which has been a ghost. */
const BED_SHEET: Garment = {
  pins: 0.72,
  ways: [
    [FLOWERS, CLOTH.white, CLOTH.pink],
    [GINGHAM, CLOTH.white, CLOTH.blue],
    [GHOST, CLOTH.white, INK],
    [WIDE, CLOTH.cream, CLOTH.yellow],
  ],
  sheets: [
    even(
      [
        [-0.86, 0],
        [-0.87, 1.42],
      ],
      11,
    ),
  ],
  marks: [
    line('seam', 0.02, [-0.87, 0.14], [0.87, 0.14]),
    line('seam', 0.02, [-0.87, 0.18], [0.87, 0.18]),
    line('seam', 0.025, [-0.83, 0], [-0.83, 1.38], [0.83, 1.38], [0.83, 0]),
    line('seam', 0.012, [-0.29, 0.18], [-0.29, 1.38]),
    line('seam', 0.012, [0.29, 0.18], [0.29, 1.38]),
  ],
};
/** Boxer shorts. */
const BOXERS: Garment = {
  pins: 0.36,
  ways: [
    [HEARTS, CLOTH.white, CLOTH.red],
    [HEARTS, CLOTH.red, CLOTH.white],
    [ACROSS, CLOTH.blue, CLOTH.white],
    [HEARTS, CLOTH.lilac, CLOTH.cream],
  ],
  sheets: pair(
    [
      [-0.47, 0],
      [-0.48, 0.13],
      [-0.56, 0.5],
      [-0.64, 0.86],
    ],
    [
      [0, 0],
      [0, 0.44],
      [-0.05, 0.52],
      [-0.07, 0.86],
    ],
    5,
  ),
  marks: [
    box('trim', -0.48, 0, 0.48, 0.12),
    ...Array.from({ length: 12 }, (_, i) => line('seam', 0.014, [-0.44 + i * 0.08, 0.01], [-0.44 + i * 0.08, 0.12])),
    line('seam', 0.022, [0, 0.13], [0, 0.46]),
    line('seam', 0.02, [0.09, 0.13], [0.09, 0.36], [0, 0.42]),
    ...both(line('seam', 0.022, [0.64, 0.79], [0.07, 0.79])),
  ],
};
/** A baby's romper, with feet. */
const ROMPER: Garment = {
  pins: 0.26,
  ways: [
    [STARS, CLOTH.mint, CLOTH.white],
    [ACROSS, CLOTH.white, CLOTH.pink],
    [DOTS, CLOTH.lilac, CLOTH.white],
  ],
  sheets: [
    ...pair(
      [
        [-0.33, 0],
        [-0.36, 0.05],
        [-0.35, 0.34],
        [-0.42, 0.62],
        [-0.37, 0.96],
        [-0.46, 1.08],
        [-0.42, 1.16],
      ],
      [
        [0, 0],
        [0, 0.66],
        [-0.07, 0.74],
        [-0.14, 0.96],
        [-0.13, 1.08],
        [-0.16, 1.16],
      ],
      4,
    ),
    ...pair(
      [
        [-0.33, 0],
        [-0.42, 0.05],
        [-0.68, 0.36],
        [-0.58, 0.5],
      ],
      [
        [-0.3, 0],
        [-0.34, 0.15],
        [-0.36, 0.3],
        [-0.58, 0.5],
      ],
      3,
    ),
  ],
  marks: [
    round('hole', 0, -0.02, 0.13, 0.09),
    collar(0.16, 0.12, 0.045),
    ...buttons(0.06, 0.18, 0.6, 4),
    line('seam', 0.018, [0, 0.1], [0, 0.66]),
    ...both(
      line('trim', 0.07, [0.67, 0.38], [0.59, 0.48]),
      fill('trim', [0.14, 1], [0.39, 1], [0.46, 1.08], [0.42, 1.16], [0.16, 1.16], [0.13, 1.08]),
      line('seam', 0.018, [0.33, 0.03], [0.36, 0.3]),
    ),
  ],
};
/** A jumper somebody's aunt knitted. */
const JUMPER: Garment = {
  pins: 0.38,
  ways: [
    [KNIT, CLOTH.navy, CLOTH.cream],
    [KNIT, CLOTH.cream, CLOTH.red],
    [KNIT, CLOTH.red, CLOTH.white],
    [KNIT, CLOTH.moss, CLOTH.cream],
  ],
  sheets: [
    even(
      [
        [-0.44, 0],
        [-0.52, 0.06],
        [-0.47, 0.4],
        [-0.5, 1.1],
      ],
      8,
    ),
    ...pair(
      [
        [-0.46, 0],
        [-0.62, 0.12],
        [-0.8, 0.5],
        [-0.92, 1],
      ],
      [
        [-0.42, 0],
        [-0.47, 0.3],
        [-0.58, 0.56],
        [-0.7, 1],
      ],
      4,
    ),
  ],
  marks: [
    round('hole', 0, -0.03, 0.16, 0.12),
    collar(0.2, 0.16, 0.08),
    box('trim', -0.5, 1.0, 0.5, 1.1),
    ...Array.from({ length: 15 }, (_, i) => line('seam', 0.018, [-0.49 + i * 0.07, 1.0], [-0.49 + i * 0.07, 1.1])),
    ...both(line('trim', 0.12, [0.67, 0.95], [0.95, 0.95]), line('seam', 0.02, [0.46, 0.02], [0.47, 0.36])),
  ],
};
/** By the number of a kind. */
export const LAUNDRY: readonly Garment[] = [
  SHIRT,
  TROUSERS,
  SOCKS,
  TOWEL,
  DRESS,
  LONG_JOHNS,
  BED_SHEET,
  BOXERS,
  ROMPER,
  JUMPER,
];
/** The most any of them reaches to a side, and down. */
export const WIDEST = 1.02;
export const TALL = 1.8;

/** Where an edge is at a height. */
export function edge(down: readonly Pt[], y: number) {
  let i = 1;
  while (i < down.length - 1 && down[i][1] < y) i++;
  const [ax, ay] = down[i - 1];
  const [bx, by] = down[i];
  return ax + (bx - ax) * clamp((y - ay) / (by - ay || 1), 0, 1);
}
/** Heights to cut a sheet at so that no corner is lost and no strip is taller than `most`. */
export function rows({ left, right }: Sheet, most: number) {
  const corners = [...new Set([...left, ...right].map(([, y]) => y))].sort((a, b) => a - b);
  const heights = [corners[0]];
  for (let i = 1; i < corners.length; i++) {
    const from = corners[i - 1];
    const tall = corners[i] - from;
    const strips = Math.ceil(tall / most);
    for (let k = 1; k <= strips; k++) heights.push(from + (tall * k) / strips);
  }
  return heights;
}
/** Which way the `n`th of its kind is dyed. */
export const wayOf = (kind: number, n: number): Way => {
  const { ways } = LAUNDRY[kind % LAUNDRY.length];
  return ways[nth(n, ways.length)];
};
/**
 * Which of so many ways a piece is dyed, by any number. The first few come in order. After that they skip, as what
 * hangs on the island is numbered in step with its kinds, and some ways would never be seen there.
 */
export const nth = (n: number, ways: number) => (n + Math.floor(n / 12) * 5) % ways;
