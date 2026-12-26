// Alpine Pass buildings: chalets, the hospice, alp huts, barns and chapels.
// A `look` changes only decoration: what is solid and what is lit is the same in every look, so the two villages play
// alike.
import { type Axis, type Kit, type Opening, type Rect, cut } from '../kit.ts';
import { both } from './parts.ts';
import { colour, num, piece } from './piece.ts';

export const LARCH = '#b8784d';
export const LARCH2 = '#7a5236';
export const WEATHERED = '#8c6a4c';
export const STONE = '#d9d4c7';
export const STONE2 = '#b9b4a8';
export const SLATE = '#6c717c';
export const PLASTER = '#f2ead8';
export const SNOW = '#f4f8fc';
export const SNOW2 = '#d5e3f0';
export const ICE = '#a9d8ee';
export const GRANITE = '#8e929c';
export const GRANITE2 = '#787d89';
export const GRANITE3 = '#a3a7b0';
export const GERANIUM = '#e23d3d';
export const SHUTTER = '#3d7a55';
export const EDELWEISS = '#fbfbf0';
export const LEAF = '#4d8f3f';
export const HAY = '#e8c45a';
export const HAY2 = '#c9a23f';
export const CHEESE = '#f2c75c';
export const RIND = '#d9a441';
export const COPPER = '#c9783a';
export const IRON = '#4a4e57';
export const BRASS = '#d9a441';
export const STEEL = '#cfd5dc';
export const LIT = '#ffd98a';
export const EMBER = '#ff8a3c';
export const INK = '#2d3142';
export const FUR = '#6b4528';
export const glow = { glow: true };
export type Flags = NonNullable<Parameters<Kit['deco']>[7]>;

/** A box by its corners, with u across `ax` and v along it. */
export function local(
  k: Kit,
  ax: Axis,
  u0: number,
  y0: number,
  v0: number,
  u1: number,
  y1: number,
  v1: number,
  c: string,
  f: Flags = {},
) {
  return ax === 'z' ? k.span(u0, y0, v0, u1, y1, v1, c, f) : k.span(v0, y0, u0, v1, y1, u1, c, f);
}
type Gable = {
  ax: Axis;
  across: number;
  y: number;
  n: number;
  rise: number;
  top: number;
  ends: [number, number];
  walls: [number, number];
  c: string;
  face: string;
};
/**
 * A stepped gable roof with its ridge along `ax`, its eaves at y: `across` wide at the eaves and `top` at the ridge,
 * from `ends[0]` to `ends[1]` along it.
 * Over the walls the courses are whole; past them only the steps show, so from below an overhang is rafters and the
 * gable is faced in `face` at the wall. Returns the height of the ridge.
 */
export function gable(k: Kit, { ax, across, y, n, rise, top, ends: [a0, a1], walls: [b0, b1], c, face }: Gable) {
  const wide = (i: number) => across - ((across - top) * i) / (n - 1);
  for (let i = 0; i < n; i++) {
    const h = wide(i) / 2;
    const y0 = y + i * rise;
    const y1 = y0 + rise;
    const inner = i < n - 1 ? wide(i + 1) / 2 : 0;
    local(k, ax, -h, y0, b0, h, y1, b1, c, { off: true });
    for (const [p, q] of [
      [a0, b0],
      [b1, a1],
    ]) {
      if (q - p < 0.01) continue;
      if (!inner) {
        local(k, ax, -h, y0, p, h, y1, q, c, { off: true });
        continue;
      }
      for (const s of both) local(k, ax, s > 0 ? inner : -h, y0, p, s > 0 ? h : -inner, y1, q, c, { off: true });
    }
    if (inner) {
      for (const [v, s] of [
        [b0, -1],
        [b1, 1],
      ] as const)
        local(k, ax, -inner, y0, s > 0 ? v : v - 0.05, inner, y1, s > 0 ? v + 0.05 : v, face, { deco: true });
    }
  }
  local(k, ax, -0.22, y + n * rise, a0 - 0.05, 0.22, y + n * rise + 0.12, a1 + 0.05, c === SLATE ? '#5a5f69' : LARCH2, {
    deco: true,
  });
  return y + n * rise;
}
/**
 * Boxes over the face of a wall along `ax` that looks `out` (1 south or east, -1 north or west) at v, from a to b along
 * it and y0 to y1 up it, with holes cut for openings.
 */
