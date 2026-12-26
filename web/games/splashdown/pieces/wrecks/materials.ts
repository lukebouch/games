// What the wrecks on the sea bed are made of, and the boards on their sides.
import { hash, type Kit, type Side } from '../../../../engine/kit.ts';

export const GILT = '#f2c14a';
export const IRON = '#4b5563';
export const INK = '#2d3142';
export const OAK = ['#a06a44', '#8d5a3a', '#b07a50'];
export const RIB = '#6f452f';
export const SAIL = ['#e9dfc6', '#d8ccae', '#f3ecd8'];
export const LAMP = '#ffd98a';
/** Boards showing on a side of something wooden, or plates on something of iron. */
type Boarding = {
  /** Where along the side they begin and end. */
  from: number;
  to: number;
  bottom: number;
  top: number;
  seed: number;
  colours?: readonly string[];
  /** Whether to leave out the one with its middle `along` the side and its foot at `y`. */
  skip?(along: number, y: number): boolean;
  length?: number;
  height?: number;
};

/** Boards on the side of something that faces that way, `out` from its middle. */
export function boards(
  k: Kit,
  side: Side,
  out: number,
  { from, to, bottom, top, seed, colours = OAK, skip, length = 2.2, height = 0.34 }: Boarding,
) {
  const alongX = side === 'n' || side === 's';
  const face = side === 's' || side === 'e' ? out : -out;
  const rows = Math.floor((top - bottom) / (height + 0.06));
  for (let row = 0; row < rows; row++) {
    const y = bottom + row * (height + 0.06) + 0.03;
    let start = from + hash(row, seed, 271) * length;
    for (let i = 0; start < to - 0.5; i++) {
      const l = Math.min(length * (0.6 + 0.4 * hash(i, seed + row, 273)), to - start - 0.05);
      const middle = start + l / 2;
      const colour = colours[(i + row) % colours.length];
      if (!skip?.(middle, y)) {
        if (alongX) k.deco(l, height, 0.07, colour, middle, y, face);
        else k.deco(0.07, height, l, colour, face, y, middle);
      }
      start += length * (1.1 + 0.9 * hash(i, seed + row, 272));
    }
  }
}
