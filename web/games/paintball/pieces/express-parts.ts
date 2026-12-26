// Colours and shapes that Lantern Express's own pieces share: lanterns, tiled roofs and gates.
import { type Axis, type Kit, OUT, type Rect, type Side, cut } from '../../../engine/kit.ts';
import {
  type Look,
  type P3,
  Q,
  both,
  glow,
  link,
  paper,
  paperRib,
  stone,
  tassel,
  white,
} from '../../../engine/pieces/express.ts';
import { GOLD } from '../../../engine/pieces/parts.ts';

export const ink = '#2b3a5f';
export const ink2 = '#33456d';
export const inkDark = '#1c2640';
const tileEnd = '#6079a8';
export const verm = '#d8452b';
export const vermDark = '#a8331f';
export const plaster = '#f3e2c2';
export const gold = GOLD;
export const jade = '#2e9a7e';
export const jadeDark = '#1f6f5c';
export const cream = '#fbf0d4';
export const lacquer = '#2a1f24';
export const timber = '#7a4a2e';
export const timberDark = '#4c2c1e';
export const soot = '#2e2220';
export const mint = '#7fd3c0';

/** A round plate in rows, facing along an axis, its middle at x, y, z. */
export function disc(
  k: Kit,
  ax: Axis,
  x: number,
  y: number,
  z: number,
  r: number,
  t: number,
  c: string,
  f: Look = {},
  rows = 5,
) {
  for (let i = 0; i < rows; i++) {
    const a = -r + ((i + 0.5) * 2 * r) / rows;
    const w = 2.08 * Math.sqrt(r * r - a * a);
    const h = (2 * r) / rows + 0.004;
    if (ax === 'z') k.deco(w, h, t, c, x, y + a - h / 2, z, f);
    else k.deco(t, h, w, c, x, y + a - h / 2, z, f);
  }
}
/** An eight-pointed crest facing along an axis. */
export function star(k: Kit, ax: Axis, x: number, y: number, z: number, s: number, t: number, c: string, f: Look = {}) {
  for (const a of [0, Q]) {
    if (ax === 'z') k.deco(s, s, t, c, x, y - s / 2, z, { rz: a, ...f });
    else k.deco(t, s, s, c, x, y - s / 2, z, { rx: a, ...f });
  }
}

type Lantern = { c?: string; mon?: 0 | 2 | 4; light?: boolean; i?: number };
/**
 * A ribbed paper lantern, its middle at y and `r` from its middle to its widest. A crest on two or four sides, and a
 * light at night unless `light` is false.
 */
export function chochin(
  k: Kit,
  x: number,
  y: number,
  z: number,
  r: number,
  { c = paper, mon = 2, light = true, i = 5 }: Lantern = {},
) {
  const h = r * 2.7;
  const profile = [0.64, 0.9, 1, 0.9, 0.64];
  const bottom = y - h / 2;
  profile.forEach((p, j) => k.deco(2 * r * p, h / 5 + 0.003, 2 * r * p, c, x, bottom + (j * h) / 5, z, glow));
  for (let j = 1; j < 5; j++) {
    const p = Math.max(profile[j - 1], profile[j]) * 2 * r + 0.03;
    k.deco(p, Math.max(0.018, r * 0.05), p, paperRib, x, bottom + (j * h) / 5 - r * 0.025, z, glow);
  }
  k.deco(1.3 * r, r * 0.24, 1.3 * r, lacquer, x, y + h / 2, z);
  k.deco(1.3 * r, r * 0.24, 1.3 * r, lacquer, x, bottom - r * 0.24, z);
  k.deco(0.7 * r, r * 0.12, 0.7 * r, gold, x, y + h / 2 + r * 0.24, z);
  const faces = [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ].slice(0, mon);
  for (const [dx, dz] of faces) {
    const ax: Axis = dx ? 'x' : 'z';
    star(k, ax, x + dx * (r + 0.012), y + r * 0.42, z + dz * (r + 0.012), r * 0.84, 0.02, verm, glow);
    disc(k, ax, x + dx * (r + 0.02), y, z + dz * (r + 0.02), r * 0.24, 0.02, cream, glow, 3);
  }
  k.deco(0.03, r * 0.5, 0.03, tassel, x, bottom - r * 0.74, z, { breeze: 0.35 });
  k.deco(r * 0.2, r * 0.55, r * 0.2, tassel, x, bottom - r * 1.25, z, { breeze: 0.6 });
  if (light) k.lamps.push({ x, y, z, i, night: true });
}
/** A lantern on a cord from something whose underside is at `top`, its top `drop` below that. */
export function hung(k: Kit, x: number, top: number, z: number, drop: number, r: number, lantern: Lantern = {}) {
  const y = top - drop - r * 1.59;
  k.deco(0.035, drop, 0.035, lacquer, x, top - drop, z);
  chochin(k, x, y, z, r, lantern);
}

