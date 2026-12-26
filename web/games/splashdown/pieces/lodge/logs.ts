// The logs, boards and river stone that the parks are built of.
import {
  C,
  cut,
  door,
  FLOOR,
  hash,
  type Kit,
  type Opening,
  type Rect,
  type Side,
  win,
} from '../../../../engine/kit.ts';
import { both, outsideStairs, word } from '../../../../engine/pieces/parts.ts';
import { choice, gaps, num, openings, upstairs, yes } from '../../../../engine/pieces/piece.ts';
import type { Values } from '../piece.ts';

export const LOG = '#7a5136';
export const SEAM = '#54361f';
export const BEAM = '#5c3c26';
export const ROOF = '#2f6a55';
export const RIDGE = '#255444';
export const BOARD = '#54371f';
export const PALE = '#f7ecd0';
export const PLANK = '#b0834f';
export const RIVER = ['#95918a', '#aba59a', '#7f7c77', '#bab3a5', '#8b8f94'];
export type Ops = Record<Side, Opening[]>;
export const SIDES = ['n', 's', 'e', 'w'] as const;

/** Decoration on the outside of a wall of a house `w` by `d` about 0, 0: `at` along it, `y` up, `out` proud of it. */
const face = (
  k: Kit,
  side: Side,
  w: number,
  d: number,
  at: number,
  y: number,
  l: number,
  h: number,
  t: number,
  c: string,
  out = 0,
) => {
  const along = side === 'n' || side === 's';
  const sign = side === 's' || side === 'e' ? 1 : -1;
  const v = sign * ((along ? d : w) / 2 + t / 2 + out);
  if (along) k.deco(l, h, t, c, at, y, v);
  else k.deco(t, h, l, c, v, y, at);
};

/** River stones `h` high round the foot of a wall, with the ways through it left clear. */
export function stones(k: Kit, side: Side, w: number, d: number, ops: Opening[], h: number, seed: number) {
  const half = (side === 'n' || side === 's' ? w : d) / 2 + 0.12;
  const holes: Rect[] = ops.map(([at, l, lo, hi]) => [at - l / 2 - 0.1, lo - 0.16, at + l / 2 + 0.1, hi]);
  for (let j = 0, y = 0; y < h - 0.05; j++, y += 0.45) {
    for (const [a, lo, b, hi] of cut([-half, y, half, Math.min(h, y + 0.45)], holes)) {
      if (hi - lo < 0.1) continue;
      for (let u = a, i = 0; u < b - 0.02; i++) {
        const l = b - u < 1.6 ? b - u : 0.75 + 0.75 * hash(i, j, seed);
        face(
          k,
          side,
          w,
          d,
          u + l / 2,
          lo,
          l,
          hi - lo,
          0.12 + 0.07 * hash(i, j, seed + 3),
          RIVER[Math.floor(5 * hash(i, j, seed + 7))],
        );
        u += l;
      }
    }
  }
}

/** The logs of one storey, as dark seams between them, and their ends crossing at the corners. */
export function logs(k: Kit, side: Side, w: number, d: number, ops: Opening[], y: number, from: number) {
  const half = (side === 'n' || side === 's' ? w : d) / 2;
  for (let v = from; v < FLOOR - 0.1; v += 0.5) {
    for (const [a, lo, b, hi] of cut(
      [-half + 0.05, v, half - 0.05, v + 0.07],
      ops.map(([at, l, lo, hi]) => [at - l / 2 - 0.12, lo - 0.16, at + l / 2 + 0.12, hi + 0.16]),
    )) {
      if (hi - lo > 0.05) face(k, side, w, d, (a + b) / 2, y + lo, b - a, 0.07, 0.035, SEAM);
    }
  }
}

/**
 * A brown board with cream letters that faces south, or north with `s` -1, its foot at y. A name of two words goes on
 * two lines.
 */
