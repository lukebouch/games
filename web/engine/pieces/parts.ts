// Shapes that several pieces share.
import { type Axis, C, type Flags, type Kit, OUT, type Rect, type Side } from '../kit.ts';

export const K1 = '#d98c5a';
export const K2 = '#c97a4b';
export const K3 = '#e6a36e';
export const SEAM = '#b5693f';
export const IRON = '#6d7280';
export const GOLD = '#f2c14a';
export const BRICK = '#a8a39a';
/** The frontier's woods, brass, ink and paint. */
export const TIMBER = '#7a5232';
export const DARK = '#5e3f28';
export const BOARD = '#b98352';
export const BRASS = '#d9a441';
export const INK = '#4a3628';
export const WHITE = '#f7f1e3';
/** Either side of the middle. */
export const both = [-1, 1];
export const TAU = Math.PI * 2;
export const glow = { glow: true };
// Three by five lettering. Each row is a three-bit mask.
export const letters: Record<string, string> = {
  A: '25755',
  B: '65656',
  C: '34443',
  D: '65556',
  E: '74747',
  F: '74744',
  G: '34553',
  H: '55755',
  I: '72227',
  J: '11152',
  K: '55655',
  L: '44447',
  M: '57755',
  N: '57775',
  O: '25552',
  P: '65644',
  R: '65655',
  S: '74217',
  T: '72222',
  U: '55557',
  V: '55552',
  W: '55775',
  Y: '55222',
  Z: '71247',
  0: '75557',
  1: '26227',
  2: '71747',
  3: '71717',
  4: '55711',
  5: '74717',
  6: '74757',
  7: '71111',
  8: '75757',
  9: '75717',
  ':': '02020',
  ' ': '00000',
};
/** The boxes of each row of a letter: middle and width, in dots. */
const RUNS = [
  [],
  [[1, 1]],
  [[0, 1]],
  [[0.5, 2]],
  [[-1, 1]],
  [
    [-1, 1],
    [1, 1],
  ],
  [[-0.5, 2]],
  [[0, 3]],
];
/** A word in the lettering above on a face that looks south, or north with `s` -1. x, y is its middle. */
export function word(
  k: Kit,
  text: string,
  x: number,
  y: number,
  z: number,
  size: number,
  c: string,
  s = 1,
  f: Flags = {},
  depth = 0.06,
) {
  [...text].forEach((ch, i) => {
    for (let j = 0; j < 5; j++) {
      for (const [a, n] of RUNS[+letters[ch][j]])
        k.deco(
          n * size,
          size,
          depth,
          c,
          x + s * ((i - (text.length - 1) / 2) * 4 + a) * size,
          y + (1.5 - j) * size,
          z,
          f,
        );
    }
  });
}
/**
 * Block letters drawn dot by dot in ink, each a width and its rows of dots from the top, centred on x on a face that
 * looks south (`s` 1) or north (-1).
 */
export function write(k: Kit, text: [number, number[]][], x: number, y: number, z: number, p: number, s = 1) {
  let u = -text.reduce((n, [w]) => n + w + 1, -1) / 2;
  for (const [w, rows] of text) {
    rows.forEach((r, j) => {
      for (let a = 0; a < w; a++) {
        if ((r >> (w - 1 - a)) & 1)
          k.deco(p, p, 0.03, INK, x + s * (u + a + 0.5) * p, y + (rows.length - 1 - j) * p, z);
      }
    });
    u += w + 1;
  }
}
/** A box `l` long along an axis and `t` thick across it, u along and v across. */
export const bar = (
  k: Kit,
  ax: Axis,
  l: number,
  h: number,
  t: number,
  c: string,
  u: number,
  y: number,
  v: number,
  off = false,
) => (ax === 'x' ? k[off ? 'off' : 'deco'](l, h, t, c, u, y, v) : k[off ? 'off' : 'deco'](t, h, l, c, v, y, u));
type Point = readonly number[];
/** How long it is from a to b, and the middle of a timber `h` thick that spans them. */
function between([x0, y0, z0]: Point, [x1, y1, z1]: Point, h: number) {
  const [dx, dy, dz] = [x1 - x0, y1 - y0, z1 - z0];
  return { dx, dy, dz, l: Math.hypot(dx, dy, dz), x: (x0 + x1) / 2, y: (y0 + y1 - h) / 2, z: (z0 + z1) / 2 };
}
/**
 * A timber from a to b, `t` thick and `w` across: along an axis, or leaning in one upright plane, so that it still fits
 * when its piece is turned. It runs on a little past both, to meet the next.
 */
