// Splashdown's holiday town: painted clapboard with awnings and warm bulbs on main street, and the rides of the
// boardwalk on the sands beyond it.
import { C, FLOOR, type Kit, type Opening, type Side, cut, door, win } from '../../../engine/kit.ts';
import { both, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, data, gaps, num, openings, points, upstairs, yes } from '../../../engine/pieces/piece.ts';
import { beam, curve, side } from '../../../engine/pieces/rides.ts';
import type { Track, TrackPoint } from '../../../engine/world.ts';
import { piece } from './piece.ts';

const PAINT = '#fff6e2';
const RED = '#e2483d';
const TEAL = '#1f9e9a';
const GOLD = '#ffc53d';
const NAVY = '#27406b';
const PLANK = '#c08e58';
const PINK = '#f58fa6';
const BULB = '#ffe08a';
const MIX = [RED, GOLD, TEAL, '#4a8fe0', PINK, '#8bc34f'];
const glow = { glow: true };
/** Warm bulbs along a line. */
const bulbs = (k: Kit, x0: number, x1: number, y: number, z: number, gap = 0.8) => {
  const n = Math.max(1, Math.round((x1 - x0) / gap));
  for (let i = 0; i <= n; i++) k.deco(0.17, 0.17, 0.17, BULB, x0 + ((x1 - x0) * i) / n, y, z, glow);
};
/** Lit letters on a painted board that reads from the south, or with `s` -1 from the north. */
function marquee(k: Kit, text: string, x: number, y: number, z: number, size: number, c: string, s = 1) {
  const w = (4 * text.length + 2) * size;
  const h = 7.4 * size;
  k.deco(w + 0.3, h + 0.3, 0.16, GOLD, x, y - 0.15, z);
  k.deco(w, h, 0.22, c, x, y, z);
  word(k, text, x, y + 3.7 * size, z + s * 0.13, size, '#fff4cf', s, glow);
  bulbs(k, x - w / 2, x + w / 2, y + h + 0.03, z + s * 0.12, 0.7);
  return w;
}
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
/** What a hall has in the middle of its floor, clear of the walls, doors and stairs. */
function fit(k: Kit, inside: string, w: number, d: number, c: string) {
  const hw = w / 2 - 2.6;
  const hd = d / 2 - 2.3;
  if (inside === 'shop') {
    for (const s of both) {
      k.off(hw * 2 - 0.4, 1.5, 0.6, PLANK, 0, 0, s * Math.max(0.9, hd - 0.6));
      for (let i = 0; i < hw * 2 - 0.8; i++) {
        for (const y of [0.25, 0.9])
          k.deco(0.5, 0.4, 0.68, MIX[(i + (y > 0.5 ? 2 : 0)) % 6], i + 0.7 - hw, y, s * Math.max(0.9, hd - 0.6));
      }
    }
  }
  if (inside === 'diner') {
    k.off(hw * 2, 1.05, 0.7, c, 0, 0, -0.6);
    k.deco(hw * 2 + 0.2, 0.1, 0.9, PAINT, 0, 1.05, -0.6);
    for (let x = -hw + 0.5; x < hw; x += 1.2) {
      k.off(0.46, 0.62, 0.46, '#c4cad0', x, 0, 0.5);
      k.deco(0.52, 0.12, 0.52, RED, x, 0.62, 0.5);
    }
    for (const s of both) k.deco(0.6, 0.5, 0.5, '#c4cad0', s * hw * 0.6, 1.15, -0.6);
  }
  if (inside === 'arcade') {
    for (const s of both) {
      for (let i = 0; i < Math.floor((hw * 2) / 1.5); i++) {
        const x = i * 1.5 + 0.7 - hw;
        const z = s * Math.max(1, hd - 0.8);
        const q = MIX[(i + (s > 0 ? 3 : 0)) % 6];
        k.off(1, 1.9, 0.9, q, x, 0, z);
        k.deco(0.7, 0.6, 0.94, '#9df1ff', x, 1.05, z, glow);
        k.deco(0.86, 0.22, 0.98, GOLD, x, 1.72, z, glow);
        k.deco(0.8, 0.12, 1.2, NAVY, x, 0.85, z);
      }
    }
  }
  if (inside === 'dance') {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 4; j++) k.deco(1.5, 0.03, 1.5, (i + j) % 2 ? PAINT : c, i * 1.5 - 3.75, 0.04, j * 1.5 - 2.25);
    }
    k.off(3, 0.8, 6, PLANK, -w / 2 + 2, 0, 0);
    k.off(1.4, 1.1, 1.5, C.ink, -w / 2 + 1.6, 0.8, 1.4);
    for (const z of [-2, -1]) k.off(0.7, 1.3, 0.7, NAVY, -w / 2 + 1.6, 0.8, z);
    for (const s of both) {
      for (const x of [1.5, 5]) {
        if (x < hw) {
          k.off(1.2, 0.85, 1.2, PAINT, x, 0, s * (hd + 0.4));
          k.deco(1.3, 0.1, 1.3, c, x, 0.85, s * (hd + 0.4));
        }
      }
    }
    // Pillars wound with ribbon at the corners of the floor, and high-backed booths to sit it out in.
    for (const s of both) {
      for (const x of [-3.9, 3.6]) {
        if (x < hw) {
          k.off(0.7, 2.75, 0.7, PAINT, x, 0, s * 3.2);
          for (let i = 0; i < 4; i++) k.deco(0.76, 0.16, 0.76, c, x, 0.35 + i * 0.65, s * 3.2);
        }
      }
      if (w > 17) {
        k.off(0.5, 1.35, 1.9, RED, hw - 0.3, 0, s * 1.7);
        k.deco(0.56, 0.12, 2, GOLD, hw - 0.3, 1.35, s * 1.7);
      }
    }
  }
  if (inside === 'cinema') {
    for (let j = 0; j < 3; j++) {
      for (const s of both) k.off(hw - 0.9, 0.95, 0.6, RED, s * (hw / 2 + 0.45), 0, j * 1.7 - 1.6);
    }
    k.deco(w - 4, 1.9, 0.08, '#e8f4ff', 0, 0.8, -d / 2 + 0.46, glow);
  }
  if (inside === 'hotel') {
    k.off(3, 1.1, 0.8, c, 0, 0, -1);
    k.deco(3.2, 0.1, 1, PAINT, 0, 1.1, -1);
    k.deco(3.4, 0.05, 2.4, RED, 0, 0.04, 1.4);
    k.off(1.5, 0.75, 0.7, TEAL, hw - 0.4, 0, 1.2);
  }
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
/**
 * Any painted building of the town and the boardwalk. Its front, with its sign over an awning, is to the south. A flat
 * roof is a deck.
 */
