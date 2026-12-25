// Houses, walls and what goes in them.
import { C, FLOOR, type Kit, type Opening, type Rect, type Side, cut, door, win } from '../kit.ts';
import { IRON } from './parts.ts';
import { choice, colour, gaps, num, openings, piece, upstairs, yes } from './piece.ts';

export const SAND = '#f2d9a8';
export const SKY = '#a9d2e8';
export const PEACH = '#f0b8a0';
const MINT = '#cfe3b4';
type Of = {
  w?: number;
  d?: number;
  storeys?: number;
  roof?: 'gable' | 'flat' | 'none';
  walls: string;
  top?: string;
  n?: Opening[];
  e?: Opening[];
  s?: Opening[];
  west?: Opening[];
};
/** Everything about a house. Those with other names are the same with other things to start from. */
export const house = ({
  w = 7,
  d = 6,
  storeys = 1,
  roof = 'gable',
  walls,
  top = C.red,
  n = [win()],
  e = [win()],
  s = [door()],
  west = [win()],
}: Of) => ({
  w: num(w, 4, 16, 0.5),
  d: num(d, 4, 16, 0.5),
  storeys: num(storeys, 1, 4, 1),
  roof: choice<'gable' | 'flat' | 'none'>(roof, 'gable', 'flat', 'none'),
  walls: colour(walls),
  top: colour(top),
  n: openings(...n),
  e: openings(...e),
  s: openings(...s),
  west: openings(...west),
  upN: upstairs(),
  upE: upstairs(),
  upS: upstairs(),
  upWest: upstairs(),
  finish: choice('plain', 'plain', 'shutters', 'logs', 'barn'),
  stair: choice<Side | 'any'>('any', 'any', 'n', 'e', 's', 'w'),
  hatch: yes(),
  gaps: gaps(),
  deck: colour(C.wood),
  parapet: num(0.8, 0.5, 1.5),
  ceiling: yes(),
  lamp: yes(),
  crate: yes(false),
});
type House = { [K in keyof ReturnType<typeof house>]: ReturnType<typeof house>[K]['is'] };
export function build(k: Kit, v: House) {
  const up: Partial<Record<Side, Opening[]>> = {};
  for (const [s, o] of [
    ['n', v.upN],
    ['e', v.upE],
    ['s', v.upS],
    ['w', v.upWest],
  ] as const) {
    if (o) up[s] = o;
  }
  const h = k.house(0, 0, v.w, v.d, {
    fl: v.storeys,
    r: v.roof,
    c: v.walls,
    rc: v.top,
    n: v.n,
    e: v.e,
    s: v.s,
    w: v.west,
    up,
    stair: v.stair === 'any' ? undefined : v.stair,
    noHatch: !v.hatch,
    gaps: v.gaps,
    deck: v.deck,
    parapet: v.parapet,
    inner: v.crate,
  });
  facade(k, v, up);
  if (v.ceiling && v.roof === 'gable') k.deco(v.w - 0.8, 0.05, v.d - 0.8, C.cream, 0, h - 0.04, 0);
  if (v.lamp && v.roof !== 'none') {
    for (let f = 0; f < v.storeys; f++) {
      k.lamp(0, (f + 1) * FLOOR - thicknessOver(v, f) - 0.2, 0, 5);
    }
  }
  return h;
}
/** How far whatever is over storey `f` hangs down into it. */
function thicknessOver(v: House, f: number) {
  if (f < v.storeys - 1) return 0.2;
  if (v.roof === 'flat') return 0.3;
  return v.ceiling ? 0.04 : 0;
}