export function board(k: Kit, text: string, x: number, y: number, z: number, size: number, s = 1, solid = false) {
  const rows = text.split(' ').reduce<string[]>((l, t) => {
    if (l.length && (l.at(-1)! + t).length < 9) l[l.length - 1] += ` ${t}`;
    else l.push(t);
    return l;
  }, []);
  const w = (4 * Math.max(...rows.map(r => r.length)) + 3) * size;
  const h = (rows.length * 7 + 1) * size;
  if (solid) k.off(w, h, 0.24, BOARD, x, y, z);
  else k.deco(w, h, 0.12, BOARD, x, y, z);
  for (const f of solid ? both : [s]) {
    k.deco(w - size, size * 0.35, 0.04, PALE, x, y + size * 0.4, z + f * (solid ? 0.13 : 0.07));
    k.deco(w - size, size * 0.35, 0.04, PALE, x, y + h - size * 0.75, z + f * (solid ? 0.13 : 0.07));
    rows.forEach((r, i) => word(k, r, x, y + h - size * (4 + i * 7), z + f * (solid ? 0.14 : 0.08), size, PALE, f));
  }
  return [w, h];
}

/** A stepped gable roof over `w` by `d`, eaves at y, its ridge along the longer side. Returns the height of its top. */
export function gable(
  k: Kit,
  w: number,
  d: number,
  y: number,
  x = 0,
  z = 0,
  over = 0.7,
  steps = 6,
  rise = 0.55,
  alongX = w >= d,
  ends = over,
) {
  const span = (alongX ? d : w) + over * 2;
  const l = (alongX ? w : d) + ends * 2;
  for (let i = 0; i < steps; i++) {
    const s = span * (1 - i / steps);
    k.off(alongX ? l : s, rise, alongX ? s : l, i % 2 ? '#2b624e' : ROOF, x, y + i * rise, z);
    // Logs show in the gable ends.
    for (const e of both) {
      if (s > 2.4) {
        const m = s - 1.5;
        const q = e * (l / 2 - 0.02);
        k.deco(
          alongX ? 0.12 : m,
          rise - 0.08,
          alongX ? m : 0.12,
          i % 2 ? LOG : BEAM,
          x + (alongX ? q : 0),
          y + i * rise,
          z + (alongX ? 0 : q),
        );
      }
    }
  }
  k.deco(alongX ? l + 0.1 : 0.5, 0.22, alongX ? 0.5 : l + 0.1, RIDGE, x, y + steps * rise - 0.04, z);
  for (const e of both)
    k.deco(
      alongX ? l : 0.18,
      0.24,
      alongX ? 0.18 : l,
      BEAM,
      x + (alongX ? 0 : e * (span / 2 + 0.02)),
      y - 0.08,
      z + (alongX ? e * (span / 2 + 0.02) : 0),
    );
  return y + steps * rise;
}

/** A river stone chimney from the ground to `h`, its middle at x, z. */
export function chimney(k: Kit, x: number, z: number, h: number, w = 1.5, d = 1.1, y = 0) {
  k.off(w, h, d, RIVER[1], x, y, z);
  for (let v = 0.1, i = 0; v < h - 0.3; v += 0.62, i++) {
    for (const side of both) {
      k.deco(
        w * 0.46,
        0.5,
        d + 0.1,
        RIVER[Math.floor(5 * hash(i, side, 41))],
        x + side * w * (0.25 + 0.03 * hash(i, 1, 43)),
        y + v,
        z,
      );
      if (i % 2)
        k.deco(w + 0.1, 0.42, d * 0.44, RIVER[Math.floor(5 * hash(i, side, 47))], x, y + v + 0.05, z + side * d * 0.25);
    }
  }
  k.off(w + 0.3, 0.3, d + 0.3, RIVER[2], x, y + h, z);
  k.deco(0.4, 0.1, 0.4, C.ink, x, y + h + 0.32, z, { emit: 'smoke' });
}