piece(
  'Buildings',
  'ground',
  'Seaside hall',
  {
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
  },
  (k, v) => {
    const { w, d, storeys: fl, c, trim } = v;
    const up: Partial<Record<Side, Opening[]>> = {};
    const flat = v.roof === 'flat';
    for (const [s, o] of [
      ['n', v.upN],
      ['e', v.upE],
      ['s', v.upS],
      ['w', v.upWest],
    ] as const) {
      if (o) up[s] = o;
    }
    const top = k.house(0, 0, w, d, {
      fl,
      r: v.roof,
      c,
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
    // Clapboard, white corners and a cornice with a row of bulbs at each floor.
    for (const s of ['n', 's', 'e', 'w'] as const) {
      const along = s === 'n' || s === 's';
      const sign = s === 's' || s === 'e' ? 1 : -1;
      const half = (along ? w : d) / 2;
      const out = (sign * (along ? d : w)) / 2;
      for (let f = 0; f < fl; f++) {
        const ops = f ? (up[s] ?? v[s === 'w' ? 'west' : s].map(o => win(o[0]))) : v[s === 'w' ? 'west' : s];
        const holes = ops.map(([a, l, lo, hi]): [number, number, number, number] => [
          a - l / 2 - 0.12,
          lo - 0.16,
          a + l / 2 + 0.12,
          hi + 0.16,
        ]);
        for (let y = 0.45; y < 2.7; y += 0.45) {
          for (const [a, lo, b, hi] of cut([-half + 0.3, y, half - 0.3, y + 0.05], holes)) {
            if (hi - lo > 0.04) {
              if (along) k.deco(b - a, 0.05, 0.05, trim, (a + b) / 2, f * FLOOR + y, out + sign * 0.02);
              else k.deco(0.05, 0.05, b - a, trim, out + sign * 0.02, f * FLOOR + y, (a + b) / 2);
            }
          }
        }
        const y = f * FLOOR + 2.72;
        if (along) k.deco(w + 0.3, 0.26, 0.24, trim, 0, y, out + sign * 0.08);
        else k.deco(0.24, 0.26, d + 0.3, trim, out + sign * 0.08, y, 0);
      }
    }
    for (const a of both) {
      for (const b of both) k.deco(0.6, fl * FLOOR, 0.6, trim, a * (w / 2 - 0.18), 0, b * (d / 2 - 0.18));
    }
    for (let f = 0; f < fl; f++) {
      k.lamp(w > 13 ? w / 4 : 0, f * FLOOR + (f < fl - 1 || v.roof === 'gable' ? 2.55 : 2.45), 0, 6);
      if (w > 13) k.lamp(-w / 4, f * FLOOR + (f < fl - 1 || v.roof === 'gable' ? 2.55 : 2.45), 0, 6);
    }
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
    for (let f = 1; f < fl; f++) rooms(k, w, d, f * FLOOR, v.top, trim, flat && f === fl - 1 ? 2.7 : 2.8);
    if (v.sign === 'none') return;
    // A false front, tall enough to hide behind from the street, with steps up to the sign.
    const size = Math.min(0.26, (w - 1) / (4 * v.sign.length + 2));
    const y = flat ? top + 0.95 : top + 0.3;
    const l = (4 * v.sign.length + 2) * size;
    if (flat) {
      k.off(w, 0.35, 0.34, trim, 0, y, d / 2 - 0.17);
      k.off(l + 1, 2.2, 0.3, c, 0, y, d / 2 - 0.15);
      k.deco(l + 1.3, 0.2, 0.5, trim, 0, y + 2.2, d / 2 - 0.15);
    }
    marquee(k, v.sign, 0, flat ? y + 0.15 : fl * FLOOR - 0.1, d / 2 + (flat ? 0.12 : 0.6), size, v.top);
  },
);

/**
 * A white wooden coaster in the old seaside style. `keys` is its course, each an x, a height and a z, beginning on a
 * straight heading east 10 m up: whoever crouches in the hall under the first of them, on its south side, boards. No
 * legs come down within 3.6 m of the points in `clear`.
 */
piece('Landmarks', 'ground', 'Boardwalk coaster', { keys: data(), clear: points() }, (k, v) => {
  const keys = (v.keys.length > 3
    ? v.keys
    : [
        [0, 10, 0],
        [12, 10, 0],
        [22, 14, -8],
        [12, 8, -18],
        [-12, 8, -18],
        [-22, 12, -8],
        [-12, 10, 0],
      ]) as unknown as TrackPoint[];
  const { points: line, step } = curve(keys, 1.35, true);
  const n = line.length;
  const at = (i: number) => line[(i + n) % n];
  const edge = (i: number, s: number, y = 0) => side(at(i), at(i - 1), at(i + 1), s, y);
  const times = [0];
  const gauge = 1.05;
  const wide = 1.75;
  const lift = 3.2;
  const legs: (number | null)[] = [];
  for (let i = 0; i < n; i++) {
    const [, y] = at(i);
    const joint = i % 2 ? 0.02 : 0;
    times.push(times[i] + step / Math.sqrt(64 + 15 * Math.max(0, 26 - y)));
    for (const s of both) {
      beam(k, edge(i, s * gauge), edge(i + 1, s * gauge), 0.2 + joint, 0.22 + joint, RED);
      beam(k, edge(i, s * wide, -0.24), edge(i + 1, s * wide, -0.24), 0.26 + joint, 0.42 + joint, PAINT);
    }
    beam(k, edge(i, -wide - 0.2, -0.2), edge(i, wide + 0.2, -0.2), 0.3, 0.16, PLANK);
    if (i % 3 === 0) {
      for (const s of both) {
        const [x, h, z] = edge(i, s * (wide + 0.1), 0.05);
        k.deco(0.18, 0.18, 0.18, BULB, x, h, z, glow);
      }
    }
    if (i % 3) continue;
    const mid = at(i);
    const hall = Math.abs(mid[0] - keys[0][0]) < 9 && Math.abs(mid[2] - keys[0][2]) < 1.5;
    const blocked = v.clear.some(([x, z]) => Math.hypot(mid[0] - x, mid[2] - z) < 3.6);
    if (blocked || (hall && Math.abs(mid[0] - keys[0][0]) < 1.4)) {
      legs.push(null);
      continue;
    }
    legs.push(i);
    for (const s of both) {
      const [x, h, z] = edge(i, s * wide);
      const foot = k.surface(x, z, 'point');
      k.off(0.36, h - 0.6 - foot, 0.36, PAINT, x, foot, z);
      k.off(0.7, 0.45, 0.7, '#cfc4ae', x, foot, z);
    }
    // Braced from above head height up.
    for (let h = lift; h < y - 1; h += lift) {
      const up = Math.min(h + lift, y - 0.6);
      beam(k, [edge(i, -wide)[0], h, edge(i, -wide)[2]], [edge(i, wide)[0], h, edge(i, wide)[2]], 0.18, 0.22, PAINT);
      if (up - h > 1) {
        for (const s of both)
          beam(
            k,
            [edge(i, -s * wide)[0], h, edge(i, -s * wide)[2]],
            [edge(i, s * wide)[0], up, edge(i, s * wide)[2]],
            0.12,
            0.14,
            PAINT,
          );
      }
    }
  }
  legs.forEach((i, q) => {
    const j = legs[(q + 1) % legs.length];
    if (i === null || j === null || (q === legs.length - 1 && n % 3)) return;
    for (let h = lift; h < Math.min(at(i)[1], at(j)[1]) - 1; h += lift) {
      for (const s of both) {
        const a = edge(i, s * wide);
        const b = edge(j, s * wide);
        beam(k, [a[0], h, a[2]], [b[0], h, b[2]], 0.14, 0.2, PAINT);
        if ((q + Math.round(h / lift)) % 2)
          beam(k, [a[0], h, a[2]], [b[0], Math.min(h + lift, at(j)[1] - 0.5), b[2]], 0.1, 0.12, PAINT);
      }
    }
  });
  const track: Track = { points: line, times, step, coaster: true };
  for (let i = 0; i < 5; i++) {
    const offset = i * 3.35;
    const x = keys[0][0] - offset;
    const y = keys[0][1];
    const z = keys[0][2];
    k.moving({ kind: 'train', x, y, z, yaw: 0, track, offset, lit: true }, () => {
      const c = MIX[i % 6];
      const box = (w: number, h: number, dd: number, q: string, a: number, b: number, u = 0, lit = false) =>
        k.deco(w, h, dd, q, x + a, y + b, z + u, { glow: lit });
      box(3, 0.35, 2.2, NAVY, 0, 0.3);
      box(2.9, 0.7, 2.4, c, 0, 0.65);
      box(2.96, 0.13, 2.46, GOLD, 0, 1.24, 0, true);
      if (!i) {
        box(0.5, 0.6, 1.8, c, 1.6, 0.6);
        box(0.12, 0.34, 0.34, BULB, 1.88, 0.8, 0, true);
      }
      for (const s of both) {
        for (const t of both) box(0.6, 0.55, 0.24, NAVY, s * 0.95, 0.05, t * gauge);
        box(0.4, 0.75, 0.9, NAVY, -0.95, 1.3, s * 0.55);
      }
    });
  }
  // The hall: three floors of stairs and queues, and a deck on top level with the cars.
  const [x, , z] = keys[0];
  const hz = z + 5.4;
  const top = k.house(x + 1, hz, 16, 7, {
    fl: 3,
    r: 'flat',
    c: PAINT,
    rc: RED,
    deck: PLANK,
    n: [door(-5, 2.2), door(0, 3, 2.6), door(5, 2.2)],
    s: [door(-4, 2.2), door(4, 2.2)],
    e: [],
    w: [],
    up: { n: [win(-5, 2), win(0, 3), win(5, 2)], s: [win(-5, 2), win(0, 3), win(5, 2)], e: [], w: [] },
    stair: 'e',
    inner: false,
    parapet: 1,
  });
  for (let f = 0; f < 3; f++) {
    for (const s of both) {
      k.deco(16.4, 0.3, 0.3, RED, x + 1, f * 3 + 2.7, hz + s * 3.56);
      bulbs(k, x - 6.8, x + 8.8, f * 3 + 2.55, hz + s * 3.75, 1.1);
    }
    k.lamp(x + 1, f * 3 + 2.45, hz, 8);
  }
  for (const a of both) {
    for (const b of both) k.deco(0.7, 9, 0.7, RED, x + 1 + a * 7.8, 0, hz + b * 3.3);
  }
  for (const a of both) {
    for (const b of both) k.off(0.3, 3.2, 0.3, RED, x + 1 + a * 7.6, top, hz + b * 3.2);
  }
  for (let i = 0; i < 4; i++)
    k.off(17.4 - i * 0.5, 0.4, 8.4 - i * 2, i % 2 ? PAINT : RED, x + 1, top + 3.2 + i * 0.4, hz);
  for (const s of both) marquee(k, 'COMET', x + 1, top + 4.6, hz + s * 0.35, 0.42, NAVY, s);
  // Where the queue leans, and stores above.
  for (const [a, b, y, l, t] of [
    [-4.6, 0.2, 0, 0.7, 2.6],
    [5, 0.3, 0, 0.7, 2.4],
    [-1.5, 0.4, 3, 2.4, 1.2],
    [3.4, -0.8, 3, 1.3, 1.3],
    [0.5, 0, 6, 1.4, 2.4],
    [-4, 0.6, 6, 1.3, 1.3],
    [-3.5, 0.6, 9, 2.4, 0.7],
  ] as const) {
    k.off(l, 1.15, t, y % 2 ? TEAL : PAINT, x + a, y, hz + b);
    k.deco(l + 0.12, 0.12, t + 0.12, RED, x + a, y + 1.15, hz + b);
  }
  // Where to crouch.
  k.deco(5, 0.05, 3.4, NAVY, x + 1, 0.04, hz - 1);
  k.deco(4.6, 0.06, 3, GOLD, x + 1, 0.04, hz - 1);
  word(k, 'RIDE', x + 1, 2.1, hz + 3.05, 0.12, RED, -1);
});

/**
 * A tall wooden slide with six lanes, up steps behind and down the front to the south, from a covered platform 8 m up.
 */
piece('Landmarks', 'ground', 'Giant slide', {}, k => {
  const H = 8;
  const L = 18;
  const n = 32;
  const w = 9.6;
  for (let i = 0; i < n; i++) {
    const top = H * (1 - (i + 1) / (n + 1));
    k.box(w, i > 20 ? top + 0.001 : 0.5, L / n, '#f0dcb4', 0, i > 20 ? 0 : top - 0.5, 2 + ((i + 0.5) * L) / n);
  }
  const l = Math.hypot(L, H);
  const a = Math.atan2(H, L);
  for (let i = 0; i < 6; i++) k.deco(1.5, 0.1, l, MIX[i], i * 1.6 - 4, H / 2 + 0.12, 2 + L / 2, { rx: a });
  for (let i = 0; i <= 6; i++) k.deco(0.16, 0.5, l, PAINT, i * 1.6 - 4.8, H / 2 + 0.02, 2 + L / 2, { rx: a });
  k.box(w + 0.8, 0.4, 5, PLANK, 0, H - 0.4, -0.5);
  k.railing(
    [-5.2, -3, 5.2, 2],
    H,
    [
      ['s', 0, 10],
      ['n', -3.6, 2.4],
      ['n', 3.6, 2.4],
    ],
    0.9,
    RED,
  );
  for (const s of both) {
    k.stairs(s * 3.6, 0, -3.2 - 15 * 0.55, 2.2, 16, 's', PLANK, 0.5, 0.55);
    for (const t of both)
      k.deco(0.12, 0.12, Math.hypot(8.8, 8), PAINT, s * 3.6 + t * 1.15, 4.7, -7.4, { rx: -Math.atan2(8, 8.8) });
    for (const z of [-2.8, 1.8, 6, 10]) {
      const h = z < 2 ? H - 0.4 : H * (1 - (z - 2) / L) - 0.7;
      if (h > 2.4) {
        k.off(0.45, h, 0.45, PAINT, s * 4.9, 0, z);
        if (z < 8) k.deco(0.14, 0.18, 5.2, PAINT, s * 4.9, h * 0.45, z + 2, { rx: 0.5 });
      }
    }
    for (const z of [-2.8, 1.8]) k.off(0.3, 3, 0.3, RED, s * 4.9, H, z);
  }
  for (let i = 0; i < 5; i++) k.off(11.4 - i * 2.2, 0.5, 6.2 - i * 0.9, i % 2 ? PAINT : RED, 0, H + 3 + i * 0.5, -0.5);
  for (const s of both) marquee(k, 'SLIDE', 0, H + 3.9, -0.5 + s * 2.6, 0.3, NAVY, s);
  k.hang(0, H + 3, -0.5, 0.5);
  k.flag(0, H + 5.4, -0.5, GOLD);
});

/** Chairs on chains that fly out round a painted tower. */
piece('Landmarks', 'ground', 'Swing ride', { c: colour(TEAL) }, (k, { c }) => {
  for (const [w, d] of [
    [6, 3],
    [5, 5],
    [3, 6],
  ])
    k.off(w, 0.5, d, NAVY, 0, 0, 0);
  k.off(1.9, 11, 1.9, PAINT, 0, 0.5, 0);
  for (let i = 0; i < 5; i++) {
    k.deco(2.1, 0.4, 2.1, i % 2 ? GOLD : RED, 0, 1 + i * 1.9, 0);
    bulbs(k, -0.8, 0.8, 1.7 + i * 1.9, 0.98, 0.5);
    bulbs(k, -0.8, 0.8, 1.7 + i * 1.9, -0.98, 0.5);
  }
  k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0, lit: true }, () => {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const box = (w: number, h: number, d: number, q: string, r: number, y: number, x = 0, f = {}) =>
        k.deco(w, h, d, q, Math.sin(a) * r + Math.cos(a) * x, y, Math.cos(a) * r - Math.sin(a) * x, { ry: a, ...f });
      box(2.6, 0.5, 4.8, i % 2 ? PAINT : c, 2.6, 11.2);
      box(2.8, 0.7, 0.3, i % 2 ? c : PAINT, 5, 10.9);
      box(0.3, 0.3, 0.2, BULB, 5.2, 11.1, 0, glow);
      box(1.4, 0.6, 2.6, i % 2 ? c : PAINT, 1.4, 11.7);
      for (const s of both) box(0.05, 5.9, 0.05, '#6d7280', 6.05, 5.2, s * 0.32, { rx: -0.36 });
      box(0.8, 0.14, 0.7, MIX[i % 6], 7.1, 5.1);
      box(0.8, 0.7, 0.12, MIX[i % 6], 6.75, 5.2);
    }
  });
  k.deco(1.4, 1.4, 1.4, GOLD, 0, 12.3, 0, glow);
  k.flag(0, 13.6, 0, RED);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.39;
    k.off(0.2, 1, 0.2, RED, 7.4 * Math.sin(a), 0, 7.4 * Math.cos(a));
    k.deco(4, 0.1, 0.1, PAINT, 6.85 * Math.sin(a + 0.39), 0.8, 6.85 * Math.cos(a + 0.39), { ry: a + 0.39 });
  }
});