/** One storey of one side of a house, seen from outside. */
type Face = {
  openings: Opening[];
  /** What the openings cut out of it. */
  holes: Rect[];
  /** How far it goes either side of the middle, inside its corner posts. */
  edge: number;
  /** Puts a box against it, `at` along it and y up it. */
  trim(at: number, y: number, w: number, h: number, c: string, depth?: number, inside?: boolean): void;
};
/** Thin facade details, cut around the actual doors and windows on each floor. */
function facade(k: Kit, v: House, up: Partial<Record<Side, Opening[]>>) {
  for (const side of ['n', 's', 'e', 'w'] as const) {
    const along = side === 'n' || side === 's';
    const sign = side === 'n' || side === 'w' ? -1 : 1;
    const edge = (along ? v.w : v.d) / 2 - 0.2;
    const face = (sign * (along ? v.d : v.w)) / 2;
    const base = v[side === 'w' ? 'west' : side];
    for (let f = 0; f < v.storeys; f++) {
      const openings = f ? (up[side] ?? base.map(o => win(o[0]))) : base;
      const holes: Rect[] = openings.map(([at, w, lo, hi]) => [at - w / 2, lo, at + w / 2, hi]);
      const trim: Face['trim'] = (at, y, w, h, c, depth = 0.08, inside = false) => {
        const out = face + sign * (inside ? -0.4 - depth / 2 : depth / 2);
        if (along) k.deco(w, h, depth, c, at, f * FLOOR + y, out);
        else k.deco(depth, h, w, c, out, f * FLOOR + y, at);
      };
      const drawn = { openings, holes, edge, trim };
      skirting(drawn, f ? undefined : v.finish === 'logs' ? C.trunk : '#bea78d');
      if (v.finish !== 'plain') FINISHES[v.finish](drawn);
    }
  }
}
/** A skirting board inside, and a low footing outside in the colour `stone` if it stands on the ground. */
function skirting({ holes, edge, trim }: Face, stone?: string) {
  for (const [a, lo, b, hi] of cut([-edge + 0.2, 0, edge - 0.2, 0.24], holes)) {
    if (stone) trim((a + b) / 2, lo, b - a, hi - lo, stone, 0.065);
    trim((a + b) / 2, lo, b - a, hi - lo, C.trunk, 0.045, true);
  }
}
const FINISHES = {
  shutters({ openings, edge, trim }: Face) {
    for (const [at, w, lo, hi] of openings) {
      if (lo <= 0) continue;
      for (const s of [-1, 1]) {
        const x = at + s * (w / 2 + 0.24);
        if (Math.abs(x) + 0.2 > edge || openings.some(o => Math.abs(x - o[0]) < o[1] / 2 + 0.2)) continue;
        trim(x, lo, 0.4, hi - lo, '#226b75');
        for (const y of [lo + 0.12, hi - 0.19]) trim(x, y, 0.36, 0.07, '#77bda8', 0.1);
      }
    }
  },
  logs({ holes, edge, trim }: Face) {
    for (let j = 0; j < 8; j++) {
      const bottom = 0.12 + j * 0.36;
      for (const [a, lo, b, hi] of cut([-edge, bottom, edge, bottom + 0.05], holes))
        trim((a + b) / 2, lo, b - a, hi - lo, '#774528', 0.04);
    }
  },
  barn({ openings, edge, trim }: Face) {
    trim(0, 2.69, edge * 2, 0.18, C.cream);
    for (const [at, w, lo, hi] of openings) {
      for (const s of [-1, 1]) trim(at + s * (w / 2 + 0.08), lo, 0.16, hi - lo, C.cream);
    }
  },
};
piece('Buildings', 'ground', 'Cottage', house({ walls: MINT, top: C.dark, n: [], e: [door()] }), build);
piece('Buildings', 'ground', 'Roofless house', house({ w: 8, d: 7, roof: 'none', walls: SAND }), build);
piece('Buildings', 'ground', 'Treehouse', { gaps: gaps() }, (k, v) => k.treehouse(0, 0, 's', v.gaps));
piece('Building parts', 'ground', 'Stovepipe', { h: num(3, 1, 6) }, (k, v) => {
  k.off(0.5, v.h, 0.5, IRON, 0, 0, 0);
  k.deco(0.8, 0.2, 0.8, C.ink, 0, v.h - 0.1, 0);
});