/** A fire in a stone hearth against a wall, open to `out`. */
export function hearth(k: Kit, x: number, z: number, y: number, out: Side, w = 2.2) {
  const along = out === 'n' || out === 's';
  const s = out === 's' || out === 'e' ? 1 : -1;
  const put = (
    l: number,
    h: number,
    t: number,
    c: string,
    u: number,
    v: number,
    o: number,
    solid = false,
    glow = false,
  ) =>
    k[solid ? 'off' : 'deco'](
      along ? l : t,
      h,
      along ? t : l,
      c,
      x + (along ? u : s * o),
      y + v,
      z + (along ? s * o : u),
      { glow },
    );
  put(w, 1.5, 0.7, RIVER[0], 0, 0, 0.35, true);
  put(w + 0.3, 0.16, 0.86, BEAM, 0, 1.5, 0.38);
  put(w * 0.6, 1.4, 0.5, RIVER[1], 0, 1.62, 0.25);
  put(w * 0.55, 0.8, 0.06, '#241b18', 0, 0.15, 0.7);
  put(w * 0.4, 0.4, 0.08, '#ff9a3c', 0, 0.2, 0.71, false, true);
  put(w * 0.2, 0.55, 0.08, '#ffd46a', 0, 0.2, 0.72, false, true);
  k.lamps.push({ x: x + (along ? 0 : s * 1.2), y: y + 0.9, z: z + (along ? s * 1.2 : 0), i: 4 });
}

/** Log posts on stone feet under a shed roof, along one side of a house. */
export function porch(k: Kit, side: 'n' | 's', w: number, d: number, ops: Opening[]) {
  const s = side === 's' ? 1 : -1;
  const deep = 2.4;
  const z = s * (d / 2 + deep / 2);
  const edge = s * (d / 2 + deep - 0.25);
  const n = Math.max(2, Math.round(w / 3.4));
  const xs = Array.from({ length: n + 1 }, (_, i) => -w / 2 + 0.2 + (i * (w - 0.4)) / n);
  k.deco(w, 0.05, deep, PLANK, 0, 0, z);
  k.off(w + 0.9, 0.22, deep + 0.35, ROOF, 0, 2.62, z + s * 0.17);
  k.off(w + 0.9, 0.2, deep * 0.55, '#2b624e', 0, 2.84, s * (d / 2 + deep * 0.28));
  const blocked = (a: number, b: number) =>
    ops.some(o => o[2] < 0.6 && a < o[0] + o[1] / 2 + 0.3 && b > o[0] - o[1] / 2 - 0.3);
  xs.forEach((x, i) => {
    if (!blocked(x - 0.2, x + 0.2)) {
      k.off(0.28, 2.62, 0.28, BEAM, x, 0, edge);
      k.off(0.62, 0.7, 0.62, RIVER[i % 5], x, 0, edge);
      for (const t of both) {
        if (Math.abs(x + t * 0.5) < w / 2) k.deco(0.9, 0.14, 0.14, BEAM, x + t * 0.38, 2.2, edge, { rz: t * 0.7 });
      }
    }
    const q = xs[i + 1];
    if (q !== undefined && !blocked(x, q)) {
      k.off(q - x - 0.5, 0.14, 0.14, PLANK, (x + q) / 2, 0.72, edge);
      k.deco(q - x - 0.5, 0.12, 0.12, PLANK, (x + q) / 2, 0.34, edge);
    }
  });
  k.hang(0, 2.62, z, 0.4);
}