/** Bumper cars on a steel floor, their roof on posts and the crowd's rail round three sides of it. */
piece('Landmarks', 'ground', 'Bumper cars', {}, k => {
  const W = 18;
  const D = 13;
  k.deco(W, 0.06, D, '#59626f', 0, 0, 0);
  for (let x = -8; x <= 8; x += 2) k.deco(0.06, 0.02, D - 1, '#78828f', x, 0.06, 0);
  for (const s of both) {
    for (const x of [-8.8, -3, 3, 8.8]) k.off(0.4, 3.6, 0.4, RED, x, 0, s * 6.3);
    for (const [x, l] of [
      [-6, 5.2],
      [6, 5.2],
    ]) {
      k.off(l, 0.95, 0.3, PAINT, x, 0, s * 6.3);
      k.deco(l, 0.14, 0.36, RED, x, 0.95, s * 6.3);
    }
    k.off(0.3, 0.95, 8, PAINT, s * 8.8, 0, 0);
    k.deco(0.36, 0.14, 8, RED, s * 8.8, 0.95, 0);
  }
  [
    [-5.6, -2.6, 0],
    [-1.8, 1.4, 1],
    [2.4, -3, 1],
    [5.8, 1.6, 0],
    [-5.4, 3.4, 0],
    [1.6, 4, 0],
    [-1.6, -3.2, 0],
    [6.4, -3.4, 1],
  ].forEach(([x, z, t], i) => {
    const w = t ? 1.5 : 2.3;
    const d = t ? 2.3 : 1.5;
    k.off(w, 0.75, d, MIX[i % 6], x, 0.15, z);
    k.off(t ? 1.3 : 0.7, 0.55, t ? 0.7 : 1.3, MIX[i % 6], x + (t ? 0 : -0.7), 0.9, z + (t ? -0.7 : 0));
    k.deco(w + 0.2, 0.26, d + 0.2, '#2b2f36', x, 0.2, z);
    k.deco(0.08, 2.4, 0.08, '#c4cad0', x + (t ? 0 : -1), 1, z + (t ? -1 : 0));
    k.deco(0.5, 0.2, 0.5, GOLD, x + (t ? 0 : 0.7), 0.9, z + (t ? 0.7 : 0), glow);
  });
  k.off(W + 1.4, 0.4, D + 1.4, NAVY, 0, 3.6, 0);
  for (let i = 0; i < 4; i++) k.off(W + 1 - i * 4, 0.45, D + 1 - i * 3, i % 2 ? PAINT : TEAL, 0, 4 + i * 0.45, 0);
  for (const s of both) {
    marquee(k, 'BUMPER CARS', 0, 3.9, s * (D / 2 + 0.85), 0.3, RED, s);
    bulbs(k, -9.4, 9.4, 3.66, s * (D / 2 + 0.75), 0.9);
    for (const x of [-4.5, 4.5]) k.lamp(x, 3.4, s * 2.5, 6);
  }
});

