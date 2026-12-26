import type { Object3D } from 'three';
import { block } from './blocks.ts';
import type { Box, Kind } from './level.ts';

/** A box as it is drawn: its middle, how wide and deep it is, and how tall. */
type Place = { x: number; z: number; w: number; d: number; h: number; box: Box };
type Draw = (root: Object3D, p: Place) => void;

/** The middle of a box on the floor, and its size. */
export const placeOf = (box: Pick<Box, 'x0' | 'y0' | 'x1' | 'y1'>) => ({
  x: (box.x0 + box.x1) / 2,
  z: (box.y0 + box.y1) / 2,
  w: box.x1 - box.x0,
  d: box.y1 - box.y0,
});
const SIDES = [-1, 1];

const wall: Draw = (root, { x, z, w, d, h }) => {
  block(root, [w, h, d], '#cfc8b8', [x, h / 2, z]);
  block(root, [w + 0.02, 0.18, d + 0.02], '#9e9686', [x, 0.09, z]);
  block(root, [w + 0.04, 0.08, d + 0.04], '#b4ad9d', [x, h, z]);
};
/** How each kind of thing in the prison and the town looks. The rest are drawn elsewhere. */
const DRAW: Partial<Record<Kind, Draw>> = {
  wall,
  low: wall,
  bed(root, { x, z, w, d, box }) {
    block(root, [w, 0.3, d], '#6d7b8a', [x, 0.15, z]);
    block(root, [w - 0.08, 0.14, d - 0.1], '#e0dccf', [x, 0.37, z]);
    block(root, [w - 0.3, 0.12, 0.35], '#fafafa', [x, 0.48, box.y0 + 0.3]);
  },
  table(root, { x, z, w, d, h }) {
    block(root, [w, 0.1, d], '#9c7b55', [x, h - 0.05, z]);
    for (const sx of SIDES) {
      for (const sz of SIDES) {
        const leg = [x + sx * (w / 2 - 0.2), (h - 0.1) / 2, z + sz * (d / 2 - 0.15)] as const;
        block(root, [0.1, h - 0.1, 0.1], '#6b5236', leg);
      }
    }
  },
  couch(root, { x, z, w, d, box }) {
    block(root, [w, 0.4, d], '#6a4a8a', [x, 0.2, z]);
    block(root, [w, 0.5, 0.25], '#5a3a7a', [x, 0.55, box.y1 - 0.12]);
    for (const s of SIDES) block(root, [0.25, 0.6, d], '#5a3a7a', [x + s * (w / 2 - 0.12), 0.3, z]);
  },
  crate(root, { x, z, w, d, h }) {
    block(root, [w, h, d], '#a07a46', [x, h / 2, z]);
    for (const y of [0.06, h - 0.06]) block(root, [w + 0.04, 0.12, d + 0.04], '#6e5230', [x, y, z]);
  },
  pillar(root, { x, z, w, d, h }) {
    block(root, [w, h, d], '#d8d0c0', [x, h / 2, z]);
    block(root, [w + 0.2, 0.2, d + 0.2], '#b8af9c', [x, 0.1, z]);
    block(root, [w + 0.2, 0.2, d + 0.2], '#b8af9c', [x, h - 0.1, z]);
  },
  furnace(root, { x, z, w, d, h, box }) {
    block(root, [w, h, d], '#6f747a', [x, h / 2, z]);
    block(root, [w * 0.55, h * 0.35, 0.04], '#1e1e1e', [x, h * 0.38, box.y1 + 0.01]);
    block(root, [w * 0.45, h * 0.15, 0.05], '#ff8a2a', [x, h * 0.3, box.y1 + 0.02]);
    block(root, [w + 0.06, 0.1, d + 0.06], '#55595e', [x, h, z]);
  },
  fence(root, { x, z, w, d, h }) {
    const rail = railing(w, d);
    const posts = Math.max(1, Math.round(rail.length / 2));
    for (const [dx, dz] of rail.posts(posts)) block(root, [0.16, h, 0.16], '#7a5c3c', [x + dx, h / 2, z + dz]);
    for (const y of [0.5, h - 0.15]) block(root, rail.bar(0.08, 0.12), '#8a6a48', [x, y, z]);
  },
  house(root, { x, z, w, d, h }) {
    block(root, [w, h, d], '#e8dcc2', [x, h / 2, z]);
    block(root, [w + 0.04, 0.25, d + 0.04], '#a8603a', [x, 0.12, z]);
  },
};
export function furnish(root: Object3D, box: Box) {
  DRAW[box.k]?.(root, { ...placeOf(box), h: box.h, box });
}

/** Posts and bars along the longer side of something `w` by `d`. */
export function railing(w: number, d: number) {
  const across = w > d;
  const length = across ? w : d;
  return {
    across,
    length,
    /** Where one post more than `n` stand, from the middle. */
    posts: (n: number) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const along = -length / 2 + (length * i) / n;
        return across ? ([along, 0] as const) : ([0, along] as const);
      }),
    bar: (thick: number, tall: number) =>
      across ? ([length, tall, thick] as const) : ([thick, tall, length] as const),
  };
}