piece('Furniture', 'ground', 'Table', { w: num(1.6, 1, 3), d: num(1, 0.6, 2), laid: yes() }, (k, v) => {
  k.off(v.w, 0.14, v.d, C.wood, 0, 0.76, 0);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) k.deco(0.14, 0.76, 0.14, C.dark, i * (v.w / 2 - 0.14), 0, j * (v.d / 2 - 0.12));
  }
  // Filled underneath, so nobody wedges in.
  k.barrier(v.w - 0.1, 0.74, v.d - 0.1, 0, 0, 0);
  if (v.laid) {
    k.deco(0.5, 0.06, 0.4, C.cream, -0.3, 0.9, 0);
    k.deco(0.2, 0.26, 0.2, C.red, 0.4, 0.9, 0);
  }
});
piece('Furniture', 'ground', 'Bookshelf', {}, k => {
  k.off(1.8, 2, 0.5, C.dark, 0, 0, 0);
  for (const h of [0.35, 0.95, 1.55]) {
    k.deco(1.6, 0.42, 0.06, C.trunk, 0, h, 0.24);
    for (let j = 0; j < 5; j++)
      k.deco(
        0.2,
        0.24 + ((j * 7) % 3) * 0.05,
        0.1,
        [C.red, C.blue, C.yellow, C.leaf2, C.cream][(j * 3 + Math.round(h * 5)) % 5],
        -0.6 + j * 0.3,
        h + 0.01,
        0.26,
      );
  }
});
piece('Furniture', 'ground', 'Lockers', { n: num(3, 1, 8, 1) }, (k, v) => {
  k.off(v.n * 0.64 + 0.08, 1.9, 0.5, IRON, 0, 0, 0);
  for (let i = 0; i < v.n; i++) {
    const x = (i - (v.n - 1) / 2) * 0.64;
    k.deco(0.54, 1.6, 0.06, i % 3 === 1 ? C.blue : C.steel, x, 0.15, 0.24);
    k.deco(0.08, 0.12, 0.05, C.ink, x + 0.16, 0.9, 0.27);
  }
});
piece('Furniture', 'ground', 'Bench', {}, k => {
  k.off(2, 0.5, 0.6, C.wood, 0, 0, 0);
  k.off(2, 0.6, 0.14, C.dark, 0, 0.5, -0.23);
});

export const STONE = C.stone2;
piece('Walls and forts', 'ground', 'Battlements', { l: num(6, 2, 30), c: colour(C.stone) }, (k, v) =>
  k.merlons('x', 0, 0, v.l, 0, v.c),
);

// Landmarks: whole places, to hold or fight over.
piece('Landmarks', 'ground', 'Castle keep', { walls: colour('#c7c0b0') }, (k, v) => {
  const W = 12;
  const D = 10;
  const ROOF = 3.5;
  const hx = W / 2 + 0.2;
  const hz = D / 2 + 0.2;
  for (const s of [1, -1]) {
    k.wall(
      'x',
      0,
      s * (D / 2 - 0.2),
      W,
      3,
      [door(s * 1.6), win(s * -4.2, 1.2), win(s * 4.4, 1.2)],
      v.walls,
      0,
      0.4,
      C.cream,
    );
    k.wall('z', s * (W / 2 - 0.2), 0, D - 0.8, 3, [door(s * -2.4), win(s * 1.4)], v.walls, 0, 0.4, C.cream);
  }
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) k.deco(0.6, 3, 0.6, STONE, i * (W / 2 - 0.2), 0, j * (D / 2 - 0.2));
  }
  k.slab(
    [-hx, -hz, hx, hz],
    ROOF,
    STONE,
    [
      [-4.9, 3.2, -1.2, 4.6],
      [1.2, -4.6, 4.9, -3.2],
    ],
    0.5,
  );
  for (const s of [1, -1]) {
    k.stairs(s * -4.6, 0, s * 3.9, 1.4, 6, s > 0 ? 'e' : 'w', STONE);
    const z0 = 8 - 6.5 * 0.65;
    k.stairs(s * 7.2, 0, s * 8, 2, 7, s > 0 ? 'n' : 's', STONE, 0.5, 0.65);
    k.box(2, ROOF, 1.4, STONE, s * 7.2, 0, s * (z0 - 0.7));
    k.merlons('x', 0, s * (hz - 0.2), W, ROOF, C.stone, [], 0.4, 1, 1.84, 0.8);
    k.merlons('z', s * (hx - 0.2), 0, D - 0.4, ROOF, C.stone, [[s * (z0 - 0.2), 3.2]], 0.4, 1, 1.7, 0.8);
    k.lantern(s * 5.6, ROOF + 1, s * -4.6, 4);
    k.lamp(s * 3.9, 2.9, 0, 6);
  }
});
piece('Landmarks', 'ground', 'Water wheel', { r: num(2.1, 1, 4) }, (k, v) => {
  k.wheel(0, v.r + 0.4, 0, v.r, 10);
  k.deco(1.4, 0.4, 0.4, C.trunk, 0, v.r + 0.2, 0);
});