export function skin(
  k: Kit,
  ax: Axis,
  v: number,
  out: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  c: string,
  holes: Rect[],
  t = 0.06,
) {
  for (const [p, lo, q, hi] of cut([a, y0, b, y1], holes))
    local(k, ax, v + (out > 0 ? 0 : -t), lo, p, v + (out > 0 ? t : 0), hi, q, c, { deco: true });
}
/** What a face keeps clear for each opening, `y` up the wall: the opening and the trim round it. */
export const clear = (ops: Opening[], y = 0, by = 0.12): Rect[] =>
  ops.map(([at, w, lo, hi]) => [at - w / 2 - by, y + lo - (lo ? by + 0.04 : 0), at + w / 2 + by, y + hi + by]);
/** A round thing lying flat, eight-sided, its bottom at y. */
export const round = (k: Kit, x: number, y: number, z: number, r: number, h: number, c: string, f: Flags = {}) => {
  k.deco(2 * r * 0.83, h, 2 * r * 0.83, c, x, y, z, f);
  k.deco(2 * r * 0.83, h, 2 * r * 0.83, c, x, y, z, { ...f, ry: Math.PI / 4 });
};

/**
 * A small dark log barn raised on staddle stones against the mice, its hay loft a perch 2.5 m up: a ladder on the east
 * climbs to a side door, and the wide loft door to the south has a low parapet to shoot over.
 */
piece('Buildings', 'ground', 'Hay barn', {}, k => {
  const S = 5;
  const h = S / 2;
  const F = 2.5;
  const top = F + 2.2;
  const LOG = '#6b4a32';
  const LOG2 = '#523726';
  for (const x of [-h + 0.4, 0, h - 0.4]) {
    for (const z of [-h + 0.4, h - 0.4]) {
      k.off(0.34, 0.6, 0.34, GRANITE3, x, 0, z);
      k.deco(0.72, 0.14, 0.72, GRANITE, x, 0.56, z);
    }
  }
  // Filled underneath, so nobody wedges in, but paint goes by.
  k.barrier(S - 0.2, 0.7, S - 0.2, 0, 0, 0);
  k.box(S, F - 0.7, S, LOG, 0, 0.7, 0);
  const ops = { s: [[0, 2.4, 0.8, 1.95]] as Opening[], e: [[0, 1.2, 0, 1.95]] as Opening[] };
  k.wall('x', 0, h - 0.15, S, top - F, ops.s, LOG, F, 0.3, LOG2);
  k.wall('x', 0, -h + 0.15, S, top - F, [], LOG, F, 0.3);
  k.wall('z', -h + 0.15, 0, S - 0.6, top - F, [], LOG, F, 0.3);
  k.wall('z', h - 0.15, 0, S - 0.6, top - F, ops.e, LOG, F, 0.3, LOG2);
  // Log courses, crossing at the corners.
  for (let y = 0.85, i = 0; y < top - 0.1; y += 0.34, i++) {
    for (const s of both) {
      const holes = (o: Opening[]) => clear(o, F, 0.08);
      if (i % 2) skin(k, 'x', s * h, s, -h - 0.18, h + 0.18, y, y + 0.06, LOG2, s > 0 ? holes(ops.s) : [], 0.05);
      else skin(k, 'z', s * h, s, -h - 0.18, h + 0.18, y, y + 0.06, LOG2, s > 0 ? holes(ops.e) : [], 0.05);
    }
  }
  k.deco(S - 0.6, 0.03, S - 0.6, '#9c7647', 0, F, 0);
  gable(k, {
    ax: 'z',
    across: S + 1.2,
    y: top,
    n: 4,
    rise: 0.42,
    top: 0.8,
    ends: [-h - 0.4, h + 0.9],
    walls: [-h, h],
    c: LARCH2,
    face: LOG,
  });
  // The hay: a bank at the back to crouch behind, and wisps at the loft door.
  k.off(S - 0.6, 1, 1.3, HAY, 0, F, -h + 0.95);
  k.deco(S - 1, 0.3, 0.8, HAY2, 0, F + 1, -h + 0.85);
  for (let i = 0; i < 7; i++)
    k.deco(0.3 + (i % 3) * 0.1, 0.12, 0.3, i % 2 ? HAY : HAY2, -1.1 + i * 0.36, F + 0.8, h + 0.02 + (i % 2) * 0.06, {
      rx: 0.4,
      breeze: 0.4,
    });
  for (const [x, z] of [
    [-1.5, 0.6],
    [1.6, 1.1],
    [0.4, 1.8],
  ])
    k.deco(0.6, 0.12, 0.5, HAY, x, F, z, { ry: x });
  // The hoist beam over the door, and a lantern inside it.
  k.deco(0.2, 0.2, 1.4, LOG2, 0, top + 0.3, h + 0.2);
  k.deco(0.12, 0.36, 0.3, IRON, 0, top - 0.05, h + 0.75);
  k.deco(0.03, 1.2, 0.03, '#d8bf73', 0, top - 1.2, h + 0.75, { breeze: 0.4 });
  k.hang(-1.4, top, 1.6, 0.5);
  k.ladder(h, 0, 0, F, 'e', LARCH);
});

