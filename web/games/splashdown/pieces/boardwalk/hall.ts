// The painted halls of the holiday town, and what is inside each of them.
import { C, cut, door, FLOOR, type Kit, type Opening, type Side, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { choice, colour, gaps, num, openings, upstairs, yes } from '../../../../engine/pieces/piece.ts';
import { piece, type Values } from '../piece.ts';
import { glow, GOLD, marquee, MIX, NAVY, PAINT, PLANK, RED, TEAL } from './paint.ts';

/** A striped awning over a shop front that faces south, or north with `s` -1. */
function awning(k: Kit, w: number, y: number, z: number, c: string, s = 1) {
  const n = Math.max(3, Math.round(w / 0.9)) | 1;
  const l = w / n;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * l - w / 2;
    const q = i % 2 ? PAINT : c;
    k.deco(l, 0.12, 1.75, q, x, y, z + s * 0.8, { rx: s * 0.34 });
    k.deco(l, 0.34, 0.08, q, x, y - 0.62, z + s * 1.62);
    k.deco(l * 0.6, 0.14, 0.08, q, x, y - 0.76, z + s * 1.62);
  }
}

/** A hall `w` by `d` and its colour, and how far from its middle there is room for things. */
type Hall = { w: number; d: number; c: string; hw: number; hd: number };

function shop(k: Kit, { hw, hd }: Hall) {
  for (const side of both) {
    k.off(hw * 2 - 0.4, 1.5, 0.6, PLANK, 0, 0, side * Math.max(0.9, hd - 0.6));
    for (let i = 0; i < hw * 2 - 0.8; i++) {
      for (const y of [0.25, 0.9])
        k.deco(0.5, 0.4, 0.68, MIX[(i + (y > 0.5 ? 2 : 0)) % 6], i + 0.7 - hw, y, side * Math.max(0.9, hd - 0.6));
    }
  }
}

function diner(k: Kit, { c, hw }: Hall) {
  k.off(hw * 2, 1.05, 0.7, c, 0, 0, -0.6);
  k.deco(hw * 2 + 0.2, 0.1, 0.9, PAINT, 0, 1.05, -0.6);
  for (let x = -hw + 0.5; x < hw; x += 1.2) {
    k.off(0.46, 0.62, 0.46, '#c4cad0', x, 0, 0.5);
    k.deco(0.52, 0.12, 0.52, RED, x, 0.62, 0.5);
  }
  for (const side of both) k.deco(0.6, 0.5, 0.5, '#c4cad0', side * hw * 0.6, 1.15, -0.6);
}

function arcade(k: Kit, { hw, hd }: Hall) {
  for (const side of both) {
    for (let i = 0; i < Math.floor((hw * 2) / 1.5); i++) {
      const x = i * 1.5 + 0.7 - hw;
      const z = side * Math.max(1, hd - 0.8);
      const q = MIX[(i + (side > 0 ? 3 : 0)) % 6];
      k.off(1, 1.9, 0.9, q, x, 0, z);
      k.deco(0.7, 0.6, 0.94, '#9df1ff', x, 1.05, z, glow);
      k.deco(0.86, 0.22, 0.98, GOLD, x, 1.72, z, glow);
      k.deco(0.8, 0.12, 1.2, NAVY, x, 0.85, z);
    }
  }
}

function danceHall(k: Kit, { w, c, hw, hd }: Hall) {
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 4; j++) k.deco(1.5, 0.03, 1.5, (i + j) % 2 ? PAINT : c, i * 1.5 - 3.75, 0.04, j * 1.5 - 2.25);
  }
  k.off(3, 0.8, 6, PLANK, -w / 2 + 2, 0, 0);
  k.off(1.4, 1.1, 1.5, C.ink, -w / 2 + 1.6, 0.8, 1.4);
  for (const z of [-2, -1]) k.off(0.7, 1.3, 0.7, NAVY, -w / 2 + 1.6, 0.8, z);
  for (const side of both) {
    for (const x of [1.5, 5]) {
      if (x < hw) {
        k.off(1.2, 0.85, 1.2, PAINT, x, 0, side * (hd + 0.4));
        k.deco(1.3, 0.1, 1.3, c, x, 0.85, side * (hd + 0.4));
      }
    }
  }
  // Pillars wound with ribbon at the corners of the floor, and high-backed booths to sit it out in.
  for (const side of both) {
    for (const x of [-3.9, 3.6]) {
      if (x < hw) {
        k.off(0.7, 2.75, 0.7, PAINT, x, 0, side * 3.2);
        for (let i = 0; i < 4; i++) k.deco(0.76, 0.16, 0.76, c, x, 0.35 + i * 0.65, side * 3.2);
      }
    }
    if (w > 17) {
      k.off(0.5, 1.35, 1.9, RED, hw - 0.3, 0, side * 1.7);
      k.deco(0.56, 0.12, 2, GOLD, hw - 0.3, 1.35, side * 1.7);
    }
  }
}