export const RUGS = ['#a63f30', '#2f6a55', '#3b5f8f', '#b5762f'];
export const table = (k: Kit, x: number, y: number, z: number, l: number) => {
  k.off(l, 0.14, 1, PLANK, x, y + 0.86, z);
  for (const side of both) {
    k.off(l, 0.48, 0.38, LOG, x, y, z + side * 0.98);
    k.off(0.18, 0.86, 0.8, BEAM, x + side * (l / 2 - 0.4), y, z);
  }
  for (let u = -l / 2 + 0.5; u < l / 2; u += 1)
    k.deco(0.28, 0.05, 0.28, PALE, x + u, y + 1, z + 0.22 * (Math.round(u) % 2 ? 1 : -1));
};
export const bunk = (k: Kit, x: number, y: number, z: number, c: string) => {
  for (const v of [0.3, 1.5]) {
    k.off(2.2, 0.22, 1, PLANK, x, y + v, z);
    k.deco(2.1, 0.2, 0.94, PALE, x, y + v + 0.22, z);
    k.deco(1.45, 0.24, 0.98, c, x + 0.32, y + v + 0.21, z);
  }
  for (const side of both) {
    for (const t of both) k.off(0.14, 2.1, 0.14, BEAM, x + side * 1.08, y, z + t * 0.48);
  }
};

export const PARK_HOUSE = {
  w: num(8, 5, 18, 0.5),
  d: num(6, 5, 14, 0.5),
  storeys: num(1, 1, 3, 1),
  roof: choice('gable', 'gable', 'flat'),
  n: openings(door()),
  e: openings(win()),
  s: openings(door()),
  west: openings(win()),
  upN: upstairs(),
  upE: upstairs(),
  upS: upstairs(),
  upWest: upstairs(),
  porch: choice('none', 'none', 's', 'n', 'both'),
  balcony: yes(false),
  chimney: choice('none', 'none', 'e', 'w', 'n'),
  at: num(0, -6, 6, 0.1),
  stair: choice<Side | 'any'>('any', 'any', 'n', 'e', 's', 'w'),
  gaps: gaps(),
  sign: choice(
    'none',
    'none',
    'RANGER',
    'LODGE',
    'MESS HALL',
    'CABIN',
    'CANOES',
    'CRAFTS',
    'KEEPER',
    'ASSAY',
    'MILL',
    'WASH HOUSE',
    'MUSEUM',
    'STORE',
    'OFFICE',
  ),
  fire: yes(false),
  inside: choice('none', 'none', 'bunks', 'mess', 'office', 'lounge', 'canoes', 'workshop'),
};

/** What a level has chosen for one. */
export type House = Values<typeof PARK_HOUSE>;

export function sign(k: Kit, { sign: text, d, porch: side }: House, walk: boolean) {
  const over = side === 's' || side === 'both';
  if (walk) board(k, text, 0, 3.1, d / 2 + 2.5, 0.13);
  else if (over) board(k, text, 0, 2.75, d / 2 + 2.72, 0.13);
  else board(k, text, 0, 2.5, d / 2 + 0.12, 0.13);
}

/** A walk along the front upstairs, on posts where they are not in the way of a door, and its own stairs. */
export function balcony(k: Kit, v: House) {
  const { d, w } = v;
  const z = d / 2 + 1.2;
  k.box(w, 0.3, 2.4, PLANK, 0, FLOOR - 0.3, z);
  k.railing(
    [-w / 2, d / 2, w / 2, d / 2 + 2.4],
    FLOOR,
    [
      ['n', 0, w],
      ['w', 0, 1.9],
    ],
    0.9,
    BEAM,
  );
  for (const x of [-w / 2 + 0.2, ...(w > 9 ? [-w / 6, w / 6] : []), w / 2 - 0.2]) {
    if (!v.s.some(o => o[2] < 0.6 && Math.abs(x - o[0]) < o[1] / 2 + 0.4)) {
      k.off(0.3, FLOOR - 0.3, 0.3, BEAM, x, 0, d / 2 + 2.15);
      k.off(0.62, 0.6, 0.62, RIVER[1], x, 0, d / 2 + 2.15);
    }
  }
  outsideStairs(k, -w / 2 - 0.85, z, FLOOR, 1.7, 'n', PLANK);
}

export const DEEP = 14;
