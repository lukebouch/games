// Splashdown's national park buildings, one family: dark logs on river stone, green roofs, brown signs with cream
// letters, split rails and the same lamp.
import { C, FLOOR, type Kit, type Opening, type Rect, type Side, cut, door, hash, win } from '../../../engine/kit.ts';
import { both, outsideStairs, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, gaps, num, openings, upstairs, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

export const LOG = '#7a5136';
export const SEAM = '#54361f';
export const BEAM = '#5c3c26';
export const ROOF = '#2f6a55';
export const RIDGE = '#255444';
export const BOARD = '#54371f';
export const PALE = '#f7ecd0';
export const PLANK = '#b0834f';
export const RIVER = ['#95918a', '#aba59a', '#7f7c77', '#bab3a5', '#8b8f94'];
type Ops = Record<Side, Opening[]>;
const SIDES = ['n', 's', 'e', 'w'] as const;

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
function stones(k: Kit, side: Side, w: number, d: number, ops: Opening[], h: number, seed: number) {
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
function logs(k: Kit, side: Side, w: number, d: number, ops: Opening[], y: number, from: number) {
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
function board(k: Kit, text: string, x: number, y: number, z: number, size: number, s = 1, solid = false) {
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
function gable(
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
function chimney(k: Kit, x: number, z: number, h: number, w = 1.5, d = 1.1, y = 0) {
  k.off(w, h, d, RIVER[1], x, y, z);
  for (let v = 0.1, i = 0; v < h - 0.3; v += 0.62, i++) {
    for (const s of both) {
      k.deco(
        w * 0.46,
        0.5,
        d + 0.1,
        RIVER[Math.floor(5 * hash(i, s, 41))],
        x + s * w * (0.25 + 0.03 * hash(i, 1, 43)),
        y + v,
        z,
      );
      if (i % 2)
        k.deco(w + 0.1, 0.42, d * 0.44, RIVER[Math.floor(5 * hash(i, s, 47))], x, y + v + 0.05, z + s * d * 0.25);
    }
  }
  k.off(w + 0.3, 0.3, d + 0.3, RIVER[2], x, y + h, z);
  k.deco(0.4, 0.1, 0.4, C.ink, x, y + h + 0.32, z, { emit: 'smoke' });
}
/** A fire in a stone hearth against a wall, open to `out`. */
function hearth(k: Kit, x: number, z: number, y: number, out: Side, w = 2.2) {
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
function porch(k: Kit, side: 'n' | 's', w: number, d: number, ops: Opening[]) {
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

const RUGS = ['#a63f30', '#2f6a55', '#3b5f8f', '#b5762f'];
const table = (k: Kit, x: number, y: number, z: number, l: number) => {
  k.off(l, 0.14, 1, PLANK, x, y + 0.86, z);
  for (const s of both) {
    k.off(l, 0.48, 0.38, LOG, x, y, z + s * 0.98);
    k.off(0.18, 0.86, 0.8, BEAM, x + s * (l / 2 - 0.4), y, z);
  }
  for (let u = -l / 2 + 0.5; u < l / 2; u += 1)
    k.deco(0.28, 0.05, 0.28, PALE, x + u, y + 1, z + 0.22 * (Math.round(u) % 2 ? 1 : -1));
};
const bunk = (k: Kit, x: number, y: number, z: number, c: string) => {
  for (const v of [0.3, 1.5]) {
    k.off(2.2, 0.22, 1, PLANK, x, y + v, z);
    k.deco(2.1, 0.2, 0.94, PALE, x, y + v + 0.22, z);
    k.deco(1.45, 0.24, 0.98, c, x + 0.32, y + v + 0.21, z);
  }
  for (const s of both) {
    for (const t of both) k.off(0.14, 2.1, 0.14, BEAM, x + s * 1.08, y, z + t * 0.48);
  }
};
/**
 * What is in a room `w` by `d`, all of it in the middle and clear of the stairs, except the bunks of a cabin with one
 * floor, which are in the corners no door is by.
 */
function furnish(k: Kit, kind: string, w: number, d: number, y: number, ops?: Ops) {
  const rug = (l: number, b: number, c: string) => {
    k.deco(l, 0.05, b, c, 0, y + 0.04, 0);
    k.deco(l - 0.6, 0.06, b - 0.6, PALE, 0, y + 0.04, 0);
    k.deco(l - 0.9, 0.07, b - 0.9, c, 0, y + 0.04, 0);
  };
  if (kind === 'bunks') {
    const X = w / 2 - 1.6;
    const Z = d / 2 - 1;
    const near = (o: Opening[], a: number, b: number) =>
      o.some(q => q[2] < 0.6 && q[0] + q[1] / 2 > a - 0.2 && q[0] - q[1] / 2 < b + 0.2);
    if (ops) {
      for (const i of both) {
        for (const j of both) {
          if (
            !near(ops[j > 0 ? 's' : 'n'], i * X - 1.2, i * X + 1.2) &&
            !near(ops[i > 0 ? 'e' : 'w'], j * Z - 0.6, j * Z + 0.6)
          )
            bunk(k, i * X, y, j * Z, RUGS[(i + 1 + (j + 1) / 2 + Math.round(w)) % 4]);
        }
      }
    } else {
      for (const s of both) bunk(k, s * (w > 9 ? 1.4 : 0), y, w > 9 ? 0 : s * 0.55, RUGS[s + 1]);
    }
    if (ops) rug(2.4, 1.8, RUGS[Math.round(w + d) % 4]);
  } else if (kind === 'mess') {
    const n = d > 9 ? both : [0];
    const l = Math.min(6, w - 6.4);
    for (const i of n) table(k, 0, y, i * 1.5, l);
  } else if (kind === 'office') {
    rug(3.4, 2.4, RUGS[1]);
    k.off(2, 0.9, 1, BEAM, 0, y, 0);
    k.deco(2.1, 0.08, 1.1, PLANK, 0, y + 0.9, 0);
    k.deco(1.4, 0.03, 0.8, '#cfe0b0', 0, y + 0.98, 0);
    k.deco(0.5, 0.04, 0.3, '#7fc4dc', 0.2, y + 0.99, 0.1);
    k.off(0.6, 0.5, 0.6, LOG, 0, y, -0.95);
  } else if (kind === 'lounge') {
    rug(3.6, 2.8, RUGS[0]);
    k.off(1.2, 0.5, 0.8, PLANK, 0, y, 0);
    for (const s of both) {
      k.off(0.9, 0.5, 1.3, RUGS[1], s * 1.4, y, 0);
      k.off(0.25, 1.05, 1.3, RUGS[1], s * 1.75, y, 0);
    }
  } else if (kind === 'canoes') {
    for (const v of [0.35, 1.25]) {
      for (const s of both) k.off(0.16, 1.4, 1.2, BEAM, s * 1.1, y, 0);
      k.off(3.6, 0.45, 0.85, v < 1 ? '#c2432f' : '#1f7d78', 0, y + v, 0);
      k.deco(3.3, 0.06, 0.5, C.dark, 0, y + v + 0.45, 0);
    }
  } else if (kind === 'workshop') {
    k.off(3, 0.95, 1, PLANK, 0, y, 0);
    k.deco(0.5, 0.35, 0.4, C.steel, -0.9, y + 0.95, 0);
    k.off(0.8, 1.1, 0.8, '#b07a44', 1.1, y, 1.1);
    k.deco(0.9, 0.12, 0.3, '#e0b45c', 0.5, y + 0.95, 0.1);
  }
}

const parkHouse = {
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
/**
 * Any log building of the parks. `balcony` is a walk along the front upstairs with its own way up from outside, reached
 * through a front door of the first floor.
 */
piece('Buildings', 'ground', 'Park house', parkHouse, (k, v) => {
  const { w, d, storeys } = v;
  const ops: Ops = { n: v.n, s: v.s, e: v.e, w: v.west };
  const deck = v.balcony && storeys > 1;
  const up: Partial<Ops> = {};
  for (const [s, o] of [
    ['n', v.upN],
    ['e', v.upE],
    ['s', v.upS],
    ['w', v.upWest],
  ] as const) {
    if (o) up[s] = o;
  }
  if (deck && !v.upS) up.s = [door(-w / 2 + 2), win(w / 2 - 2.2)];
  const flat = v.roof === 'flat';
  const top = k.house(0, 0, w, d, {
    fl: storeys,
    r: flat ? 'flat' : 'none',
    c: LOG,
    rc: ROOF,
    n: v.n,
    s: v.s,
    e: v.e,
    w: v.west,
    up,
    stair: v.stair === 'any' ? undefined : v.stair,
    inner: false,
    floor: PLANK,
    deck: '#8c6a45',
    gaps: v.gaps,
    parapet: 0.9,
  });
  const at = (s: Side, f: number) => (f ? (up[s] ?? ops[s].map(q => win(q[0]))) : ops[s]);
  SIDES.forEach((s, i) => {
    stones(k, s, w, d, ops[s], 0.9, i * 11 + Math.round(w * 2));
    for (let f = 0; f < storeys; f++) logs(k, s, w, d, at(s, f), f * FLOOR, f ? 0.4 : 1.1);
  });
  if (!flat) {
    gable(k, w, d, top);
    k.deco(w - 0.8, 0.05, d - 0.8, PLANK, 0, top - 0.05, 0);
    for (let x = -w / 2 + 2; x < w / 2 - 1; x += 2.4) k.deco(0.22, 0.2, d - 0.8, BEAM, x, top - 0.25, 0);
  }
  for (let f = 0; f < storeys; f++) k.lamp(0, f * FLOOR + (f < storeys - 1 ? 2.6 : flat ? 2.5 : 2.55), 0, 9);
  if (v.inside !== 'none') {
    for (let f = 0; f < storeys; f++)
      furnish(
        k,
        v.inside === 'bunks' || !f ? v.inside : v.inside === 'mess' || v.inside === 'canoes' ? 'bunks' : 'lounge',
        w,
        d,
        f * FLOOR,
        storeys > 1 || flat ? undefined : ops,
      );
  }
  if (v.porch === 's' || v.porch === 'both') {
    if (!deck) porch(k, 's', w, d, v.s);
  }
  if (v.porch === 'n' || v.porch === 'both') porch(k, 'n', w, d, v.n);
  if (deck) {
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
  const h = top + (flat ? 1.8 : 3.9);
  const a = v.at;
  if (v.chimney === 'e' || v.chimney === 'w') {
    const s = v.chimney === 'e' ? 1 : -1;
    chimney(k, s * (w / 2 + 0.55), a, h, 1.1, 1.7);
    if (v.fire) hearth(k, s * (w / 2 - 0.4), a, 0.04, s > 0 ? 'w' : 'e');
  }
  if (v.chimney === 'n') {
    chimney(k, a, -d / 2 - 0.55, h, 1.7, 1.1);
    if (v.fire) hearth(k, a, -d / 2 + 0.4, 0.04, 's');
  }
  if (v.sign !== 'none')
    board(
      k,
      v.sign,
      0,
      deck ? 3.1 : v.porch === 's' || v.porch === 'both' ? 2.75 : 2.5,
      d / 2 + (deck ? 2.5 : v.porch === 's' || v.porch === 'both' ? 2.72 : 0.12),
      0.13,
    );
});

/**
 * The great lodge at the snow line: a hall two storeys high with a gallery round it and a fire at each end, a stone
 * tower with stairs to a lookout, and a terrace. Its front is to the south.
 */
piece(
  'Landmarks',
  'ground',
  'Great lodge',
  {},
  k => {
    const W = 20;
    const D = 14;
    const hw = W / 2;
    const hd = D / 2;
    const T = 0.4;
    const x1 = hw - T;
    const z1 = hd - T;
    const low: Ops = {
      n: [door(-5.5, 2), door(5.5, 2)],
      s: [win(-7), win(-4), door(0, 3, 2.6), win(4), win(7)],
      e: [door(-3.6, 1.8)],
      w: [door(3.2, 1.8)],
    };
    const high: Ops = {
      n: [win(-6.5, 2), win(-2.2, 2), win(2.2, 2), win(6.5, 2)],
      s: [win(-7, 2), door(-3.6), [0, 2.6, 0.9, 2.6], win(3.6, 2), win(7, 2)],
      e: [win(3)],
      w: [win(-3), win(3)],
    };
    k.deco(W - 0.8, 0.04, D - 0.8, C.floor, 0, 0, 0);
    for (const [f, o] of [low, high].entries()) {
      const y = f * FLOOR;
      for (const s of both) {
        k.wall('x', 0, s * (hd - 0.2), W, FLOOR, o[s > 0 ? 's' : 'n'], LOG, y, T, PALE);
        k.wall('z', s * (hw - 0.2), 0, D - 0.8, FLOOR, o[s > 0 ? 'e' : 'w'], LOG, y, T, PALE);
        for (const t of both) k.off(0.7, FLOOR, 0.7, BEAM, s * (hw - 0.1), y, t * (hd - 0.1));
      }
      for (const s of SIDES) logs(k, s, W, D, o[s], y, f ? 0.4 : 1.3);
    }
    SIDES.forEach((s, i) => stones(k, s, W, D, low[s], 1.1, 71 + i * 5));
    // The gallery, up a flight at each end, looks down into the hall.
    const holes = [k.flight('w', [-x1, -4.4, x1, 1.4], 0, PLANK), k.flight('e', [-x1, -0.6, x1, 6], 0, PLANK)];
    const well: Rect = [-5.4, -2.9, 5.4, 2.9];
    k.slab([-x1, -z1, x1, z1], FLOOR, PLANK, [well, ...holes], 0.25);
    k.railing([well[0] - 0.16, well[1] - 0.16, well[2] + 0.16, well[3] + 0.16], FLOOR, [], 0.85, BEAM);
    for (const x of [-5.6, 5.6]) {
      for (const z of [-3.1, 3.1]) {
        k.off(0.5, 6, 0.5, BEAM, x, 0, z);
        k.deco(0.7, 0.8, 0.7, RIVER[1], x, 0, z);
        for (const t of both) k.deco(1.5, 0.2, 0.2, BEAM, x + t * 0.6, 5.2, z, { rz: t * 0.75 });
      }
    }
    hearth(k, 0, -z1, 0.04, 's', 3.2);
    k.deco(2.6, 4.2, 0.5, RIVER[3], 0, 1.7, -z1 + 0.25);
    for (const x of [-3, 3]) {
      k.deco(0.06, 1.2, 0.06, C.ink, x, 4.6, 0);
      k.deco(1.5, 0.16, 1.5, BEAM, x, 4.45, 0);
      for (const a of both) {
        for (const b of both) k.deco(0.18, 0.28, 0.18, '#ffe3a0', x + a * 0.6, 4.6, b * 0.6, { glow: true });
      }
      k.lamps.push({ x, y: 4.3, z: 0, i: 9 });
    }
    k.deco(3.6, 0.05, 5, '#a63f30', 0, 0.04, 1.2);
    k.deco(2.8, 0.06, 4.2, '#e0b45c', 0, 0.04, 1.2);
    k.deco(2.1, 0.07, 3.4, '#2f6a55', 0, 0.04, 1.2);
    k.deco(W - 0.8, 0.05, D - 0.8, '#c99a63', 0, 5.95, 0);
    // Settles about the fire, long tables either side and the desk, all clear of the stairs and doors.
    for (const s of both) {
      k.off(0.95, 0.5, 2.4, RUGS[1], s * 2.6, 0, -2.6);
      k.off(0.28, 1.15, 2.4, RUGS[1], s * 3.1, 0, -2.6);
      k.off(1.5, 0.5, 0.9, RUGS[0], s * 1.4, 0, 1.4);
      k.off(1.5, 1.1, 0.26, RUGS[0], s * 1.4, 0, 1.95);
    }
    table(k, -5.2, 0, 0.6, 3);
    k.off(3, 1.1, 0.8, BEAM, 5.4, 0, 0.4);
    k.deco(3.2, 0.1, 1, PLANK, 5.4, 1.1, 0.4);
    k.deco(0.5, 0.35, 0.4, C.yellow, 6.2, 1.2, 0.4);
    for (const x of [-7, 7]) {
      k.off(1.3, 0.9, 1.3, PLANK, x, FLOOR, 4.6);
      k.off(1.6, 1.15, 0.3, RUGS[2], x, FLOOR, 3.2);
    }
    for (let x = -8; x <= 8; x += 4) k.deco(0.3, 0.3, D - 0.8, BEAM, x, 5.7, 0);
    // A tall roof with a crossing gable over the door and dormers either side.
    gable(k, W + 1.1, D, 6, -0.55, 0, 1.1, 10, 0.7, true, 0);
    for (let i = 0; i < 6; i++) {
      const s = 7.6 * (1 - i / 6);
      k.off(s, 0.62, 5, i % 2 ? '#2b624e' : ROOF, 0, 6.05 + i * 0.62, hd - 0.9);
      if (s > 1.6) k.deco(s - 1.2, 0.56, 0.16, i % 2 ? LOG : BEAM, 0, 6.05 + i * 0.62, hd + 1.62);
    }
    k.deco(1.5, 1.3, 0.12, '#ffe3a0', 0, 6.5, hd + 1.74, { glow: true });
    for (const x of [-6.4, 6.4]) {
      k.off(2.2, 1.7, 3, LOG, x, 7.4, hd - 1.8);
      k.deco(1.3, 0.9, 0.1, '#ffe3a0', x, 7.8, hd - 0.27, { glow: true });
      k.off(2.9, 0.3, 3.6, ROOF, x, 9.1, hd - 1.8);
      k.off(1.7, 0.3, 3.4, RIDGE, x, 9.4, hd - 1.8);
    }
    chimney(k, 0, -hd - 0.6, 14.6, 2, 1.2);
    // The terrace, and a balcony over the door with its own stairs.
    k.deco(W, 0.06, 4.6, RIVER[3], 0, 0, hd + 2.3);
    k.box(11, 0.3, 2.8, PLANK, -0.6, FLOOR - 0.3, hd + 1.4);
    k.railing(
      [-6.1, hd, 4.9, hd + 2.8],
      FLOOR,
      [
        ['n', 0, 11],
        ['w', 0, 2],
      ],
      0.9,
      BEAM,
    );
    for (const x of [-5.7, -2.4, 2.4, 4.6]) {
      k.off(0.36, FLOOR - 0.3, 0.36, BEAM, x, 0, hd + 2.5);
      k.off(0.8, 0.9, 0.8, RIVER[Math.abs(Math.round(x)) % 5], x, 0, hd + 2.5);
    }
    outsideStairs(k, -7, hd + 1.4, FLOOR, 1.8, 'n', PLANK);
    board(k, 'LODGE', 0, 3.1, hd + 2.9, 0.2);
    // The stone tower at the east end, four storeys to a lookout.
    const tx = hw + 3;
    const tz = -3.6;
    const tops = k.house(tx, tz, 6, 6, {
      fl: 4,
      r: 'flat',
      c: RIVER[1],
      floor: PLANK,
      deck: '#8c6a45',
      n: [door(0)],
      s: [win(0)],
      e: [win(0)],
      w: [door(0, 1.8)],
      up: { w: [], n: [win(0)], s: [win(0)], e: [win(0)] },
      inner: false,
      parapet: 1,
      stair: 'e',
    });
    for (let f = 0; f < 4; f++) {
      k.lamp(tx, f * 3 + 2.5, tz, 5);
      for (let i = 0; i < 9; i++) {
        for (const s of both) {
          const u = -2.6 + 5.2 * hash(i, f, 81 + s);
          const y = f * 3 + 2.4 * hash(i, f, 83 + s);
          if (Math.abs(u) < 1.5 && y > 0.3 && y < 2.4) continue;
          k.deco(0.9, 0.45, 0.1, RIVER[i % 5], tx + u, y, tz + s * 3.03);
          k.deco(0.1, 0.45, 0.9, RIVER[(i + 2) % 5], tx + 3.03, y + 0.1, tz + u * s);
        }
      }
    }
    for (const a of both) {
      for (const b of both) k.off(0.36, 2.6, 0.36, BEAM, tx + a * 2.7, tops, tz + b * 2.7);
    }
    for (let i = 0; i < 5; i++)
      k.off(7.4 * (1 - i / 5), 0.6, 7.4 * (1 - i / 5), i % 2 ? '#2b624e' : ROOF, tx, tops + 2.6 + i * 0.6, tz);
    k.flag(tx, tops + 5.4, tz, '#f2c14a');
  },
  0,
);

/**
 * A fire lookout on four log legs: ladders by way of a landing half way, and a glazed cab with a walk round it. `h` is
 * up to its floor.
 */
piece('Landmarks', 'ground', 'Park lookout', { h: num(10, 6, 16, 0.5) }, (k, { h }) => {
  const mid = Math.round(h) / 2;
  for (const x of both) {
    for (const z of both) {
      k.off(0.45, h + 0.1, 0.45, BEAM, x * 2.3, 0, z * 2.3);
      k.off(1, 0.8, 1, RIVER[1], x * 2.3, 0, z * 2.3);
    }
  }
  for (let y = 0.6; y + 3 < h; y += 3) {
    for (const s of both) {
      for (const t of both) {
        k.deco(5.4, 0.16, 0.14, LOG, 0, y + 1.3, s * 2.3, { rz: t * 0.56 });
        k.deco(0.14, 0.16, 5.4, LOG, s * 2.3, y + 1.3, 0, { rx: t * 0.56 });
      }
    }
  }
  k.box(4.4, 0.25, 4.4, PLANK, 0, mid - 0.25, 0);
  k.railing(
    [-2.2, -2.2, 2.2, 2.2],
    mid,
    [
      ['s', 0, 1.6],
      ['n', 0, 3.3],
    ],
    0.8,
    BEAM,
  );
  k.ladder(0, 2.2, 0, mid, 's');
  k.box(7.6, 0.3, 7.6, PLANK, 0, h - 0.3, 0);
  k.ladder(0, -3.8, mid, h, 'n');
  k.railing([-3.8, -3.8, 3.8, 3.8], h, [['n', 0, 1.6]], 0.9, BEAM);
  k.box(3.6, 0.25, 3.4, PLANK, 0, mid - 0.25, -3.9);
  k.railing([-1.8, -5.6, 1.8, -2.2], mid, [['s', 0, 3.6]], 0.8, BEAM);
  for (const s of both) k.off(0.3, mid - 0.25, 0.3, BEAM, s * 1.6, 0, -5.3);
  for (const s of both) {
    k.wall('x', 0, s * 2.2, 4.8, 2.7, s > 0 ? [door(0, 1.5)] : [win(-1.5, 1), win(1.5, 1)], LOG, h, 0.3, PALE);
    k.wall('z', s * 2.25, 0, 4.1, 2.7, [win(0, 2.6)], LOG, h, 0.3, PALE);
  }
  k.lamp(0, h + 2.4, 0, 6);
  k.off(0.9, 1, 0.9, BEAM, 0, h, 0);
  k.deco(1, 0.06, 1, PALE, 0, h + 1, 0);
  for (let i = 0; i < 4; i++)
    k.off(8 * (1 - i / 4), 0.45, 8 * (1 - i / 4), i % 2 ? '#2b624e' : ROOF, 0, h + 2.7 + i * 0.45, 0);
  k.flag(0, h + 4.5, 0, '#f2c14a');
});

/** A brown sign with cream letters between stone piers, two sided and thick enough to hide behind. */
piece(
  'Cover and props',
  'ground',
  'Park sign',
  {
    name: choice(
      'THUNDER PEAKS',
      'THUNDER PEAKS',
      'GRANITE VALLEY',
      'GIANT GROVE',
      'MIRROR LAKE',
      'GEYSER BASIN',
      'RED CANYON',
      'LIGHTHOUSE POINT',
      'CAMPGROUND',
      'RANGER STATION',
      'OLD MINE',
      'COVERED BRIDGE',
      'FIRE LOOKOUT',
      'SEA FORT',
      'OBSERVATORY',
      'FERN GORGE',
      'SAWMILL',
      'LOST TEMPLE',
      'HARVEST FARM',
      'DRY GULCH',
      'STILT TOWN',
      'THE MAZE',
    ),
  },
  (k, { name }) => {
    const [w] = board(k, name, 0, 0.75, 0, 0.13, 1, true);
    k.off(w, 0.75, 0.6, RIVER[1], 0, 0, 0);
    for (const s of both) {
      k.off(0.8, 2.9, 0.8, RIVER[0], s * (w / 2 + 0.3), 0, 0);
      k.off(1, 0.25, 1, BEAM, s * (w / 2 + 0.3), 2.9, 0);
      for (let i = 0; i < 4; i++)
        k.deco(0.86, 0.4, 0.5, RIVER[(i + 2) % 5], s * (w / 2 + 0.3), 0.2 + i * 0.7, 0.18 * (i % 2 ? 1 : -1));
    }
  },
);
/** The parks' lamp: a log post on a stone foot with a green hood. */
piece('Lights', 'ground', 'Park lamp', {}, k => {
  k.off(0.62, 0.55, 0.62, RIVER[1], 0, 0, 0);
  k.off(0.24, 3, 0.24, BEAM, 0, 0, 0);
  k.deco(1.1, 0.14, 0.14, BEAM, 0.35, 2.75, 0);
  k.deco(0.7, 0.18, 0.7, ROOF, 0.75, 2.62, 0);
  k.deco(0.42, 0.14, 0.42, RIDGE, 0.75, 2.8, 0);
  k.lantern(0.75, 2.4, 0, 6);
});
/** Split rails along x between posts, low enough to jump. */
piece('Walls and forts', 'ground', 'Split rail fence', { l: num(9, 3, 30, 3) }, (k, { l }) => {
  for (let x = -l / 2, i = 0; x <= l / 2 + 0.01; x += 3, i++) {
    k.footing(0.22, 1.1, 0.22, BEAM, x, 0, 0);
    if (x < l / 2 - 0.1) {
      for (const y of [0.35, 0.8])
        k.off(3.1, 0.14, 0.14, i % 2 ? LOG : PLANK, x + 1.5, y, (i + (y > 0.5 ? 1 : 0)) % 2 ? 0.07 : -0.07);
    }
  }
});
/** A road or a path carried over water on logs and stone, its deck at 0 and level with either bank. */
piece('Getting about', 'ground', 'Log bridge', { l: num(16, 4, 34, 2), w: num(5, 2, 9, 0.5) }, (k, { l, w }) => {
  k.box(l, 0.35, w, PLANK, 0, -0.35, 0);
  for (let x = -l / 2 + 0.5; x < l / 2; x += 1) k.deco(0.07, 0.02, w - 0.6, BEAM, x, 0, 0);
  for (const s of both) {
    const z = s * (w / 2 - 0.15);
    k.deco(l, 0.5, 0.45, LOG, 0, -0.75, s * (w / 2 - 0.3));
    k.off(l, 0.22, 0.22, LOG, 0, 0.7, z);
    for (let x = -l / 2 + 0.3; x <= l / 2; x += (l - 0.6) / Math.round(l / 3)) k.off(0.26, 0.95, 0.26, BEAM, x, 0, z);
    for (const t of both) {
      k.off(1, 1.5, 1, RIVER[1], t * (l / 2 - 0.4), -0.4, s * (w / 2 + 0.2));
      k.off(1.2, 0.2, 1.2, RIVER[2], t * (l / 2 - 0.4), 1.1, s * (w / 2 + 0.2));
    }
  }
  for (const x of l > 12 ? [-l / 6, l / 6] : []) k.off(1, 3, w - 0.6, RIVER[0], x, -3.35, 0);
});
/**
 * The covered bridge: a road through a long red-brown barn over the river, open windows down both sides. Its deck is at
 * 0.
 */
piece('Landmarks', 'ground', 'Park covered bridge', { l: num(22, 12, 30, 2), w: num(8, 6, 10, 0.5) }, (k, { l, w }) => {
  const RED = '#94402f';
  const n = Math.round(l / 4);
  k.box(l, 0.4, w, PLANK, 0, -0.4, 0);
  for (let x = -l / 2 + 0.6; x < l / 2; x += 1.2) k.deco(0.07, 0.02, w - 0.8, BEAM, x, 0, 0);
  for (const s of both) {
    k.wall(
      'x',
      0,
      s * (w / 2 - 0.2),
      l,
      3.8,
      Array.from({ length: n }, (_, i) => [((i + 0.5) * l) / n - l / 2, 2, 1.1, 2.6] as Opening),
      RED,
      0,
      0.35,
      PALE,
    );
    for (let i = 0; i <= n; i++) {
      const x = (i * (l - 0.4)) / n - l / 2 + 0.2;
      k.deco(0.3, 3.8, 0.16, BEAM, x, 0, s * (w / 2 - 0.45));
      if (i < n) k.deco(l / n, 0.2, 0.12, BEAM, x + l / n / 2, 0.45, s * (w / 2 - 0.44), { rz: i % 2 ? 0.2 : -0.2 });
    }
    for (const t of both) k.off(1.6, 4, 1.6, RIVER[t > 0 ? 0 : 1], t * (l / 2 - 1), -4.4, s * (w / 2 - 0.6));
    k.off(0.5, 1, w, RED, s * (l / 2 - 0.25), 3.8 - 0.9, 0);
  }
  for (let x = -l / 2 + 2; x < l / 2; x += 4) k.deco(0.26, 0.3, w - 0.6, BEAM, x, 3.5, 0);
  for (const x of [-l / 3, 0, l / 3]) k.hang(x, 3.8, 0, 0.8);
  gable(k, l, w, 3.8, 0, 0, 0.6, 6, 0.5);
});
/** A canvas tent on a plank floor, open at both ends. */
piece('Cover and props', 'ground', 'Canvas tent', { c: colour('#e9dcb8') }, (k, { c }) => {
  k.deco(3.6, 0.08, 5, PLANK, 0, 0, 0);
  for (const s of both) {
    k.off(0.12, 1.15, 5, c, s * 1.75, 0, 0);
    for (let i = 0; i < 4; i++) k.off(0.55, 0.42, 5.2, i % 2 ? '#d8c99e' : c, s * (1.62 - i * 0.45), 1.15 + i * 0.4, 0);
    k.deco(0.1, 2.6, 0.1, BEAM, 0, 0, s * 2.45);
    k.deco(0.5, 1.9, 0.06, c, s * 1.45, 0.05, 2.45, { breeze: 0.2 });
    k.deco(0.5, 1.9, 0.06, c, s * 1.45, 0.05, -2.45, { breeze: 0.2 });
  }
  k.off(0.7, 0.3, 5.4, '#cdbd90', 0, 2.65, 0);
  k.hang(0, 2.65, 0, 0.4);
});
/** A round-shouldered travel trailer in polished tin. */
piece('Cover and props', 'ground', 'Camper trailer', { c: colour('#3aa6a0') }, (k, { c }) => {
  k.off(5.2, 1.9, 2.2, '#d5dadf', 0, 0.45, 0);
  k.off(4.6, 0.35, 1.9, '#e6eaee', 0, 2.35, 0);
  k.deco(5.26, 0.5, 2.26, c, 0, 0.95, 0);
  k.deco(5.24, 0.08, 2.28, PALE, 0, 1.45, 0);
  for (const s of both) {
    k.off(0.85, 0.85, 0.3, '#2b2f36', -0.2, 0, s * 0.98);
    k.deco(0.36, 0.36, 0.34, '#c4cad0', -0.2, 0.25, s * 0.98);
    for (const x of [-1.7, 1.5]) k.deco(1, 0.6, 0.06, '#7fc4dc', x, 1.55, s * 1.11);
  }
  k.deco(0.8, 1.7, 0.06, PALE, 0.2, 0.5, 1.12);
  k.off(1.3, 0.14, 0.14, '#6d7280', 3.1, 0.5, 0);
  k.off(3, 0.08, 1.7, c, 0, 2.3, 1.9);
  for (const x of both) k.deco(0.08, 2.3, 0.08, PALE, x * 1.4, 0, 2.7);
});
/** A picnic table of split logs. */
piece('Furniture', 'ground', 'Picnic table', {}, k => {
  k.off(2.4, 0.14, 1.1, PLANK, 0, 0.86, 0);
  for (const s of both) {
    k.off(2.4, 0.5, 0.4, LOG, 0, 0, s * 1.05);
    k.off(0.2, 0.86, 0.9, BEAM, s * 0.8, 0, 0);
  }
});
/** Two bunks, one over the other, along a wall to the north. */
piece('Furniture', 'ground', 'Bunk bed', { c: colour('#b5402f') }, (k, { c }) => {
  bunk(k, 0, 0, 0, c);
});
/**
 * The old mine's way in, to the south, and `l` of timbered tunnel through a spur of red rock, with a place cut into its
 * east side and a way out at the back.
 */
piece('Landmarks', 'ground', 'Mine mouth', { l: num(16, 10, 28, 2) }, (k, { l }) => {
  const REDS = ['#b85732', '#c8663c', '#d9854f', '#cf7443', '#e6ab78'];
  const pick = (i: number, s: number) => REDS[Math.floor(5 * hash(i, s, 91))];
  const n = l / 2;
  const nook = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const z = -1 - i * 2;
    const h = 4.2 + 1.8 * hash(i, 3, 93);
    const mid = Math.sin(((i + 0.5) / n) * Math.PI);
    for (const s of both) {
      const deep = s > 0 && (i === nook || i === nook - 1);
      const t = 1.8 + 1.6 * mid * hash(i, s, 95) + (deep ? 2 : 0);
      const x = s * (1.9 + (deep ? 3 : 0) + t / 2);
      k.off(t, h - 0.6 * hash(i, s, 97), 2, pick(i, s), x, 0, z);
      if (mid > 0.4)
        k.off(1.6, 1.4 + 1.4 * hash(i, s, 99), 1.8, pick(i, s + 4), s * (1.9 + (deep ? 3 : 0) + t + 0.7), 0, z);
      if (deep) k.off(3, h - 2.7, 2, pick(i, 8), 3.4, 2.7, z);
    }
    k.off(3.9, h - 2.9, 2, pick(i, 12), 0, 2.9, z);
    k.off(3 + 2.5 * mid, 0.8 + 1.2 * mid * hash(i, 5, 101), 1.9, pick(i, 14), hash(i, 7, 103) - 0.5, h, z);
    if (i % 2 === 0) {
      for (const s of both) {
        if (!(s > 0 && (i === nook || i === nook - 1))) k.off(0.3, 2.6, 0.3, BEAM, s * 1.72, 0, z);
      }
      k.deco(3.8, 0.3, 0.34, BEAM, 0, 2.6, z);
      k.lamp(0, 2.4, z, 5);
    }
    k.deco(0.35, 0.06, 1.9, C.dark, 0, 0, z, { ry: Math.PI / 2 });
  }
  for (const s of both) k.deco(0.12, 0.12, l + 1, '#6d7280', s * 0.6, 0.05, -l / 2);
  k.off(1.1, 0.9, 1.2, '#e0b45c', 4, 0, -2 * nook);
  k.deco(0.5, 0.5, 0.5, '#ffe28a', 3.9, 0.9, -2 * nook + 0.2, { ry: 0.6 });
  for (const e of [0.3, -l - 0.3]) {
    for (const s of both) k.off(0.5, 3, 0.6, BEAM, s * 2, 0, e);
    k.off(5.2, 0.55, 0.7, BEAM, 0, 3, e);
  }
  board(k, 'OLD MINE', 0, 3.7, 0.72, 0.16);
  k.hang(0, 3, 0.4, 0.4);
});
/** The mill's headframe: legs, a wheel in the top and a deck to climb to. */
piece('Landmarks', 'ground', 'Mine headframe', {}, k => {
  for (const x of both) {
    for (const z of both) {
      k.off(0.4, 9, 0.4, BEAM, x * 2, 0, z * 2);
      k.off(0.9, 0.6, 0.9, RIVER[0], x * 2, 0, z * 2);
    }
  }
  for (let y = 0.4; y < 7; y += 3) {
    for (const s of both) {
      for (const t of both) k.deco(4.8, 0.18, 0.16, LOG, 0, y + 1.3, s * 2, { rz: t * 0.6 });
    }
  }
  k.box(5.4, 0.3, 5.4, PLANK, 0, 5.7, 0);
  k.railing([-2.7, -2.7, 2.7, 2.7], 6, [['s', 0, 1.6]], 0.85, BEAM);
  k.ladder(0, 2.7, 0, 6, 's');
  k.off(5, 0.4, 5, '#8a4a35', 0, 9, 0);
  k.off(3.2, 0.4, 5, '#9c5a40', 0, 9.4, 0);
  k.hang(0, 9, 0, 0.6);
  k.moving({ kind: 'clock', x: 0, y: 8, z: 2.35, yaw: 0, period: 24 }, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.deco(1.05, 0.16, 0.16, '#4a4f58', 1.2 * Math.cos(a + 0.39), 8 + 1.2 * Math.sin(a + 0.39) - 0.08, 2.35, {
        rz: a + 0.39 + Math.PI / 2,
      });
      k.deco(1.3, 0.1, 0.1, '#6d7280', 0.6 * Math.cos(a), 8 + 0.6 * Math.sin(a) - 0.05, 2.35, { rz: a });
    }
  });
});
/**
 * A wooden steamer that ran aground, her back broken: a hold to shelter in through the breach amidships and decks to
 * climb to at either end. Along x.
 */
piece(
  'Landmarks',
  'ground',
  'Steamer wreck',
  {},
  k => {
    const HULL = '#3b4a57';
    const RUST = '#a4532f';
    const DECK = '#a98a62';
    const DEEP = '#2f3b46';
    for (const s of both) {
      const x = s * 7.2;
      const l = 9.6;
      for (const t of both) {
        if (t === s) {
          k.off(l - 3.6, 2.7, 0.4, HULL, x - s * 1.8, 0, t * 2.8);
          k.off(1.9, 2.7, 0.4, HULL, x + s * 3.85, 0, t * 2.8);
          k.off(1.7, 0.5, 0.4, HULL, x + s * 2.05, 2.2, t * 2.8);
        } else {
          k.off(l, 2.7, 0.4, HULL, x, 0, t * 2.8);
        }
        if (t !== s) k.deco(l + 0.04, 0.7, 0.46, RUST, x, 0, t * 2.8);
        k.deco(l + 0.02, 0.16, 0.48, PALE, x, 2.45, t * 2.8);
        for (let i = -1; i <= 1; i++) {
          if (t !== s || i !== s) k.deco(0.7, 0.7, 0.5, i ? DEEP : RUST, x + i * 2.8, 1.35, t * 2.8);
        }
      }
      // Bow and stern close in by steps.
      for (let i = 0; i < 4; i++)
        k.off(0.9, 2.7 + i * 0.35, 5.6 - i * 1.4, i % 2 ? DEEP : HULL, s * (12.4 + i * 0.85), 0, 0);
      k.box(l, 0.3, 6, DECK, x, 2.7, 0);
      for (const t of both) k.off(l - 2.4, 0.8, 0.16, PALE, x + s * 1.1, 3, t * 2.9);
      k.lamp(x, 2.4, 0, 4);
    }
    // Both ends of the breach have a way up from the sand to the deck.
    k.stairs(-0.4, 0, 1.6, 1.8, 6, 'w', DECK, 0.5, 0.35);
    k.stairs(0.4, 0, -1.6, 1.8, 6, 'e', DECK, 0.5, 0.35);
    k.off(4.4, 2.6, 4, PALE, 9.2, 3, 0);
    k.deco(4.5, 0.7, 4.1, '#7fc4dc', 9.2, 4.2, 0);
    k.off(5, 0.3, 4.6, RUST, 9.2, 5.6, 0);
    k.off(1.6, 4.4, 1.6, '#c2432f', -8, 3, 0);
    k.deco(1.7, 0.7, 1.7, C.ink, -8, 6.7, 0);
    k.deco(1.72, 0.4, 1.72, PALE, -8, 5.9, 0);
    k.deco(0.24, 7, 0.24, BEAM, -4.4, 3, 0, { rz: 0.2 });
    k.off(1.2, 1, 1.2, C.wood, 4.2, 3, 1.5);
    k.off(1.3, 1.3, 1.3, C.wood, -9.5, 0, 1.2);
    k.off(1.2, 1.1, 1.2, C.wood, 9.6, 0, -1.2);
  },
  0,
);