/** How far each course of a roof steps in from the one below. */
const STEPS = [0.62, 0.5, 0.42, 0.36, 0.31, 0.27, 0.24, 0.22, 0.2];
type Eaves = { x: number; y: number; z: number; w: number; d: number };
type Courses = { hole?: Rect; until: number; t: number; tiles: string[] };

/** The tiles, course on course. Returns the size of the last and the height of its top. */
function courses(k: Kit, { x, y, z, w, d }: Eaves, { hole, until, t, tiles }: Courses) {
  let lw = w;
  let ld = d;
  let top = y;
  for (let i = 0; ; i++) {
    const r: Rect = [x - lw / 2, z - ld / 2, x + lw / 2, z + ld / 2];
    for (const [a, b, c, e] of hole ? cut(r, [hole]) : [r])
      k.span(a, top, b, c, top + t, e, tiles[i % 2], { off: true });
    top += t;
    const s = STEPS[Math.min(i, STEPS.length - 1)];
    const nextW = lw - 2 * s;
    const nextD = ld - 2 * s;
    if (Math.min(lw, ld) - 2 * s < until) break;
    if (hole && (nextW < hole[2] - hole[0] + 0.8 || nextD < hole[3] - hole[1] + 0.8)) break;
    lw = nextW;
    ld = nextD;
  }
  return { top, lw, ld };
}

/** Ribs down the lowest course, ending in round tiles along the eaves. */
function eaveRibs(k: Kit, { x, y, z, w, d }: Eaves, t: number) {
  for (const side of ['n', 's', 'e', 'w'] as Side[]) {
    const [i, j] = OUT[side];
    const l = i ? d : w;
    const s0 = STEPS[0];
    for (let u = -l / 2 + 0.6; u <= l / 2 - 0.6; u += 0.5) {
      const ex = i ? x + (i * w) / 2 : x + u;
      const ez = j ? z + (j * d) / 2 : z + u;
      if (i) {
        k.deco(s0, 0.07, 0.13, ink2, ex - (i * s0) / 2, y + t, ez);
        k.deco(0.04, 0.17, 0.17, tileEnd, ex + i * 0.02, y + 0.03, ez);
      } else {
        k.deco(0.13, 0.07, s0, ink2, ex, y + t, ez - (j * s0) / 2);
        k.deco(0.17, 0.17, 0.04, tileEnd, ex, y + 0.03, ez + j * 0.02);
      }
    }
  }
}

