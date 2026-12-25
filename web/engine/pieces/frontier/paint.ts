// What the town is painted with: its colours, its lettering, and the marks a sign painter makes.
import { type Axis, cut, type Flags, type Kit, type Opening, type Rect, spin, turnAxes } from '../../kit.ts';
import type { Mechanism } from '../../world.ts';
import { bar, both, INK, word } from '../parts.ts';

export { glow } from '../parts.ts';

export const SACK = '#e2d3ae';
export const RED = '#c8402f';
export const IVORY = '#fff1c6';
export const TEAL = '#3fa7a0';
export const LAMPLIGHT = '#ffd98a';
export const FLAME = '#fff0b0';
export const GLASS = '#bfe6ee';
export const SKY = '#a4d4ee';
export const CANDY = ['#e4572e', TEAL, '#f2c14a', '#7fb069', SKY];
// Signboards and porches share a pot of paint. Keep these dark enough to
// carry the big cream letters even on the bank that catches the rising sun.
const ENAMEL: Record<string, string> = {
  SALOON: '#8e2635',
  HOTEL: '#155674',
  BANK: '#115b4d',
  SHERIFF: '#293e63',
  ASSAY: '#98421d',
  STORE: '#1d5f71',
  LIVERY: '#7f3e24',
  SMITHY: '#82392c',
  BARBER: '#b42a2c',
  GAZETTE: '#273a52',
  DOC: '#13655a',
  TELEGRAPH: '#335077',
};
export const paint = (text: string) => ENAMEL[text] ?? INK;

/** A colour darkened, for the shadow under a board. */
export const shade = (c: string, by = 0.86) =>
  '#' +
  (c.length < 7 ? c.replace(/\w/g, '$&$&') : c)
    .match(/\w\w/g)!
    .map(h =>
      Math.min(255, Math.round(parseInt(h, 16) * by))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
/**
 * Draws round 0, 0 facing south, then turns that by quarters and sets it down at x, y, z: furniture for any wall. No
 * lamps.
 */
export function put(k: Kit, x: number, y: number, z: number, q: number, draw: () => void) {
  const from = k.boxes.length;
  const axles = new Set<Mechanism>();
  draw();
  for (const b of k.boxes.slice(from)) {
    const p = spin(b.x0, b.z0, q);
    const r = spin(b.x1, b.z1, q);
    b.x0 = x + Math.min(p[0], r[0]);
    b.x1 = x + Math.max(p[0], r[0]);
    b.z0 = z + Math.min(p[1], r[1]);
    b.z1 = z + Math.max(p[1], r[1]);
    b.y0 += y;
    b.y1 += y;
    turnAxes(b, q);
    if (b.axle) axles.add(b.axle);
  }
  for (const a of axles) {
    [a.x, a.z] = spin(a.x, a.z, q);
    a.x += x;
    a.y += y;
    a.z += z;
    a.yaw -= (q * Math.PI) / 2;
  }
}
/** Eight sides, near enough round, on a face that looks south. x, y is its middle. */
export function disc(k: Kit, x: number, y: number, z: number, r: number, t: number, c: string, f: Flags = {}) {
  for (let i = 0; i < 4; i++) k.deco(2 * r, 0.83 * r, t, c, x, y - 0.415 * r, z, { rz: (i * Math.PI) / 4, ...f });
}
/** What clapboards leave clear round doors and windows, `y` up the wall. */
export const clear = (ops: Opening[], y = 0): Rect[] =>
  ops.map(([at, w, lo, hi]) => [at - w / 2 - 0.2, y + lo - (lo ? 0.2 : 0), at + w / 2 + 0.2, y + hi + 0.2]);
/** The shadow lines of clapboards from a to b along a wall whose face is at v and looks `out` (1 south or east). */
export function boards(
  k: Kit,
  ax: Axis,
  v: number,
  out: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  c: string,
  holes: Rect[] = [],
) {
  for (let y = y0; y < y1; y += 0.3) {
    for (const [p, lo, q, hi] of cut([a, y, b, y + 0.04], holes))
      bar(k, ax, q - p, hi - lo, 0.06, c, (p + q) / 2, lo, v + out * 0.01);
  }
}

/** Big signs have room for diagonals, which fill in at 3×5. */
export function lettering(k: Kit, text: string, y: number, z: number, size: number, c: string) {
  word(k, text.replace(/[MN]/g, ' '), 0, y, z, size, c);
  for (let i = 0; i < text.length; i++) {
    if (text[i] === 'N' || text[i] === 'M') {
      const x = (i - (text.length - 1) / 2) * 4 * size;
      for (const side of both) k.deco(0.84 * size, 5 * size, 0.06, c, x + side * size, y - 2.5 * size, z);
      if (text[i] === 'N') {
        k.deco(0.81 * size, 4.34 * size, 0.063, c, x, y - 2.17 * size, z, { rz: 0.48 });
      } else {
        for (const side of both)
          k.deco(0.74 * size, 2.47 * size, 0.065, c, x + side * 0.49 * size, y - 0.27 * size, z, { rz: -side * 0.48 });
      }
    }
  }
}