/** The way onto the boardwalk: two painted towers and its name in lights between them. */
piece('Landmarks', 'ground', 'Boardwalk gate', {}, k => {
  for (const s of both) {
    k.off(2.2, 8, 2.2, PAINT, s * 8.2, 0, 0);
    for (let i = 0; i < 4; i++) k.deco(2.34, 0.5, 2.34, MIX[i], s * 8.2, 1.2 + i * 1.8, 0);
    k.off(2.8, 0.5, 2.8, NAVY, s * 8.2, 8, 0);
    k.off(2, 0.8, 2, RED, s * 8.2, 8.5, 0);
    k.off(1.1, 0.9, 1.1, RED, s * 8.2, 9.3, 0);
    k.deco(0.6, 0.6, 0.6, BULB, s * 8.2, 10.2, 0, glow);
    for (const t of both) {
      bulbs(k, s * 8.2 - 0.9, s * 8.2 + 0.9, 7.6, t * 1.16, 0.45);
      marquee(k, 'BOARDWALK', 0, 5.4, t * 0.3, 0.36, RED, t);
    }
    k.off(3, 1.3, 1.4, TEAL, s * 11.2, 0, 0);
    k.deco(3.2, 0.14, 1.6, PAINT, s * 11.2, 1.3, 0);
  }
  k.off(14.4, 0.5, 0.7, NAVY, 0, 4.85, 0);
});
/** A row of changing huts, one of them open. */
piece('Cover and props', 'ground', 'Beach huts', { n: num(4, 2, 6, 1), seed: num(0, 0, 5, 1) }, (k, { n, seed }) => {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 2.5;
    const c = MIX[(i + seed) % 6];
    const open = i === 1;
    if (open) {
      k.off(2.1, 2.3, 0.16, c, x, 0, -1);
      for (const s of both) k.off(0.16, 2.3, 2.1, c, x + s * 0.97, 0, 0);
      k.deco(2, 0.06, 2.1, PLANK, x, 0, 0);
    } else {
      k.off(2.1, 2.3, 2.1, c, x, 0, 0);
    }
    if (!open) {
      k.deco(0.95, 1.9, 0.06, PAINT, x, 0.05, 1.07);
      k.deco(0.1, 0.1, 0.1, GOLD, x + 0.32, 0.95, 1.12);
    }
    for (const y of [0.55, 1.1, 1.65]) k.deco(2.16, 0.07, 2.16, PAINT, x, y, 0).z1 = open ? -0.9 : 1.08;
    for (let j = 0; j < 3; j++) k.off(2.5 - j * 0.8, 0.32, 2.5, j % 2 ? PAINT : c, x, 2.3 + j * 0.32, 0);
  }
});
/** A lifeguard's chair on stilts, up a ladder. */
piece('Cover and props', 'ground', 'Lifeguard tower', {}, k => {
  for (const x of both) {
    for (const z of both) k.off(0.24, 2.4, 0.24, PAINT, x * 1.2, 0, z * 1.2);
  }
  k.box(3, 0.25, 3, PLANK, 0, 2.25, 0);
  k.railing([-1.5, -1.5, 1.5, 1.5], 2.5, [['n', 0, 1.4]], 0.75, RED);
  k.ladder(0, -1.5, 0, 2.5, 'n');
  for (const x of both) {
    for (const z of both) k.off(0.14, 2.1, 0.14, PAINT, x * 1.36, 2.5, z * 1.36);
  }
  k.off(3.6, 0.22, 3.6, RED, 0, 4.6, 0);
  k.off(2, 0.24, 2, PAINT, 0, 4.82, 0);
  k.deco(2.2, 0.9, 0.06, PAINT, 0, 2.5, 1.6);
  for (const s of both) k.deco(0.8, 0.22, 0.08, RED, 0, 2.84, 1.62, { rz: s < 0 ? Math.PI / 2 : 0 });
  k.flag(1.3, 5, 1.3, RED);
});
/** A striped hut where rides are paid for. */
piece('Cover and props', 'ground', 'Ticket booth', { c: colour(RED) }, (k, { c }) => {
  k.off(2.2, 2.5, 2.2, PAINT, 0, 0, 0);
  for (const x of [-0.8, 0, 0.8]) k.deco(0.36, 2.5, 2.26, c, x, 0, 0);
  k.deco(1.2, 0.8, 2.34, NAVY, 0, 1.15, 0);
  for (let i = 0; i < 4; i++) k.off(3 - i * 0.7, 0.32, 3 - i * 0.7, i % 2 ? PAINT : c, 0, 2.5 + i * 0.32, 0);
  k.deco(0.4, 0.4, 0.4, BULB, 0, 3.8, 0, glow);
  for (const s of both) word(k, 'TICKETS', 0, 2.2, s * 1.2, 0.065, GOLD, s);
});
/** A pier on piles, its deck at 0, with lamps down it and gaps in its rails. It runs north. */
piece('Getting about', 'ground', 'Pleasure pier', { l: num(24, 8, 40, 2), w: num(8, 4, 16, 1) }, (k, { l, w }) => {
  k.box(w, 0.35, l, PLANK, 0, -0.35, -l / 2);
  for (let z = -1; z > -l; z -= 1) k.deco(w - 0.4, 0.02, 0.07, '#9a6c3e', 0, 0, z);
  for (const s of both) k.deco(0.3, 0.5, l, PAINT, s * (w / 2 - 0.1), -0.7, -l / 2);
  for (let z = -1; z >= -l; z -= 4) {
    for (const s of both) {
      const foot = Math.min(-0.4, k.surface(s * (w / 2 - 0.5), z));
      k.off(0.45, -0.35 - foot + 0.1, 0.45, '#8a6844', s * (w / 2 - 0.5), foot - 0.1, z);
    }
  }
  for (const s of both)
    k.rail(
      'z',
      s * (w / 2 - 0.1),
      0,
      -l / 2,
      l,
      [
        [0, 2.4],
        [l / 2 - 3, 3],
      ],
      0.9,
      PAINT,
    );
  k.rail('x', 0, 0, -l + 0.1, w, [[0, 2.4]], 0.9, PAINT);
});