/** The lifted corners, each at the end of a hip, tipped in gold and hung with a bell if there are `bells`. */
function corners(
  k: Kit,
  { x, y, z, w, d }: Eaves,
  top: { top: number; lw: number; ld: number },
  t: number,
  bells: boolean,
) {
  for (const cx of both) {
    for (const cz of both) {
      const tip: P3 = [x + cx * (w / 2 + 0.32), y + t + 0.44, z + cz * (d / 2 + 0.32)];
      link(k, [x + cx * (w / 2 - 0.7), y + t / 2, z + cz * (d / 2 - 0.7)], tip, 0.42, t, ink);
      link(
        k,
        [x + cx * (w / 2 - 0.3), y + t + 0.06, z + cz * (d / 2 - 0.3)],
        [x + (cx * top.lw) / 2, top.top + 0.04, z + (cz * top.ld) / 2],
        0.24,
        0.16,
        bells ? gold : inkDark,
      );
      k.deco(0.2, 0.2, 0.2, gold, tip[0], tip[1] - 0.02, tip[2]);
      if (bells) {
        k.deco(0.03, 0.3, 0.03, gold, tip[0], tip[1] - 0.32, tip[2]);
        k.deco(0.17, 0.17, 0.17, gold, tip[0], tip[1] - 0.48, tip[2]);
        k.deco(0.1, 0.24, 0.015, cx + cz ? cream : mint, tip[0], tip[1] - 0.74, tip[2], { breeze: 0.9 });
      }
    }
  }
}

/** The ridge along the top of a roof `lw` by `ld` there, its ends turned up in gold. */
function ridge(k: Kit, x: number, z: number, { top, lw, ld }: { top: number; lw: number; ld: number }) {
  const along = lw >= ld;
  const l = Math.max(lw, ld) - Math.min(lw, ld) + 0.5;
  if (along) k.off(l, 0.34, 0.5, inkDark, x, top, z);
  else k.off(0.5, 0.34, l, inkDark, x, top, z);
  for (const s of both) {
    const ex = along ? x + (s * l) / 2 : x;
    const ez = along ? z : z + (s * l) / 2;
    k.deco(0.42, 0.52, 0.42, inkDark, ex, top, ez);
    link(
      k,
      [ex, top + 0.42, ez],
      [along ? ex + s * 0.32 : ex, top + 0.92, along ? ez : ez + s * 0.32],
      0.14,
      0.18,
      gold,
    );
  }
}

type RoofOptions = { hole?: Rect; until?: number; ribs?: boolean; bells?: boolean; t?: number };
/**
 * A flared tiled roof with lifted corners, its eaves w by d at y. It climbs until its narrow side would be under
 * `until`, then ends in a ridge, or flat if `until` is wide or it has a hole. Solid, but not to be stood on. Returns
 * the height of its top.
 */
export function roof(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  { hole, until = 0.9, ribs = true, bells = false, t = 0.22 }: RoofOptions = {},
) {
  const eaves = { x, y, z, w, d };
  // Only the station carries bells. Its copper roofs have turned the colour of the train.
  const tiles = bells ? ['#197c77', '#238e84'] : [ink, ink2];
  const last = courses(k, eaves, { hole, until, t, tiles });
  // A gold line under the eaves, and round tile ends along them.
  for (const s of both) {
    k.deco(w - 0.3, 0.06, 0.08, gold, x, y - 0.06, z + s * (d / 2 - 0.12));
    k.deco(0.08, 0.06, d - 0.3, gold, x + s * (w / 2 - 0.12), y - 0.06, z);
  }
  if (ribs) eaveRibs(k, eaves, t);
  corners(k, eaves, last, t, bells);
  if (!hole && until < 1.5) ridge(k, x, z, last);
  return last.top;
}

/** A vermilion pillar on a stone footing, up to `top`. */
export function pillar(k: Kit, x: number, z: number, top: number, w = 0.56) {
  k.off(0.92, 0.28, 0.92, stone, x, 0, z);
  k.deco(w + 0.1, 0.45, w + 0.1, lacquer, x, 0.28, z);
  k.off(w, top - 0.28, w, verm, x, 0.28, z);
  k.deco(w + 0.06, 0.1, w + 0.06, gold, x, top - 0.55, z);
  k.deco(w + 0.06, 0.06, w + 0.06, gold, x, 0.73, z);
}

