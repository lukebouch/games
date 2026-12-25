import { type Model } from './model.ts';

/** How thick a wing is above and below, from its front to its back. */
const RISE = [
  [0, 0],
  [0.03, 0.045],
  [0.1, 0.078],
  [0.25, 0.1],
  [0.45, 0.092],
  [0.72, 0.058],
  [1, 0.008],
];
const SINK = [
  [0, 0],
  [0.03, 0.026],
  [0.1, 0.034],
  [0.25, 0.032],
  [0.45, 0.026],
  [0.72, 0.018],
  [1, 0.006],
];
/** How thick it is so far back. */
function thickness(table: number[][], back: number) {
  let i = 1;
  while (i < table.length - 1 && table[i][0] < back) i++;
  const [a, b] = [table[i - 1], table[i]];
  return a[1] + ((b[1] - a[1]) * (back - a[0])) / (b[0] - a[0]);
}
/** How far it has narrowed toward its round tip, so far along. */
const narrowed = (along: number) => 1 - Math.sqrt(1 - Math.max(0, (along - 0.8) / 0.2) ** 2);

type Wing = {
  /** From the middle of the plane to a tip. */
  span: number;
  y: number;
  z: number;
  /** How deep it is from front to back, how much it rises toward its tips, and how thick it is. */
  chord: number;
  rise: number;
  thick: number;
  /** Where its top and its underside are in the livery. */
  row: (x: number, back: number) => readonly [number, number];
  under: (x: number, back: number) => readonly [number, number];
  /** Where along it the part that moves is, how far back that starts, and what it is on each side. */
  flap: { from: number; to: number; back: number; left: number; right: number };
};
/** A stretch of it, along it and from front to back, 0 to 1 each. */
type Stretch = { from: number; to: number; front: number; back: number };

export function wing(p: Model, shape: Wing) {
  const { span, y, z, chord, rise, flap } = shape;
  const { from, to } = flap;
  for (const side of [-1, 1]) {
    panel(p, shape, side, { from: 0, to: from, front: 0, back: 1 }, 3);
    panel(p, shape, side, { from: from - 0.012, to: to + 0.012, front: 0, back: flap.back }, 3);
    panel(p, shape, side, { from: to, to: 1, front: 0, back: 1 }, 7);
    p.hinge(0, y + ((from + to) / 2) * span * rise, z + flap.back * chord, side < 0 ? flap.left : flap.right);
    panel(p, shape, side, { from, to, front: flap.back, back: 1 }, 3);
    p.fix();
  }
}
/** One piece of it in `n` parts, over the top and then under. */
function panel(p: Model, shape: Wing, side: number, { from, to, front, back }: Stretch, n: number) {
  const { span, chord, rise, thick, row, under } = shape;
  for (const up of [1, -1])
    p.skin(n, 7, (u, v) => {
      // Closer together toward the tip, where it is round.
      const along = to > 0.99 ? from + (to - from) * Math.sin((u * Math.PI) / 2) : from + (to - from) * u;
      const round = narrowed(along);
      const deep = front + (back - front) * v ** 1.5;
      const z = chord * (round * 0.45 + deep * (1 - round * 0.92));
      const x = side * along * span;
      // Ordered so that its outside is its front.
      return [
        x,
        shape.y + along * span * rise + up * thickness(up > 0 ? RISE : SINK, deep) * thick * (1 - round * 0.75),
        shape.z + z,
        ...(up > 0 ? row : under)(x, z),
      ];
    });
}