/** Main street's cars, parked. */
piece('Cover and props', 'ground', 'Station wagon', { c: colour('#6fb7c9') }, (k, { c }) => {
  k.off(4.8, 0.75, 2, c, 0, 0.4, 0);
  k.off(2.9, 0.65, 1.8, c, -0.6, 1.15, 0);
  k.deco(2.7, 0.44, 1.86, '#cfeaf5', -0.6, 1.24, 0);
  k.deco(3, 0.1, 1.9, PAINT, -0.6, 1.8, 0);
  k.deco(3.4, 0.36, 2.06, '#a06a3c', -0.6, 0.55, 0);
  for (const x of [-1.5, 1.5]) {
    for (const s of both) {
      k.off(0.75, 0.75, 0.24, '#2b2f36', x, 0, s * 0.95);
      k.deco(0.34, 0.34, 0.28, '#d5dadf', x, 0.2, s * 0.95);
    }
  }
  for (const s of both) {
    k.deco(0.1, 0.2, 0.36, BULB, 2.42, 0.8, s * 0.7, glow);
    k.deco(0.1, 0.2, 0.3, RED, -2.42, 0.75, s * 0.75);
    k.deco(0.16, 0.2, 2.1, '#c4cad0', s * 2.44, 0.42, 0);
  }
});
/** A dugout for a ball team: a bench under a roof, open to the south with a rail to lean on. */
piece('Buildings', 'ground', 'Dugout', { c: colour(RED) }, (k, { c }) => {
  k.off(11, 2.4, 0.4, c, 0, 0, -1.6);
  for (const s of both) {
    k.off(0.4, 1.2, 2.2, c, s * 5.3, 0, -0.5);
    k.off(3.4, 0.95, 0.16, PAINT, s * 3.2, 0, 1.6);
  }
  for (const x of [-5.3, -1.4, 1.4, 5.3]) k.off(0.24, 2.4, 0.24, PAINT, x, 0, 1.6);
  k.off(8, 0.5, 0.6, PLANK, 0, 0, -0.9);
  k.off(11.8, 0.3, 4.2, NAVY, 0, 2.4, 0);
  k.deco(11.9, 0.12, 4.3, PAINT, 0, 2.68, 0);
  for (const x of [-3, 3]) k.hang(x, 2.4, 0, 0.35);
  for (let i = 0; i < 5; i++) k.deco(0.09, 0.9, 0.09, '#d9b27c', -4.6 + i * 0.22, 0.05, -1.3, { rx: 0.2 });
});
/** The screen behind home plate, round a corner to its northwest. Paint and sight go through. */
piece('Walls and forts', 'ground', 'Backstop', {}, k => {
  for (const [l, x, z, t] of [
    [9, 0, -2.5, 0],
    [9, -4.5, 2, 1],
  ]) {
    const w = t ? 0.12 : l;
    const d = t ? l : 0.12;
    k.off(w, 5, d, '#fff', x, 0, z, { hide: true, see: true });
    k.off(t ? 0.3 : l, 1, t ? l : 0.3, '#2f7d4a', x, 0, z);
    for (let y = 1.6; y < 5; y += 0.7) k.deco(t ? 0.05 : l, 0.05, t ? l : 0.05, '#c9d0d6', x, y, z);
    for (let u = -l / 2; u <= l / 2 + 0.01; u += 1.5)
      k.deco(0.12, 5, 0.12, '#2f7d4a', x + (t ? 0 : u), 0, z + (t ? u : 0));
  }
});
/** The scoreboard past the outfield, with a catwalk to climb to behind it. It faces south. */
piece('Landmarks', 'ground', 'Scoreboard', {}, k => {
  for (const x of [-5.4, 0, 5.4]) k.off(0.4, 8, 0.4, PAINT, x, 0, 0);
  k.off(12.4, 4.6, 0.5, '#24553a', 0, 3.4, 0);
  k.deco(12.8, 0.3, 0.7, PAINT, 0, 8, 0);
  k.deco(12.8, 0.3, 0.7, PAINT, 0, 3.2, 0);
  bulbs(k, -6, 6, 8.35, 0.2, 1);
  word(k, 'VISITOR', -2.9, 6.55, 0.27, 0.16, PAINT);
  word(k, 'HOME', -3.86, 4.7, 0.27, 0.16, PAINT);
  for (const [y, s] of [
    [6.55, '0203'],
    [4.7, '1041'],
  ] as const)
    [...s].forEach((c, i) => {
      k.deco(1, 1.2, 0.06, '#173a28', 0.9 + i * 1.35, y - 0.6, 0.27);
      word(k, c, 0.9 + i * 1.35, y, 0.31, 0.17, GOLD);
    });
  k.box(12.4, 0.25, 1.8, PLANK, 0, 3.35, -1.15);
  k.rail('x', 0, 3.6, -2, 12.4, [[0, 1.5]], 0.8, PAINT);
  for (const s of both) k.rail('z', s * 6.1, 3.6, -1.1, 1.7, [], 0.8, PAINT);
  k.ladder(0, -2.05, 0, 3.6, 'n');
  for (const x of [-5.4, 5.4]) k.off(0.3, 3.35, 0.3, PAINT, x, 0, -1.9);
});