function cinema(k: Kit, { w, d, hw }: Hall) {
  for (let j = 0; j < 3; j++) {
    for (const side of both) k.off(hw - 0.9, 0.95, 0.6, RED, side * (hw / 2 + 0.45), 0, j * 1.7 - 1.6);
  }
  k.deco(w - 4, 1.9, 0.08, '#e8f4ff', 0, 0.8, -d / 2 + 0.46, glow);
}

function hotel(k: Kit, { c, hw }: Hall) {
  k.off(3, 1.1, 0.8, c, 0, 0, -1);
  k.deco(3.2, 0.1, 1, PAINT, 0, 1.1, -1);
  k.deco(3.4, 0.05, 2.4, RED, 0, 0.04, 1.4);
  k.off(1.5, 0.75, 0.7, TEAL, hw - 0.4, 0, 1.2);
}

const INSIDES: Record<string, (k: Kit, hall: Hall) => void> = { shop, diner, arcade, dance: danceHall, cinema, hotel };

/** What a hall has in the middle of its floor, clear of the walls, doors and stairs. */
function fit(k: Kit, inside: string, w: number, d: number, c: string) {
  const hw = w / 2 - 2.6;
  const hd = d / 2 - 2.3;
  const hall: Hall = { w, d, c, hw, hd };
  INSIDES[inside]?.(k, hall);
}

/**
 * Rooms over a shop: walls between them with a doorway in each, and something soft or solid to get behind in every one.
 */
function rooms(k: Kit, w: number, d: number, y: number, c: string, trim: string, h: number) {
  const at = w >= 17 ? w / 6 : 0;
  const z0 = -d / 2 + 0.4;
  if (w >= 12) {
    for (const s of at ? both : [1])
      k.wall('z', s * at, 0, d - 0.8, h, [door(s * (d / 2 - 1.8), 1.6)], trim, y, 0.2, c);
  }
  for (const x of at ? [-(at + w / 2 - 1.7) / 2 - 0.2, (at + w / 2 - 1.7) / 2 + 0.2] : w >= 12 ? [-2.1, 2.1] : [0]) {
    k.off(1.5, 0.5, 2.1, PLANK, x, y, 0.2);
    k.deco(1.4, 0.22, 2, c, x, y + 0.5, 0.3);
    k.deco(1.2, 0.2, 0.5, PAINT, x, y + 0.6, -0.5);
    k.off(1.6, 1.15, 0.2, PLANK, x, y, -0.92);
  }
  if (at) {
    k.off(1.9, 0.85, 1, PAINT, 0, y, 0);
    k.deco(2, 0.09, 1.1, c, 0, y + 0.85, 0);
    k.off(1.2, 1.7, 0.5, PLANK, 0, y, z0 + 0.25 + (d > 9 ? 1.9 : 1.8));
  }
}

const SIGNS = [
  'none',
  'STORE',
  'DINER',
  'HOTEL',
  'CINEMA',
  'BANK',
  'POST',
  'ARCADE',
  'DANCE HALL',
  'CAFE',
  'GARAGE',
  'GAMES',
  'TOYS',
  'BOWLING',
] as const;
const BUILDING = {
  w: num(10, 5, 24, 0.5),
  d: num(8, 5, 18, 0.5),
  storeys: num(1, 1, 3, 1),
  roof: choice('flat', 'flat', 'gable'),
  c: colour(TEAL),
  trim: colour(PAINT),
  top: colour(NAVY),
  n: openings(door()),
  e: openings(win()),
  s: openings(door(0, 2.4), win(-3.2), win(3.2)),
  west: openings(win()),
  upN: upstairs(),
  upE: upstairs(),
  upS: upstairs(),
  upWest: upstairs(),
  stair: choice<Side | 'any'>('any', 'any', 'n', 'e', 's', 'w'),
  gaps: gaps(),
  sign: choice('none', ...SIGNS),
  awning: yes(),
  inside: choice('none', 'none', 'shop', 'diner', 'arcade', 'dance', 'cinema', 'hotel'),
};
type Building = Values<typeof BUILDING>;