/** A vermilion gate whose beams run along an axis, its posts `span` apart and `h` high. */
export function torii(k: Kit, ax: Axis, x: number, y: number, z: number, span: number, h: number, rope = false) {
  const at = (u: number): [number, number] => (ax === 'x' ? [x + u, z] : [x, z + u]);
  const bar = (l: number, hh: number, t: number, c: string, yy: number, off = true) =>
    ax === 'x'
      ? k.box(l, hh, t, c, x, yy, z, { off: !!off, deco: !off })
      : k.box(t, hh, l, c, x, yy, z, { off: !!off, deco: !off });
  for (const s of both) {
    const [px, pz] = at((s * span) / 2);
    k.off(0.42, h, 0.42, verm, px, y, pz);
    k.deco(0.52, 0.42, 0.52, lacquer, px, y, pz);
    k.deco(0.48, 0.08, 0.48, gold, px, y + 0.42, pz);
    const [ex, ez] = at(s * (span / 2 + 1.05));
    const [fx, fz] = at(s * (span / 2 + 0.55));
    link(k, [fx, y + h + 0.15, fz], [ex, y + h + 0.48, ez], 0.4, 0.3, lacquer);
  }
  bar(span + 1.1, 0.3, 0.32, verm, y + h - 0.95);
  bar(span + 1.1, 0.2, 0.36, verm, y + h - 0.2, false);
  bar(span + 1.2, 0.3, 0.44, lacquer, y + h, false);
  k.deco(0.22, 0.62, 0.22, verm, x, y + h - 0.65, z);
  if (ax === 'x') k.deco(0.6, 0.5, 0.26, lacquer, x, y + h - 0.6, z);
  else k.deco(0.26, 0.5, 0.6, lacquer, x, y + h - 0.6, z);
  if (ax === 'x') k.deco(0.44, 0.34, 0.28, gold, x, y + h - 0.52, z);
  else k.deco(0.28, 0.34, 0.44, gold, x, y + h - 0.52, z);
  if (rope) strawRope(k, ax, x, y + h - 1.05, z, span);
}

/** A straw rope sagging between a gate's posts, hung with white paper. */
function strawRope(k: Kit, ax: Axis, x: number, y: number, z: number, span: number) {
  const at = (u: number): [number, number] => (ax === 'x' ? [x + u, z] : [x, z + u]);
  const sag = (u: number) => -0.28 * (1 - ((2 * u) / span) ** 2);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const u0 = -span / 2 + (i * span) / n;
    const u1 = u0 + span / n;
    const [ax0, az0] = at(u0);
    const [ax1, az1] = at(u1);
    link(k, [ax0, y + sag(u0), az0], [ax1, y + sag(u1), az1], 0.16, 0.16, '#d9c07a');
    if (i % 2 === 0) continue;
    const middle = (u0 + u1) / 2;
    const [mx, mz] = at(middle);
    k.deco(0.12, 0.34, 0.03, white, mx, y - 0.42 + sag(middle), mz + (ax === 'x' ? 0.06 : 0), { breeze: 0.5 });
  }
}

/** A trunk or suitcase with straps, brass corners and travel stickers. */
export function bag(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number, c: string, trim: string) {
  k.off(w, h, d, c, x, y, z);
  for (const s of both) k.deco(0.1, h + 0.02, d + 0.02, timberDark, x + s * w * 0.28, y, z);
  for (const a of both) {
    for (const b of both)
      k.deco(0.1, 0.1, 0.1, trim, x + a * (w / 2 - 0.03), y + (b > 0 ? h - 0.1 : 0), z + d / 2 - 0.03);
  }
  k.deco(0.24, 0.06, 0.06, trim, x, y + h / 2, z + d / 2 + 0.02);
  k.deco(0.3, 0.04, 0.08, timberDark, x, y + h, z);
  const stickers = [verm, gold, mint, cream, '#6f8fd8'];
  for (let n = 0; n < 3; n++)
    k.deco(
      k.rnd(0.14, 0.22),
      k.rnd(0.1, 0.16),
      0.012,
      stickers[(n + Math.round(w * 10)) % 5],
      x + w * (n * 0.25 - 0.36),
      y + h * 0.3 + (n % 2) * 0.12,
      z + d / 2 + 0.006,
      { rz: k.rnd(-0.2, 0.2) },
    );
}
