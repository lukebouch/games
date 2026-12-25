// The pattern each color of plane has of its own, by the number of the color: across the wings, and again on the body
// behind the number, as wings seen from the side show nothing of theirs.
import type { Brush } from './brush.ts';

/** Half of a wing, in units from the middle of the plane: which side it is, and in what. */
type Half = { brush: Brush; side: number; wing: string; second: string; lower: boolean };
/** The body laid out flat: `along` says where so far along it is, and it goes `tall` round from `top`. */
export type Body = {
  brush: Brush;
  along: (z: number) => number;
  wing: string;
  second: string;
  top: number;
  tall: number;
};
type Pattern = { wing: (half: Half) => void; body: (body: Body) => void };

/** Right across the wing, from one place along it to another. */
const band = ({ brush, side }: Half, from: number, to: number, color: string) =>
  brush.rect(Math.min(side * from, side * to), -1, to - from, 3, color);
/** Right round the body. */
const ring = ({ brush, along }: Body, from: number, to: number, color: string) =>
  brush.rect(along(from), 706, along(to) - along(from), 318, color);
/** Every other one of a board of them. */
const checks = (columns: number, rows: number, paint: (i: number, j: number) => void) => {
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      if ((i + j) % 2) paint(i, j);
    }
  }
};

const STRIPE: Pattern = {
  wing: half => band(half, 2.95, 3.52, half.second),
  body: body => {
    ring(body, 2.2, 2.5, body.wing);
    ring(body, 2.62, 2.7, body.wing);
  },
};
const TIPS: Pattern = {
  wing: half => {
    band(half, 3.1, 3.2, half.second);
    band(half, 3.32, 5, half.second);
    band(half, 0, 0.62, half.second);
  },
  body: body => {
    ring(body, 2.25, 2.33, body.wing);
    ring(body, 2.45, 3.9, body.wing);
  },
};
const CHECKS: Pattern = {
  wing: ({ brush, side, second }) =>
    checks(4, 5, (i, j) =>
      brush.rect(side * (2.35 + i * 0.3) - (side < 0 ? 0.3 : 0), j * 0.3 - 0.07, 0.3, 0.3, second),
    ),
  body: ({ brush, along, second, top, tall }) =>
    checks(4, 12, (i, j) =>
      brush.rect(along(2.1 + i * 0.2), top + (j * tall) / 12, 0.2 * (1016 / 5.9), tall / 12, second),
    ),
};
const CHEVRONS: Pattern = {
  wing: ({ brush, side, second }) => {
    for (const x of [1.5, 2.35, 3.2])
      brush.shape(
        second,
        [side * x, -0.1],
        [side * (x + 0.36), -0.1],
        [side * (x + 0.36 + 0.55), 0.67],
        [side * (x + 0.36), 1.45],
        [side * x, 1.45],
        [side * (x + 0.55), 0.67],
      );
  },
  body: ({ brush, along, second, top, tall }) => {
    for (const round of [0.25, 0.75]) {
      for (const z of [2.05, 2.5, 2.95])
        brush.shape(
          second,
          [along(z), top + tall * round],
          [along(z + 0.3), top + tall * (round - 0.22)],
          [along(z + 0.52), top + tall * (round - 0.22)],
          [along(z + 0.22), top + tall * round],
          [along(z + 0.52), top + tall * (round + 0.22)],
          [along(z + 0.3), top + tall * (round + 0.22)],
        );
    }
  },
};
const SLANTS: Pattern = {
  wing: ({ brush, side, second }) => {
    for (let x = -1; x < 6; x += 0.8)
      brush.shape(
        second,
        [side * x, -0.1],
        [side * (x + 0.38), -0.1],
        [side * (x + 1.18), 1.5],
        [side * (x + 0.8), 1.5],
      );
  },
  body: ({ brush, along, wing, top, tall }) => {
    for (let i = 0; i < 5; i++) {
      for (const edge of [0, 1])
        brush.shape(
          wing,
          [along(2 + i * 0.44), top + tall * edge],
          [along(2.2 + i * 0.44), top + tall * edge],
          [along(2.5 + i * 0.44), top + tall / 2],
          [along(2.3 + i * 0.44), top + tall / 2],
        );
    }
  },
};
const LENGTHWAYS: Pattern = {
  wing: half => {
    const { brush, second } = half;
    band(half, 3.95, 5, second);
    band(half, 0, 0.62, second);
    brush.rect(-5, 0.36, 10, 0.24, second);
    brush.rect(-5, 0.76, 10, 0.1, second);
  },
  body: ({ brush, along, second, top, tall }) => brush.rect(along(0.95), top + tall * 0.38, 1024, tall * 0.24, second),
};
const STARS: Pattern = {
  wing: ({ brush, side, wing, second }) => {
    brush.disc(side * 2.75, 0.62, 0.52, second);
    brush.star(side * 2.75, 0.62, 0.41, 0.17, wing);
  },
  body: body => {
    ring(body, -2.1, -0.75, body.wing);
    ring(body, -0.62, -0.5, body.wing);
  },
};
/** One wing of each pair, and never the same one. */
const HALVES: Pattern = {
  wing: half => {
    if (half.side < 0 !== half.lower) band(half, 0, 5, half.second);
  },
  body: body => ring(body, 2.05, 3.9, body.wing),
};
export const PATTERNS = [STRIPE, TIPS, CHECKS, CHEVRONS, SLANTS, LENGTHWAYS, STARS, HALVES];
/** The numbers of those that are treated a little differently elsewhere on the plane. */
export const STARRED = PATTERNS.indexOf(STARS);
export const HALVED = PATTERNS.indexOf(HALVES);