/** Clapboard, white corners and a cornice with a row of bulbs at each floor. */
function clapboard(k: Kit, v: Building, up: Partial<Record<Side, Opening[]>>) {
  const { w, d, storeys, trim } = v;
  for (const face of ['n', 's', 'e', 'w'] as const) {
    const along = face === 'n' || face === 's';
    const sign = face === 's' || face === 'e' ? 1 : -1;
    const half = (along ? w : d) / 2;
    const out = (sign * (along ? d : w)) / 2;
    for (let floor = 0; floor < storeys; floor++) {
      const ways = floor
        ? (up[face] ?? v[face === 'w' ? 'west' : face].map(o => win(o[0])))
        : v[face === 'w' ? 'west' : face];
      const holes = ways.map(([at, wide, lo, hi]): [number, number, number, number] => [
        at - wide / 2 - 0.12,
        lo - 0.16,
        at + wide / 2 + 0.12,
        hi + 0.16,
      ]);
      for (let y = 0.45; y < 2.7; y += 0.45) {
        for (const [a, lo, b, hi] of cut([-half + 0.3, y, half - 0.3, y + 0.05], holes)) {
          if (hi - lo > 0.04) {
            if (along) k.deco(b - a, 0.05, 0.05, trim, (a + b) / 2, floor * FLOOR + y, out + sign * 0.02);
            else k.deco(0.05, 0.05, b - a, trim, out + sign * 0.02, floor * FLOOR + y, (a + b) / 2);
          }
        }
      }
      const y = floor * FLOOR + 2.72;
      if (along) k.deco(w + 0.3, 0.26, 0.24, trim, 0, y, out + sign * 0.08);
      else k.deco(0.24, 0.26, d + 0.3, trim, out + sign * 0.08, y, 0);
    }
  }
}

function floorLamps(k: Kit, v: Building) {
  const { storeys, w } = v;
  for (let floor = 0; floor < storeys; floor++) {
    k.lamp(w > 13 ? w / 4 : 0, floor * FLOOR + (floor < storeys - 1 || v.roof === 'gable' ? 2.55 : 2.45), 0, 6);
    if (w > 13) k.lamp(-w / 4, floor * FLOOR + (floor < storeys - 1 || v.roof === 'gable' ? 2.55 : 2.45), 0, 6);
  }
}

/** A false front, tall enough to hide behind from the street, with steps up to the sign. */
function falseFront(k: Kit, v: Building, flat: boolean, top: number) {
  const { w, trim, d, c: paint, storeys } = v;
  const size = Math.min(0.26, (w - 1) / (4 * v.sign.length + 2));
  const y = flat ? top + 0.95 : top + 0.3;
  const long = (4 * v.sign.length + 2) * size;
  if (flat) {
    k.off(w, 0.35, 0.34, trim, 0, y, d / 2 - 0.17);
    k.off(long + 1, 2.2, 0.3, paint, 0, y, d / 2 - 0.15);
    k.deco(long + 1.3, 0.2, 0.5, trim, 0, y + 2.2, d / 2 - 0.15);
  }
  marquee(k, v.sign, 0, flat ? y + 0.15 : storeys * FLOOR - 0.1, d / 2 + (flat ? 0.12 : 0.6), size, v.top);
}

/**
 * Any painted building of the town and the boardwalk. Its front, with its sign over an awning, is to the south. A flat
 * roof is a deck.
 */
piece('Buildings', 'ground', 'Seaside hall', BUILDING, (k, v) => {
  const { w, d, storeys, c: paint, trim } = v;
  const up: Partial<Record<Side, Opening[]>> = {};
  const flat = v.roof === 'flat';
  for (const [face, ways] of [
    ['n', v.upN],
    ['e', v.upE],
    ['s', v.upS],
    ['w', v.upWest],
  ] as const) {
    if (ways) up[face] = ways;
  }
  const top = k.house(0, 0, w, d, {
    fl: storeys,
    r: v.roof,
    c: paint,
    rc: v.top,
    n: v.n,
    e: v.e,
    s: v.s,
    w: v.west,
    up,
    stair: v.stair === 'any' ? undefined : v.stair,
    inner: false,
    deck: PLANK,
    gaps: v.gaps,
    parapet: 0.95,
  });
  clapboard(k, v, up);
  for (const east of both) {
    for (const south of both) k.deco(0.6, storeys * FLOOR, 0.6, trim, east * (w / 2 - 0.18), 0, south * (d / 2 - 0.18));
  }
  floorLamps(k, v);
  // Something to hide behind up on the deck, clear of the hatch by a wall.
  if (flat) {
    k.off(1.7, 1.25, 1.2, '#c4cad0', w > 13 ? 3.2 : 0, top, 0);
    k.deco(1.3, 0.1, 0.8, '#59626f', w > 13 ? 3.2 : 0, top + 1.25, 0);
    if (w > 13) {
      k.off(1.4, 1.6, 1.4, PLANK, -3.4, top, 0.6);
      k.deco(1.6, 0.2, 1.6, trim, -3.4, top + 1.6, 0.6);
    }
  }
  if (v.awning) awning(k, w - 0.8, 2.75, d / 2, v.top);
  fit(k, v.inside, w, d, v.top);
  for (let floor = 1; floor < storeys; floor++)
    rooms(k, w, d, floor * FLOOR, v.top, trim, flat && floor === storeys - 1 ? 2.7 : 2.8);
  if (v.sign === 'none') return;
  falseFront(k, v, flat, top);
});