export function beam(k: Kit, a: Point, b: Point, t: number, c: string, f: Flags = {}, w = t) {
  const { dx, dy, dz, l, x, y, z } = between(a, b, t);
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l + t / 2, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else {
    const lean = dy ? { rz: Math.atan2(dy, dx) } : { ry: Math.atan2(-dz, dx) };
    k.deco(l + t / 2, t, w, c, x, y, z, { ...lean, ...f });
  }
}
/** The same, ending exactly at a and b. */
export function rod(k: Kit, a: Point, b: Point, t: number, c: string, f: Flags = {}, w = t) {
  const { dx, dy, dz, l, x, y, z } = between(a, b, t);
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else k.deco(l, t, w, c, x, y, z, { rz: Math.atan2(dy, dx), ...f });
}
/** A timber from a to b any way at all, `w` across and `h` thick. */
export function link(k: Kit, a: Point, b: Point, w: number, h: number, c: string, f: Flags = {}) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const lean = { ry: Math.atan2(-dz, dx), rz: Math.atan2(dy, Math.hypot(dx, dz)) };
  k.deco(Math.hypot(dx, dy, dz), h, w, c, a[0] + dx / 2, a[1] + dy / 2 - h / 2, a[2] + dz / 2, { ...lean, ...f });
}
/** Layered rock to stand on. Sides named in `flush` rise straight, for ladders and bridges. */
export function butte(k: Kit, x0: number, z0: number, x1: number, z1: number, h: number, flush = '') {
  for (let i = 0, y = 0; y < h; i++, y += 2) {
    const n = i * 0.25;
    const inset = (s: Side) => (flush.includes(s) ? 0 : n);
    const t = Math.min(y + 2, h);
    k.span(
      x0 + inset('w'),
      y,
      z0 + inset('n'),
      x1 - inset('e'),
      t,
      z1 - inset('s'),
      [K1, K2, K3][i % 3],
      t < h ? { off: true } : {},
    );
  }
}
/** Lumps of gold and darker rock in a wall along an axis, at v across it. */
export function ore(k: Kit, ax: Axis, v: number, a: number, b: number, floor: number) {
  for (let u = a + k.rnd(0.1, 0.6); u < b - 0.2; u += k.rnd(0.5, 1.3))
    bar(
      k,
      ax,
      k.rnd(0.18, 0.42),
      k.rnd(0.16, 0.4),
      k.rnd(0.08, 0.16),
      k.rnd() < 0.42 ? GOLD : k.rnd() < 0.5 ? SEAM : K1,
      u,
      floor + k.rnd(0.3, 2),
      v,
    );
}
/** Cuts a hole in the floor a house has just been given. */
export function hatch(k: Kit, hole: Rect) {
  const i = k.boxes.findLastIndex(
    b => b.deco && b.c === C.floor && b.x0 < hole[0] && b.x1 > hole[2] && b.z0 < hole[1] && b.z1 > hole[3],
  );
  if (i < 0) throw new Error('A hatch must be inside a house, away from its walls');
  const [f] = k.boxes.splice(i, 1);
  k.slab([f.x0, f.z0, f.x1, f.z1], f.y1, f.c, [hole], f.y1 - f.y0, { deco: true });
}
/** Steps outside up to a landing at `h`, whose middle is at x, z, climbing towards `dir`. */
export function outsideStairs(k: Kit, x: number, z: number, h: number, w: number, dir: Side, c: string) {
  const [i, j] = OUT[dir];
  const n = Math.ceil(h / 0.5);
  const run = 0.6;
  k.stairs(x - i * (n * run + w / 2 - run / 2), 0, z - j * (n * run + w / 2 - run / 2), w, n, dir, c, h / n, run);
  k.box(w, 0.3, w, c, x, h - 0.3, z);
  for (const a of [-1, 1])
    k.off(0.25, h - 0.3, 0.25, C.dark, x + (i || a) * (w / 2 - 0.13), 0, z + (j || a) * (w / 2 - 0.13));
}
export function barrel(k: Kit, x: number, z: number, y: number) {
  k.off(0.8, 1.1, 0.8, '#b07a44', x, y, z);
  for (const h of [0.15, 0.8]) k.deco(0.86, 0.12, 0.86, C.ink, x, y + h, z);
}
/**
 * A chest at a spot, its lid to the south, or to the east with `side`: something solid to walk up to. The game draws
 * it, as it opens.
 */
export function chestAt(k: Kit, x: number, y: number, z: number, is: 'wood' | 'gilded', side = false) {
  k.off(side ? 0.8 : 1.3, 0.8, side ? 1.3 : 0.8, '#8f5642', x, y, z, { hide: true });
  k.mark('chest', x, y, z, side ? { yaw: Math.PI / 2, is } : { is });
}