/**
 * A tiny white chapel by the path, open to the south with a bench inside, a bell in its spire for paint to ring and
 * candles lit at night.
 */
piece('Buildings', 'ground', 'Wayside chapel', { walls: colour('#f7f3e8'), roof: colour(WEATHERED) }, (k, v) => {
  const W = 4;
  const D = 5;
  const H = 2.8;
  const hx = W / 2;
  const hz = D / 2;
  k.wall('x', 0, hz - 0.2, W, H, [[0, 1.8, 0, 2.4]], v.walls, 0, 0.4, STONE2);
  k.wall('x', 0, -hz + 0.2, W, H, [], v.walls, 0, 0.4);
  for (const s of both) k.wall('z', s * (hx - 0.2), 0, D - 0.8, H, [[0.6, 0.5, 1.3, 2.1]], v.walls, 0, 0.4, STONE2);
  // A round head to the doorway, and a stone step.
  for (const s of both) {
    k.deco(0.34, 0.24, 0.5, v.walls, s * 0.74, 2.16, hz - 0.2);
    k.deco(0.16, 0.14, 0.5, v.walls, s * 0.52, 2.26, hz - 0.2);
  }
  k.deco(2.2, 0.12, 0.6, STONE2, 0, 0, hz + 0.2);
  for (const i of both) {
    for (const j of both) k.deco(0.46, H, 0.46, PLASTER, i * (hx - 0.2), 0, j * (hz - 0.2));
  }
  k.deco(W - 0.8, 0.04, D - 0.8, STONE2, 0, 0, 0);
  const ridge = gable(k, {
    ax: 'z',
    across: W + 0.8,
    y: H,
    n: 5,
    rise: 0.42,
    top: 0.6,
    ends: [-hz - 0.3, hz + 0.6],
    walls: [-hz, hz],
    c: v.roof,
    face: v.walls,
  });
  k.deco(W - 0.8, 0.04, D - 0.8, '#5b7fc4', 0, H - 0.04, 0);
  for (const [x, z] of [
    [-0.6, -1.2],
    [0.7, -0.2],
    [-0.3, 0.9],
  ])
    k.deco(0.08, 0.02, 0.08, '#f3c93c', x, H - 0.06, z);
  // The spire over the doorway end: a little open belfry and a steep shingled point.
  const sz = hz - 0.6;
  const b = ridge - 0.2;
  k.off(1.1, 0.5, 1.1, v.walls, 0, b, sz);
  for (const i of both) {
    for (const j of both) k.off(0.14, 0.9, 0.14, LARCH2, i * 0.45, b + 0.5, sz + j * 0.45);
  }
  k.off(0.45, 0.5, 0.45, '#c9a13a', 0, b + 0.72, sz, { voice: 'bell' });
  k.deco(0.56, 0.08, 0.56, '#a8842a', 0, b + 0.68, sz);
  k.deco(0.06, 0.18, 0.06, INK, 0, b + 1.22, sz);
  for (let i = 0; i < 5; i++) k.off(1.3 - i * 0.25, 0.45, 1.3 - i * 0.25, v.roof, 0, b + 1.4 + i * 0.45, sz);
  const tip = b + 1.4 + 5 * 0.45;
  k.deco(0.08, 0.8, 0.08, '#c9a13a', 0, tip, sz);
  k.deco(0.4, 0.08, 0.08, '#c9a13a', 0, tip + 0.5, sz);
  // Inside: a bench, the altar with its picture, and candles.
  k.off(1.8, 0.45, 0.45, LARCH2, 0, 0, 0.5);
  k.deco(1.8, 0.5, 0.1, LARCH2, 0, 0.45, 0.68);
  k.off(1.4, 0.95, 0.6, PLASTER, 0, 0, -hz + 0.7);
  k.deco(1.5, 0.06, 0.66, '#f6f2e6', 0, 0.95, -hz + 0.7);
  k.deco(1.5, 0.3, 0.02, '#c03a3a', 0, 0.62, -hz + 1.01);
  k.deco(1, 1.1, 0.04, '#c9a13a', 0, 1.3, -hz + 0.42);
  k.deco(0.84, 0.94, 0.04, '#3f63d8', 0, 1.38, -hz + 0.44);
  k.deco(0.3, 0.5, 0.04, EDELWEISS, 0, 1.5, -hz + 0.46);
  k.deco(0.22, 0.22, 0.04, '#f3c93c', 0, 2.02, -hz + 0.46);
  for (const x of [-0.5, -0.3, 0.35, 0.55]) {
    k.deco(0.06, 0.18 + Math.abs(x) * 0.2, 0.06, EDELWEISS, x, 1.01, -hz + 0.6);
    k.deco(0.05, 0.07, 0.05, LIT, x, 1.2 + Math.abs(x) * 0.2, -hz + 0.6, glow);
  }
  k.lamps.push({ x: 0, y: 1.5, z: -hz + 1.1, i: 3, night: true });
  // Edelweiss and gentians at the door.
  for (const s of both) {
    k.deco(0.4, 0.14, 0.3, LEAF, s * 1.45, 0, hz + 0.3);
    k.deco(0.1, 0.08, 0.1, s > 0 ? '#3f63d8' : EDELWEISS, s * 1.45 - 0.08, 0.14, hz + 0.28);
    k.deco(0.1, 0.08, 0.1, s > 0 ? '#3f63d8' : EDELWEISS, s * 1.45 + 0.1, 0.14, hz + 0.36);
  }
});
/**
 * Old snow lying on a roof or a wall top, `w` by `d`, sagging over its edges with icicles. Lay it with its bottom at
 * the top of what it lies on.
 */
piece('Building parts', 'ground', 'Snow roof', { w: num(6, 1, 16), d: num(4, 1, 16) }, (k, v) => {
  k.deco(v.w, 0.22, v.d, SNOW, 0, 0, 0);
  k.deco(Math.max(0.2, v.w - 0.6), 0.12, Math.max(0.2, v.d - 0.6), SNOW, 0, 0.22, 0);
  for (const s of both) {
    k.deco(v.w + 0.12, 0.3, 0.16, SNOW, 0, -0.14, s * (v.d / 2 + 0.06));
    k.deco(v.w + 0.04, 0.08, 0.1, SNOW2, 0, -0.2, s * (v.d / 2 + 0.1));
    k.deco(0.12, 0.24, v.d, SNOW2, s * (v.w / 2 + 0.05), -0.06, 0);
    const n = Math.max(1, Math.round(v.w / 1.1));
    for (let i = 0; i < n; i++) {
      const l = 0.1 + ((i * 5) % 4) * 0.06;
      k.deco(0.07, l, 0.07, ICE, ((i + 0.5) * v.w) / n - v.w / 2, -0.14 - l, s * (v.d / 2 + 0.1));
    }
  }
});
