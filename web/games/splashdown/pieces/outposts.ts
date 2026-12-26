// Splashdown's landmarks away from its towns: a fort over the sea, a temple in the forest, an observatory, a sawmill, a
// farm, a gun battery and houses in a cliff.
import { C, FLOOR, type Kit, type Opening, type Rect, type Side, cut, door, hash, win } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { colour, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const TAU = Math.PI * 2;
const OLD = ['#9b988f', '#aaa69b', '#8b8983', '#b7b2a6'];
const MOSS = ['#6f9a45', '#7fae4e', '#5f8a3f'];
const IRON = '#3f4654';
const RUST = '#a5562f';
/** Old stones showing here and there on a wall that faces a side, `v` out from the middle, from `a` to `b` along it. */
function weathered(
  k: Kit,
  side: Side,
  v: number,
  a: number,
  b: number,
  y0: number,
  y1: number,
  seed: number,
  cs: readonly string[] = OLD,
  moss = 0.2,
  skip: (u: number, y: number) => boolean = () => false,
) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  for (let i = 0, n = ((b - a) * (y1 - y0)) / 1.9; i < n; i++) {
    const u = a + 0.5 + (b - a - 1) * hash(i, seed, 141);
    const y = y0 + 0.1 + (y1 - y0 - 0.7) * hash(i, seed, 142);
    const w = 0.6 + 0.6 * hash(i, seed, 143);
    const c = hash(i, seed, 144) < moss ? MOSS[i % 3] : cs[i % cs.length];
    if (skip(u, y)) continue;
    k.deco(along ? w : 0.08, 0.42, along ? 0.08 : w, c, along ? u : s * v, y, along ? s * v : u);
  }
}
/** Ivy hanging from `top` down a wall. */
const ivy = (k: Kit, side: Side, v: number, u: number, w: number, top: number, drop: number, seed: number) => {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  for (let i = 0; i < w / 0.55; i++) {
    const l = drop * (0.4 + 0.6 * hash(i, seed, 145));
    const x = u - w / 2 + 0.3 + i * 0.55;
    k.deco(
      along ? 0.5 : 0.14,
      l,
      along ? 0.14 : 0.5,
      ['#4f8f3f', '#5fa24a', '#3f7d3a'][i % 3],
      along ? x : s * (v + 0.06),
      top - l,
      along ? s * (v + 0.06) : x,
      { breeze: 0.08 },
    );
  }
};
const cannon = (k: Kit, x: number, y: number, z: number, s = -1) => {
  k.off(0.9, 0.5, 1.7, '#6b4a30', x, y, z);
  for (const i of both) {
    for (const j of both) k.deco(0.16, 0.5, 0.5, '#4a3222', x + i * 0.5, y, z + j * 0.55);
  }
  k.off(0.46, 0.46, 2.6, IRON, x, y + 0.5, z + s * 0.6);
  k.deco(0.58, 0.58, 0.3, IRON, x, y + 0.44, z + s * 1.8);
  k.deco(0.56, 0.56, 0.4, IRON, x, y + 0.45, z - s * 0.6);
};

/**
 * An old fort, 34 m by 28, its back to the sea. The gate looks south. Every wall can be walked, through its towers, but
 * for a corner that has fallen in.
 */
piece('Landmarks', 'ground', 'Sea fort', { flag: colour('#d8432e') }, (k, { flag }) => {
  const W = 17;
  const D = 14;
  const T = 6;
  const S = OLD[1];
  const S2 = OLD[0];
  const top = OLD[3];
  const hz = D - T / 2;
  const hx = W - T / 2;
  // Three towers, each with a way in from the yard, onto the wall walks and up to its roof.
  const tower = (x: number, z: number, down: Side, walk: Side[]) => {
    const up = Object.fromEntries(
      (['n', 's', 'e', 'w'] as const).map(s => [
        s,
        walk.includes(s) ? [door(0, 1.6, 2.3)] : [[0, 0.7, 0.9, 2.2] as Opening],
      ]),
    );
    const o = (s: Side): Opening[] => (s === down ? [door(0, 1.6, 2.3)] : []);
    k.house(x, z, T, T, {
      fl: 2,
      r: 'flat',
      c: S,
      floor: C.wood,
      deck: top,
      parapet: 0.9,
      inner: false,
      n: o('n'),
      s: o('s'),
      e: o('e'),
      w: o('w'),
      up,
      stair: down === 'n' ? 's' : down === 's' ? 'n' : down === 'e' ? 'w' : 'e',
    });
    for (const i of both) {
      for (const j of both) {
        for (let y = 0.4; y < 5.3; y += 0.7)
          k.deco(
            Math.round(y * 10) % 2 ? 0.95 : 0.6,
            0.62,
            Math.round(y * 10) % 2 ? 0.6 : 0.95,
            OLD[Math.round(y * 3) % 4],
            x + i * (T / 2 - 0.22),
            y,
            z + j * (T / 2 - 0.22),
          );
      }
    }
    k.deco(T + 0.5, 0.4, T + 0.5, S2, x, 5.4, z);
    k.deco(T + 0.5, 0.6, T + 0.5, S2, x, -0.1, z);
    for (const s of both) {
      k.merlons('x', x, z + s * (T / 2 - 0.1), T + 0.2, 6.9, S2, [], 0.5, 0.9, 1.75, 0.7);
      k.merlons('z', x + s * (T / 2 - 0.1), z, T - 1.2, 6.9, S2, [], 0.5, 0.9, 1.75, 0.7);
    }
  };
  tower(-hx, -hz, 'e', ['e', 's']);
  tower(hx, -hz, 'w', ['w', 's']);
  tower(-hx, hz, 'e', ['n', 'e']);
  // The sea side: vaults to fire from, with the guns over them.
  const a = -W + T;
  const b = W - T;
  const l = b - a;
  k.house(0, -hz, l, T, {
    r: 'flat',
    c: S,
    deck: top,
    parapet: 0.9,
    noHatch: true,
    inner: false,
    gaps: [
      ['e', 0, 1.7],
      ['w', 0, 1.7],
      ['s', 0, 2],
    ],
    n: [-8.4, -4.2, 0, 4.2, 8.4].map(x => [x, 1.4, 1, 2]),
    s: [
      [-6.5, 1.8, 0, 2.3],
      [0, 0.6, 1.2, 2],
      [6.5, 1.8, 0, 2.3],
    ],
    e: [],
    w: [],
  });
  for (const x of [-3.6, 3.6]) k.wall('z', x, -hz - 1.2, 2.4, 2.7, [], S2);
  k.merlons('x', 0, -D + 0.15, l, 3.9, S2, [], 0.5, 1.2, 4.2, 0.8);
  for (const x of [-7.5, -2.5, 2.5, 7.5]) cannon(k, x, 3, -hz - 0.8);
  k.stairs(0, 0, -hz + T / 2 + 6 * 0.6 - 0.3, 2, 6, 'n', S2);
  // The wall walks: the west whole, the south as far as the gate and over it, the east broken off short.
  const wall = (x0: number, z0: number, x1: number, z1: number, out: Side) => {
    k.span(x0, 0, z0, x1, FLOOR, z1, S);
    const along = out === 'n' || out === 's';
    const m = along ? (x0 + x1) / 2 : (z0 + z1) / 2;
    const L = along ? x1 - x0 : z1 - z0;
    const e = out === 'n' ? z0 + 0.25 : out === 's' ? z1 - 0.25 : out === 'w' ? x0 + 0.25 : x1 - 0.25;
    if (along) {
      k.off(L, 0.5, 0.5, S2, m, FLOOR, e);
      k.merlons('x', m, e, L - 0.4, FLOOR + 0.5, S2, [], 0.5, 1, 1.9, 0.7);
    } else {
      k.off(0.5, 0.5, L, S2, e, FLOOR, m);
      k.merlons('z', e, m, L - 0.4, FLOOR + 0.5, S2, [], 0.5, 1, 1.9, 0.7);
    }
  };
  wall(-W + 0.4, -D + T, -W + 3, D - T, 'w');
  wall(W - 3, -D + T, W - 0.4, 2, 'e');
  wall(-W + T, D - 3, -3.4, D - 0.4, 's');
  wall(3.4, D - 3, 9, D - 0.4, 's');
  for (const s of both) {
    k.off(1.2, 6.2, 1.6, S2, s * 2.8, 0, D - 0.5);
    k.off(1.2, 2.6, 2, S2, s * 2.8, 0, D - 2.3);
    k.deco(1.5, 0.4, 1.9, top, s * 2.8, 6.1, D - 0.5);
    k.deco(0.5, 0.5, 0.5, S, s * 2.8, 6.5, D - 0.5);
  }
  k.box(7, 0.4, 2.6, C.wood, 0, 2.6, D - 1.7);
  k.off(4.4, 0.9, 0.4, S, 0, FLOOR, D - 0.4);
  for (let i = -3; i <= 3; i++) k.deco(0.12, 1, 0.12, IRON, i * 0.55, 2, D - 0.5);
  k.deco(4.2, 0.12, 0.14, IRON, 0, 2.3, D - 0.5);
  // Where the southeast tower fell: a way up over the rubble.
  for (const [x, z, w, h, d] of [
    [10.2, 12.4, 2.4, 2.5, 2.6],
    [12.3, 12.2, 2, 2, 2.4],
    [14, 11, 2.2, 1.5, 2],
    [13.2, 8.8, 2, 1, 1.8],
    [11, 9, 1.6, 0.5, 1.6],
    [15.3, 3, 2.6, 2.5, 2],
    [15.1, 5, 2.2, 2, 2],
    [15.6, 7, 1.8, 1.5, 2],
    [13.6, 6.6, 2, 0.95, 1.6],
    [12.2, 5.4, 1.4, 0.45, 1.4],
  ]) {
    k.box(w, h, d, OLD[Math.abs(Math.round(x * 3 + z)) % 4], x, 0, z);
    k.deco(w * 0.6, 0.12, d * 0.5, MOSS[Math.abs(Math.round(x)) % 3], x - 0.2, h, z + 0.2);
  }
  for (let i = 0; i < 12; i++)
    k.deco(0.7, 0.4, 0.6, OLD[i % 4], 9 + 8 * hash(i, 1, 147), 0, 3 + 10 * hash(i, 2, 147), { ry: i });
  weathered(k, 's', D + 0.02, -W + 0.5, -3.6, 0.3, 2.9, 1);
  weathered(k, 's', D - 0.38, 3.6, 8.8, 0.3, 2.9, 2);
  weathered(k, 'w', W + 0.02, -D, D, 0.4, 2.9, 3);
  weathered(
    k,
    'n',
    D + 0.02,
    -W,
    W,
    0.3,
    2.8,
    4,
    OLD,
    0.3,
    (u, y) => (Math.abs((Math.abs(u) % 4.2) - (Math.abs(u) > 10.5 ? 9 : 0)) < 1.3 && y > 0.5) || y > 2.3,
  );
  weathered(k, 'e', W + 0.02, -D, 1.8, 0.4, 2.9, 5);
  ivy(k, 'w', W - 0.4, -2, 7, 3.4, 2.8, 1);
  ivy(k, 's', D - 0.4, -7, 4, 3.4, 2.6, 2);
  ivy(k, 'n', D, 12.5, 3, 5.5, 4, 3);
  ivy(k, 's', D - 11.1, 9, 3, 2.9, 2, 4);
  // The yard: a well house, the powder store and what the garrison left.
  k.house(7.5, 4.5, 6, 5, { c: '#c9bfa8', rc: '#8a4a35', n: [door(0.8)], s: [win(0)], e: [], w: [door(0.6)] });
  k.off(2.2, 0.9, 2.2, S2, -4, 0, 3);
  k.deco(1.5, 0.04, 1.5, '#28465a', -4, 0.89, 3);
  for (const s of both) k.off(0.2, 2.3, 0.2, '#6b4a30', -4 + s * 0.95, 0.9, 3);
  k.off(2.6, 0.25, 1.9, '#8a4a35', -4, 3.2, 3);
  k.deco(1.9, 0.18, 0.18, '#6b4a30', -4, 2.7, 3);
  k.deco(0.4, 0.4, 0.4, '#a5733f', -4, 1.5, 3);
  k.crate(-10, 6.5);
  k.crate(-9.4, 8.2, 1.1);
  k.off(1, 1.2, 1, '#b07a44', -8, 0, 7);
  for (const [x, z] of [
    [-1.5, 6.6],
    [1.8, -3.6],
    [-11.6, -1.5],
  ]) {
    for (const [i, j, y] of [
      [0, 0, 0],
      [0.42, 0, 0],
      [0.21, 0.36, 0],
      [0.21, 0.12, 0.34],
    ])
      k.deco(0.38, 0.38, 0.38, IRON, x + i, y, z + j);
  }
  cannon(k, -9, 0, 0.5, 1);
  k.off(3, 1.1, 0.8, '#c8b28a', 1.8, 0, 1.2);
  k.off(0.8, 1.1, 2.6, '#c8b28a', 3.2, 0, 0.2);
  k.deco(0.2, 5, 0.2, C.dark, -hx, 6, -hz);
  for (let i = 0; i < 4; i++)
    k.deco(0.62, 1.2 - i * 0.16, 0.06, flag, -hx + 0.42 + i * 0.6, 9.6 + i * 0.08, -hz, { breeze: 0.2 + i * 0.25 });
  k.lamps.push({ x: 0, y: 2.2, z: -hz, i: 4, night: true }, { x: 0, y: 2.4, z: D - 3.6, i: 4, night: true });
});

/**
 * A stepped temple the forest has taken back, 21 m across. Steps climb its south side to a shrine, and a passage runs
 * through under it from west to east, past an idol.
 */
piece('Landmarks', 'ground', 'Lost temple', { glow: colour('#5ff0c0') }, (k, { glow }) => {
  const G = ['#8f9484', '#9ca18f', '#7f8576', '#aaae9a'];
  const H = 2.5;
  const half = [10.5, 7.5, 4.5];
  const pass: Rect = [-12, -1.3, 12, 1.3];
  const hall: Rect = [-3.6, -3.6, 3.6, 3.6];
  // The stairs are cut out of each tier rather than laid over it.
  for (const [i, h] of half.entries()) {
    const holes: Rect[] = i === 0 ? [pass, hall] : i === 1 ? [hall] : [];
    for (const [a, b, c, d] of cut([-h, -h, h, h], holes)) k.span(a, i * H - (i ? 0 : 1), b, c, (i + 1) * H, d, G[i]);
    for (const s of both) {
      k.deco(h * 2 + 0.3, 0.45, 0.3, G[3], 0, (i + 1) * H - 0.5, s * h);
      k.deco(0.3, 0.45, h * 2 + 0.3, G[3], s * h, (i + 1) * H - 0.5, 0);
    }
  }
  for (const s of both) {
    k.box(half[0] - 3.6, 0.25, 2.6, G[0], (s * (half[0] + 3.6)) / 2, H - 0.25, 0);
  }
  k.box(7.2, 0.3, 7.2, G[1], 0, 2 * H - 0.3, 0);
  k.stairs(0, 0, half[0] + 2.7, 4, 5, 'n', G[3]);
  for (const i of [1, 2]) k.stairs(0, i * H, half[i] + 2.7, 4, 5, 'n', G[3]);
  for (const s of both) {
    for (const [i, h] of half.entries()) {
      k.off(0.9, 0.9 + (i ? 0 : 0.2), 0.9, G[2], s * 2.6, i * H, h + 2.6);
      k.deco(0.5, 0.5, 0.5, glow, s * 2.6, i * H + (i ? 0.9 : 1.1), h + 2.6, { glow: true });
    }
  }
  // The shrine.
  const y = 3 * H;
  for (const i of both) {
    for (const j of both) {
      k.off(0.8, 2.6, 0.8, G[1], i * 2.6, y, j * 2.6);
      k.deco(1.1, 0.3, 1.1, G[3], i * 2.6, y + 2.3, j * 2.6);
    }
  }
  k.off(6.6, 0.6, 6.6, G[0], 0, y + 2.6, 0);
  k.off(4.4, 0.6, 4.4, G[1], 0.2, y + 3.2, 0);
  k.off(2.2, 0.7, 2.2, G[3], 0, y + 3.8, 0);
  k.box(1.6, 0.5, 1.6, G[3], 0, y, 0);
  k.deco(0.7, 0.7, 0.7, glow, 0, y + 0.9, 0, { glow: true, ry: 0.78, rx: 0.6 });
  k.deco(20.6, 0.04, 2.6, G[2], 0, 0, 0);
  k.deco(7.2, 0.05, 7.2, G[0], 0, 0, 0);
  // The idol in the hall, its eyes alight, and carvings down the passage.
  k.off(1.8, 0.6, 1.8, G[3], 0, 0, -2.6);
  k.off(1.4, 2, 1.2, G[1], 0, 0.6, -2.7);
  k.deco(1.7, 0.4, 1.4, G[2], 0, 2.5, -2.7);
  for (const s of both) {
    k.deco(0.3, 0.24, 0.08, glow, s * 0.32, 1.9, -2.07, { glow: true });
    k.deco(0.35, 0.8, 0.3, G[2], s * 0.75, 0.9, -2.4);
  }
  k.deco(0.7, 0.18, 0.08, '#3a3f38', 0, 1.35, -2.07);
  k.lamps.push({ x: 0, y: 2.6, z: -1.4, i: 7 }, { x: -8, y: 1.9, z: 0, i: 3 }, { x: 8, y: 1.9, z: 0, i: 3 });
  for (const x of [-8, 8]) {
    for (const s of both) {
      k.deco(0.5, 0.5, 0.1, glow, x, 1.3, s * 1.27, { glow: true, rz: 0.78 });
      k.deco(1.4, 0.16, 0.12, G[3], x, 0.8, s * 1.27);
    }
  }
  for (const s of both) {
    k.off(0.7, 0.8, 0.7, G[3], s * 2.9, 0, 2.9);
    k.off(0.7, 0.8, 0.7, G[3], s * 2.9, 0, -2.9);
  }
  // Two great heads either side of the steps, one gone over on its face.
  k.off(2, 2.4, 1.8, G[1], -5.6, 0, 13);
  k.deco(2.3, 0.6, 2.1, G[3], -5.6, 2.2, 13);
  for (const s of both) k.deco(0.45, 0.3, 0.1, '#3a3f38', -5.6 + s * 0.5, 1.5, 13.92);
  k.deco(0.4, 0.7, 0.3, G[2], -5.6, 0.85, 14);
  k.deco(1, 0.16, 0.1, '#3a3f38', -5.6, 0.45, 13.92);
  k.box(2.6, 1.1, 2, G[1], 5.9, 0, 13.2);
  k.deco(0.6, 0.9, 2.2, G[3], 7, 0.1, 13.2);
  for (const [i, h] of half.entries()) {
    for (const [n, s] of (['s', 'n', 'e', 'w'] as const).entries()) {
      weathered(
        k,
        s,
        h + 0.02,
        -h,
        h,
        i * H + 0.1,
        (i + 1) * H - 0.3,
        i * 4 + n,
        G,
        0.34,
        u => (s === 's' && Math.abs(u) < 2.3) || ((s === 'e' || s === 'w') && i === 0 && Math.abs(u) < 1.6),
      );
      ivy(
        k,
        s,
        h,
        (hash(i, n, 149) - 0.5) * h + (s === 's' ? Math.sign(hash(i, n, 149) - 0.5) * 3.4 : i ? 0 : 5),
        2.6 + 2 * hash(i, n, 150),
        (i + 1) * H,
        2.2,
        i * 4 + n + 9,
      );
    }
  }
  // Trees have seeded on it.
  for (const [x, z, q, n] of [
    [-8.9, 5, H, 0.9],
    [8.8, -6, H, 1.1],
    [-5.8, -6, 2 * H, 0.8],
  ]) {
    k.off(0.5 * n, 2.6 * n, 0.5 * n, '#7a5a3c', x, q, z);
    k.off(2.8 * n, 1.3 * n, 2.6 * n, '#3f8a45', x, q + 2.3 * n, z, { breeze: 0.2 });
    k.off(1.8 * n, 1.1 * n, 1.8 * n, '#5aa850', x, q + 3.6 * n, z, { breeze: 0.5, emit: 'leaves' });
    for (let i = 0; i < 4; i++)
      k.deco(0.2, 1.6, 0.2, '#7a5a3c', x + Math.cos(i * 1.6) * 0.7 * n, q - 1, z + Math.sin(i * 1.6) * 0.7 * n, {
        rz: 0.4 * Math.cos(i * 1.6),
      });
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.95 + 0.4;
    const r = 13 + 2 * hash(i, 5, 151);
    const x = r * Math.cos(a);
    const z = r * Math.sin(a);
    if ((Math.abs(x) < 3.4 && z > 0) || Math.abs(z) < 2.4) continue;
    const g = k.surface(x, z);
    k.off(1.3, 0.7 + 0.5 * hash(i, 6, 151), 1.1, G[i % 4], x, g - 0.2, z);
    k.deco(0.9, 0.1, 0.8, MOSS[i % 3], x, g + 0.5 + 0.5 * hash(i, 6, 151), z);
  }
});

/**
 * A round observatory with its shutter open and the telescope out. A gallery runs round it, up steps from the south.
 */
piece(
  'Landmarks',
  'ground',
  'Observatory',
  { dome: colour('#e9edf2'), trim: colour('#2f6f8f') },
  (k, { dome, trim }) => {
    const W = 11;
    const c = '#f2ead8';
    const h = W / 2;
    k.house(0, 0, W, W, {
      fl: 2,
      r: 'none',
      c,
      rc: trim,
      floor: '#7a5a48',
      inner: false,
      n: [door(-2.5)],
      s: [win(-3), door(1.8), win(4, 1)],
      e: [win(-2.5), win(2.5)],
      w: [win(2.5)],
      stair: 'w',
      up: { n: [win(-3), win(3)], s: [door(0, 1.8)], e: [door(0, 1.6)], w: [win(3)] },
    });
    for (const i of both) {
      for (const j of both) k.deco(0.62, 6, 0.62, '#fbf6ea', i * (h - 0.2), 0, j * (h - 0.2));
    }
    // The gallery.
    const g = h + 1.9;
    k.slab(
      [-g, -g, g, g],
      FLOOR,
      '#c7b79a',
      [
        [-h, -h, h, h],
        [2.9, h, 5.1, g],
      ],
      0.3,
    );
    k.railing([-g, -g, g, g], FLOOR, [['s', 4, 2.2]], 0.8, trim);
    for (const i of both) {
      for (const j of [-1, 0, 1]) {
        k.off(0.3, 2.7, 0.3, c, i * (g - 0.2), 0, j * (g - 0.2));
        if (j) k.off(0.3, 2.7, 0.3, c, 0.01, 0, j * (g - 0.2));
      }
    }
    k.stairs(4, 0, g + 6 * 0.6 - 0.3 - 1.9, 2, 6, 'n', '#b0a48c');
    // The dome, ring on ring, open along its south side for the telescope.
    const y = 2 * FLOOR;
    k.off(W + 0.5, 0.35, 0.7, trim, 0, y, -h);
    k.off(W + 0.5, 0.35, 0.7, trim, 0, y, h);
    for (const s of both) k.off(0.7, 0.35, W - 0.8, trim, s * h, y, 0);
    for (let i = 0; i < 6; i++) {
      const a = ((i / 6) * Math.PI) / 2;
      const r = (h + 0.1) * Math.cos(a) * 1.02;
      const q = y + 0.35 + (h - 0.2) * Math.sin(a);
      const t = (h - 0.2) * (Math.sin((((i + 1) / 6) * Math.PI) / 2) - Math.sin(a)) + 0.05;
      const th = Math.max(0.5, r - (h + 0.1) * Math.cos((((i + 1) / 6) * Math.PI) / 2) + 0.15);
      const e = r * 0.42;
      const gap = 1.1;
      const cc = i % 2 ? '#dfe5ec' : dome;
      k.off(r * 2 - e, t, th, cc, 0, q, -r + th / 2);
      for (const s of both) {
        k.off(th, t, r * 2 - e, cc, s * (r - th / 2), q, 0);
        if (r - e / 2 > gap) k.off(r - e / 2 - gap, t, th, cc, (s * (gap + r - e / 2)) / 2, q, r - th / 2);
        for (const j of both) k.off(e / 2 + 0.3, t, e / 2 + 0.3, cc, s * (r - e / 2 - 0.05), q, j * (r - e / 2 - 0.05));
      }
      for (const s of both) {
        if (r > gap + 0.3) k.deco(0.2, t + 0.04, 0.4, trim, s * (gap + 0.1), q, r + 0.05);
      }
    }
    k.off(1.1, 2.2, 1.1, trim, 0, FLOOR, -0.6);
    k.deco(1.5, 0.3, 1.5, '#f2c14a', 0, FLOOR + 2.1, -0.6);
    const tube = (l: number, w: number, at: number, cc: string) =>
      k.deco(w, w, l, cc, 0, FLOOR + 3.2 + at * 0.62 - w / 2, 0.1 + at * 0.78, { rx: -0.67 });
    tube(3.2, 1, 0.2, '#f7f1e3');
    tube(6.4, 1.3, 4.6, '#f7f1e3');
    tube(0.5, 1.55, 7.6, trim);
    tube(0.4, 1.5, 3.4, '#f2c14a');
    tube(0.3, 1.2, 1.4, '#f2c14a');
    tube(0.9, 0.4, -1.8, IRON);
    // Charts, a desk and a globe downstairs, and stars on the ceiling.
    k.off(2.4, 0.9, 0.9, C.wood, 2.6, 0, -4.4);
    k.deco(1.1, 0.03, 0.7, '#f7f1e3', 2.6, 0.9, -4.4);
    k.off(0.6, 0.8, 0.6, '#5c3a29', 3.9, 0, 0.5);
    k.deco(0.7, 0.7, 0.7, '#3f86c9', 3.9, 0.85, 0.5);
    k.deco(0.72, 0.3, 0.4, '#7fb84a', 3.9, 1.1, 0.55);
    for (const [x, q] of [
      [-0.2, 1.4],
      [1.6, 1.5],
    ]) {
      k.deco(1.3, 1, 0.05, '#22314f', x, q, -h + 0.44);
      for (let i = 0; i < 6; i++)
        k.deco(0.07, 0.07, 0.03, '#fff3b0', x - 0.5 + hash(i, 1, 153), q + 0.1 + 0.8 * hash(i, 2, 153), -h + 0.47, {
          glow: true,
        });
    }
    k.lamps.push({ x: 0, y: 2.5, z: 0, i: 5 }, { x: 0, y: FLOOR + 2.4, z: 1.5, i: 4 });
  },
);

/**
 * A sawmill: an open shed over the great saw with a drying loft over that, a yard of stacked logs and a crane. 30 m by
 * 20.
 */
piece('Landmarks', 'ground', 'Sawmill', { roof: colour('#8a4a35') }, (k, { roof }) => {
  const P = '#8c6440';
  const P2 = '#a97c4e';
  const CUT = '#e0b880';
  for (const x of [-8, -4, 0, 4]) {
    for (const z of [-4.6, 4.6]) {
      k.off(0.45, 6, 0.45, P, x, 0, z);
      k.deco(0.2, 1.6, 0.2, P, x + 0.5, 2, z, { rz: -0.75 });
    }
  }
  k.slab([-8.3, -4.9, 4.3, 4.9], 3.2, P2, [[-7.6, 1.6, -6.2, 4.4]], 0.25);
  k.railing([-8.3, -4.9, 4.3, 4.9], 3.2, [['e', 0, 2.4]], 0.8, P);
  k.ladder(-6.9, 1.6, 0, 3.2, 's');
  for (let i = 0; i < 6; i++) {
    const s = 11 * (1 - i / 6.6);
    k.off(14.2, 0.5, s, i % 2 ? '#7c412e' : roof, -2, 6 + i * 0.5, 0);
    for (const e of both) {
      if (s > 2.6) k.deco(0.12, 0.46, s - 1.4, i % 2 ? P : P2, -2 + e * 7.1, 6 + i * 0.5, 0);
    }
  }
  // The chute the planks slide down, and a way up.
  for (let i = 0; i < 7; i++) k.box(0.95, 0.35, 2.2, P2, 4.75 + i * 0.95, 2.75 - i * 0.42, 0);
  for (const s of both) k.deco(6.8, 0.16, 0.14, P, 7.6, 1.8, s * 1.1, { rz: -0.415 });
  for (const x of [6.5, 8.5]) k.off(0.3, 3 - (x - 4.3) * 0.44 - 0.5, 1.6, P, x, 0, 0);
  // The saw and its bench, with a log halfway through.
  k.off(6.6, 0.95, 1.1, P, -2.4, 0, -1.4);
  k.deco(6.8, 0.1, 1.3, IRON, -2.4, 0.93, -1.4);
  k.off(3.4, 0.8, 0.8, '#8a5f3f', -4, 1.02, -1.4);
  k.deco(0.05, 0.7, 0.7, CUT, -2.27, 1.07, -1.4);
  k.moving({ kind: 'wheel', x: -1.6, y: 1.25, z: -1.4, yaw: Math.PI / 2, r: 0.8 }, () => {
    for (let i = 0; i < 6; i++)
      k.deco(1.9, 0.36, 0.05, i % 2 ? '#d5dbe3' : '#c3ccd6', -1.6, 1.07, -1.4, { rz: (i * Math.PI) / 6 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      k.deco(0.18, 0.18, 0.06, '#eef2f6', -1.6 + 0.98 * Math.cos(a), 1.16 + 0.98 * Math.sin(a), -1.4, { rz: a + 0.4 });
    }
    k.deco(0.3, 0.3, 0.12, '#d8452b', -1.6, 1.1, -1.4);
  });
  k.off(1.6, 1.7, 1.4, '#a8331f', 2.4, 0, -3.6);
  k.deco(0.3, 2, 0.3, IRON, 2.7, 1.7, -3.8);
  k.deco(0.3, 0.06, 0.3, C.ink, 2.7, 3.72, -3.8);
  k.deco(0.9, 0.9, 0.2, '#f2c14a', 2, 0.4, -2.86);
  for (const [x, z, w, h, d] of [
    [1.6, 2.6, 2.2, 0.5, 2],
    [1.7, 2.7, 1.5, 0.95, 1.3],
  ])
    k.box(w, h, d, '#ecc98f', x, 0, z);
  for (let i = 0; i < 5; i++) k.box(2.6, 0.24, 1.2, i % 2 ? CUT : '#d4a86c', -5, i * 0.24, 3.2);
  k.off(1.2, 1.4, 3.4, '#d4a86c', -7.2, 3.2, -3);
  k.off(3, 1, 1.2, CUT, -2, 3.2, -4);
  k.off(1.4, 1.2, 1.4, C.wood, 2.6, 3.2, 3.6);
  // Logs stacked as high as a man, with alleys between.
  const pile = (x: number, z: number, l: number, n: number) => {
    for (let r = 0; r < n; r++) {
      for (let i = 0; i < n - r + 1; i++) {
        const q = z + (i - (n - r) / 2) * 0.9;
        const u = x + 0.5 * (hash(i, r, Math.round(x)) - 0.5);
        k[r === n - 1 ? 'box' : 'off'](l, 0.8, 0.86, (i + r) & 1 ? '#8a5f3f' : '#7a5236', u, r * 0.74, q);
        for (const e of both) {
          k.deco(0.05, 0.66, 0.7, CUT, u + e * (l / 2 + 0.01), r * 0.74 + 0.07, q);
          k.deco(0.06, 0.26, 0.28, '#c4965e', u + e * (l / 2 + 0.02), r * 0.74 + 0.27, q);
        }
      }
    }
    for (const s of both) k.off(0.2, 1.1, 0.2, P, x + s * l * 0.3, 0, z + (n / 2) * 0.9 + 0.62);
  };
  pile(-10.5, -8.4, 7, 3);
  pile(-1.5, -8.6, 6.5, 2);
  pile(10.5, -5.4, 7, 3);
  pile(10.8, 5, 6, 2);
  pile(-1, 8.2, 7.4, 3);
  pile(-11.8, 7.6, 5.6, 2);
  // The crane, a log swinging from it.
  k.off(1.4, 0.8, 1.4, OLD[2], 6.4, 0, 8.4);
  k.off(0.5, 8, 0.5, P, 6.4, 0.8, 8.4);
  k.deco(7, 0.34, 0.34, P, 8.6, 7.6, 8.4, { rz: 0.22 });
  k.moving({ kind: 'rock', x: 11.6, y: 8.3, z: 8.4, yaw: 0, axis: 'across', swing: 0.05, rate: 0.9 }, () => {
    k.deco(0.06, 4, 0.06, C.ink, 11.6, 4.3, 8.4);
    k.deco(4.2, 0.7, 0.7, '#8a5f3f', 11.6, 3.6, 8.4);
    for (const s of both) k.deco(0.05, 0.6, 0.6, CUT, 11.6 + s * 2.11, 3.65, 8.4);
  });
  k.hang(-2, 3, 0, 0.4);
  k.lamps.push({ x: -2, y: 5.2, z: 0, i: 4, night: true });
});

/** A red barn with hay lofts either side, its great doors open north and south, 16 m by 12. */
piece('Buildings', 'ground', 'Red barn', { walls: colour('#b5382c') }, (k, { walls }) => {
  const W = 12;
  const D = 16;
  const x1 = W / 2;
  const z1 = D / 2;
  const T = '#f7f1e3';
  const big: Opening[] = [[0, 3.6, 0, 3.1]];
  for (const s of both) {
    k.wall('x', 0, s * (z1 - 0.2), W, 5, big, walls, 0, 0.4, T);
    k.wall(
      'z',
      s * (x1 - 0.2),
      0,
      D - 0.8,
      5,
      s < 0 ? [win(-5), door(0), win(5)] : [win(-5), win(0), win(5)],
      walls,
      0,
      0.4,
      T,
    );
  }
  for (const i of both) {
    for (const j of both) k.deco(0.5, 5, 0.5, T, i * (x1 - 0.18), 0, j * (z1 - 0.18));
  }
  // Gambrel ends and roof.
  for (const [i, [w, h]] of (
    [
      [W + 1.4, 0.6],
      [W - 0.2, 0.7],
      [W - 1.6, 0.7],
      [W - 3.2, 0.6],
      [W - 5.6, 0.5],
      [W - 8.6, 0.4],
    ] as const
  ).entries()) {
    const y = [5, 5.6, 6.3, 7, 7.6, 8.1][i];
    k.off(w, h, D + 1, i % 2 ? '#565f70' : '#626c7e', 0, y, 0);
    if (w > 5) {
      for (const s of both) k.deco(w - 1.6, h, 0.1, walls, 0, y, s * (z1 + 0.5));
    }
  }
  for (const s of both) {
    k.deco(2.2, 1.9, 0.12, T, 0, 5.5, s * (z1 + 0.56));
    k.deco(1.8, 1.5, 0.14, '#5c2a22', 0, 5.7, s * (z1 + 0.57));
    for (const e of both) {
      k.off(2, 3, 0.18, walls, e * 2.9, 0, s * (z1 + 0.12));
      k.deco(1.9, 0.18, 0.06, T, e * 2.9, 0.1, s * (z1 + 0.24));
      k.deco(1.9, 0.18, 0.06, T, e * 2.9, 2.7, s * (z1 + 0.24));
      k.deco(0.18, 3.2, 0.05, T, e * 2.9, -0.1, s * (z1 + 0.24), { rz: 0.58 });
      k.deco(0.18, 3.2, 0.05, T, e * 2.9, -0.1, s * (z1 + 0.245), { rz: -0.58 });
    }
  }
  // Lofts down both sides with a gangway over between them, a ladder up and bales to climb.
  for (const s of both) {
    k.slab(
      [s < 0 ? -x1 + 0.4 : x1 - 3.6, -z1 + 0.4, s < 0 ? -x1 + 3.6 : x1 - 0.4, z1 - 0.4],
      3.25,
      C.wood,
      s < 0 ? [] : [[x1 - 2.5, 0, x1 - 0.4, 3.6]],
      0.25,
    );
    k.rail(
      'z',
      s * (x1 - 3.55),
      3.25,
      0,
      D - 0.8,
      s < 0
        ? [
            [-4.5, 1.8],
            [5.5, 1.4],
          ]
        : [[-4.5, 1.8]],
      0.7,
      C.dark,
    );
    for (const z of [-6.6, -1.2, 3.9]) k.off(0.3, 3, 0.3, C.dark, s * (x1 - 3.5), 0, z);
  }
  k.box(5, 0.25, 1.8, C.wood, 0, 3, -4.5);
  for (const s of both) k.rail('x', 0, 3.25, -4.5 + s * 0.85, 5, [], 0.7, C.dark);
  k.ladder(-(x1 - 3.6), 5.5, 0, 3.25, 'e');
  const hay = (x: number, y: number, z: number, w = 1.6, d = 1.1) => {
    k.box(w, 0.8, d, '#e0bd55', x, y, z);
    for (const s of both) k.deco(0.08, 0.82, d + 0.04, '#b98d35', x + s * w * 0.28, y, z);
    k.deco(w * 0.9, 0.05, d * 0.9, '#efd27a', x, y + 0.8, z);
  };
  hay(4.4, 0, 2.6);
  hay(4.6, 0, 1.4);
  hay(2.9, 0, 2, 1.1, 1.6);
  hay(4.6, 0.8, 1.8);
  hay(4.8, 1.6, 0.6, 1.4, 1.2);
  hay(4.6, 0, 0.3);
  hay(4.6, 0.8, 0.4);
  hay(4.3, 3.25, -2);
  hay(4.3, 3.25, -3.2);
  hay(4.4, 4.05, -2.6);
  hay(-4.4, 3.25, 0.5, 1.6, 1.2);
  hay(-4.4, 3.25, 6.6);
  hay(-4.4, 0, 6.6);
  hay(4.4, 3.25, 6.4);
  // Stalls, and tools on the wall.
  for (const z of [-6, -3]) k.off(3, 1.1, 0.16, C.dark, -4, 0, z);
  k.off(0.16, 1.1, 1.6, C.dark, -2.5, 0, -6.8);
  k.off(0.7, 0.5, 1.8, C.wood, -5.2, 0, -4.5);
  k.deco(0.5, 0.05, 1.6, '#e0bd55', -5.2, 0.48, -4.5);
  for (const [z, c] of [
    [3, IRON],
    [3.8, RUST],
  ] as const) {
    k.deco(0.07, 1.7, 0.07, C.wood, -5.5, 0.8, z, { rx: 0.1 });
    k.deco(0.07, 0.4, 0.4, c, -5.5, 0.6, z);
  }
  k.deco(0.5, 0.9, 0.5, T, 0, 8.4, 0);
  k.deco(0.9, 0.3, 0.9, '#565f70', 0, 9.3, 0);
  k.deco(0.07, 1.3, 0.07, IRON, 0, 9.5, 0);
  k.deco(0.06, 0.4, 0.9, '#f2c14a', 0, 10.4, 0);
  k.hang(0, 4.9, 2, 0.8);
  k.hang(0, 4.9, -2, 0.8);
});
/** A steel silo to climb, with a door at its foot. */
piece('Buildings', 'ground', 'Silo', { h: num(9, 6, 13, 0.5) }, (k, { h }) => {
  const c = '#c3ccd6';
  const r = 2.3;
  const e = 0.7;
  for (const s of both) {
    k.off(0.3, h, 2 * (r - e), c, s * (r - 0.15), 0, 0);
    k.off(2 * (r - e), h - (s > 0 ? 2.3 : 0), 0.3, c, 0, s > 0 ? 2.3 : 0, s * (r - 0.15));
    for (const j of both) k.off(0.75, h, 0.75, '#b3bdc9', s * (r - e + 0.05), 0, j * (r - e + 0.05));
  }
  k.off(0.25, 2.3, 0.3, c, -1.45, 0, r - 0.15);
  k.off(0.25, 2.3, 0.3, c, 1.45, 0, r - 0.15);
  for (let y = 1; y < h; y += 1.2) {
    for (const s of both) {
      k.deco(0.1, 0.12, 2 * (r - e), '#98a4b3', s * r, y, 0);
      if (s < 0 || y > 2.4) k.deco(2 * (r - e), 0.12, 0.1, '#98a4b3', 0, y, s * r);
    }
  }
  k.box(4.6, 0.3, 4.6, '#98a4b3', 0, h, 0);
  k.railing([-2.3, -2.3, 2.3, 2.3], h + 0.3, [['e', 0, 1.4]], 0.8, IRON);
  k.ladder(2.3, 0, 0, h + 0.3, 'e', IRON);
  for (const i of both) {
    for (const j of both) k.off(0.14, 2.3, 0.14, IRON, i * 2.1, h + 0.3, j * 2.1);
  }
  k.off(4.8, 0.4, 4.8, '#b5382c', 0, h + 2.6, 0);
  k.off(3, 0.5, 3, '#c9473a', 0, h + 3, 0);
  k.deco(1.2, 0.5, 1.2, '#b5382c', 0, h + 3.5, 0);
  k.box(2, 0.5, 2, '#e0bd55', -0.5, 0, -0.6);
  k.box(1.2, 0.95, 1.2, '#efd27a', -0.8, 0, -0.9);
});

/**
 * An old coast battery: a concrete casemate with a slit looking north to sea, steps to its roof, and a great gun in a
 * pit before it. 18 m by 20.
 */
piece('Landmarks', 'ground', 'Gun battery', { paint: colour('#7d8a6a') }, (k, { paint }) => {
  const K1 = '#b4b3ab';
  const K2 = '#a3a29a';
  const K3 = '#c4c3ba';
  k.house(0, 5, 14, 8, {
    r: 'flat',
    c: K1,
    deck: K2,
    parapet: 0.5,
    noHatch: true,
    inner: false,
    gaps: [
      ['w', 2.4, 2],
      ['n', 0, 6],
    ],
    n: [
      [-3.6, 4.2, 1.1, 1.75],
      [0, 1.7, 0, 2.3],
      [3.6, 4.2, 1.1, 1.75],
    ],
    s: [door(-4.5), door(4.5)],
    e: [win(1)],
    w: [door(-1.6)],
  });
  k.wall('z', 0.01, 6.4, 4.4, 2.7, [door(0)], K2, 0, 0.3, K3);
  k.off(15.2, 0.5, 9.2, K3, 0, 2.7, 5).x1 -= 0;
  k.boxes.pop();
  for (const s of both) k.deco(14.6, 0.5, 0.5, K3, 0, 2.6, 5 + s * 4.1);
  for (const s of both) k.deco(0.5, 0.5, 8.6, K3, s * 7.1, 2.6, 5);
  k.stairs(-8.05, 0, 7.4 + 6 * 0.6 - 0.3, 1.9, 6, 'n', K2);
  k.box(1.9, 0.3, 2.2, K2, -8.05, 2.7, 6.3);
  k.off(0.3, 2.7, 0.3, K2, -8.8, 0, 5.4);
  for (const i of both) {
    for (const j of both) k.deco(0.62, 2.7, 0.62, K2, i * 6.8, 0, 5 + j * 3.8);
  }
  // Turf on the roof, and a periscope.
  for (const [x, z, w, d] of [
    [-3.5, 6.8, 5, 3],
    [3.6, 5.5, 5.4, 5],
    [-3.6, 2.6, 4.6, 2],
  ]) {
    k.deco(w, 0.14, d, MOSS[1], x, 3, z);
    k.deco(w * 0.6, 0.2, d * 0.5, MOSS[0], x + 0.3, 3, z - 0.2);
  }
  k.off(0.4, 1.6, 0.4, IRON, 5.6, 3, 7.6);
  k.deco(0.5, 0.4, 0.7, IRON, 5.6, 4.5, 7.5);
  // The pit, sandbagged, and the gun.
  for (const [x, z, w, d] of [
    [0, -9.2, 7, 1],
    [-5.2, -5.2, 1, 5],
    [5.2, -5.2, 1, 5],
    [-4, -8.3, 1.7, 1.7],
    [4, -8.3, 1.7, 1.7],
  ]) {
    k.off(w, 1.05, d, K2, x, 0, z);
    k.deco(w + 0.2, 0.2, d + 0.2, K3, x, 0.95, z);
  }
  for (const s of both) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3 - i; j++)
        k[i ? 'off' : 'off'](
          1,
          0.36,
          0.6,
          (i + j) & 1 ? '#c8b28a' : '#b8a178',
          s * (7.2 + (j - (2 - i) / 2) * 1.02),
          i * 0.34,
          -3,
        );
    }
  }
  k.box(4.2, 0.3, 4.2, K3, 0, 0, -5);
  k.off(2.2, 1, 2.2, IRON, 0, 0.3, -5);
  k.off(2.8, 1.5, 0.5, paint, 0, 1.2, -6.2);
  k.off(1.4, 1.1, 2.6, paint, 0, 1.3, -4.7);
  k.off(0.8, 0.8, 7, IRON, 0, 1.6, -9.2);
  k.deco(1, 1, 0.8, '#555d6d', 0, 1.5, -12.2);
  k.deco(1, 1, 1.6, '#555d6d', 0, 1.5, -7);
  for (const s of both) {
    k.off(0.2, 1.5, 1.8, paint, s * 1.4, 1.2, -5.3);
    k.deco(0.12, 0.8, 0.8, '#d8452b', s * 0.8, 1.4, -4, { rx: 0.4 });
  }
  for (const [x, z, y] of [
    [-3.8, -4, 0],
    [-3.4, -3.4, 0],
    [-3.6, -3.7, 0.3],
  ])
    k.deco(0.3, 0.3, 0.9, '#d9a441', x, y, z);
  // Bunks and shells inside, and a stair down that has been filled in.
  for (const z of [7.6]) {
    k.off(2.2, 0.5, 0.9, paint, -5, 0, z + 0.3);
    k.deco(2.1, 0.12, 0.8, '#d9cdb0', -5, 0.5, z + 0.3);
    k.off(2.2, 0.12, 0.9, paint, -5, 1.4, z + 0.3);
    k.deco(2.1, 0.12, 0.8, '#d9cdb0', -5, 1.52, z + 0.3);
  }
  k.off(1.6, 0.9, 0.8, C.wood, 3, 0, 8);
  k.off(1, 1, 1, '#6f7a55', 5.9, 0, 7.9);
  k.off(0.9, 0.9, 0.9, '#7d8a6a', 5.8, 0, 2);
  k.deco(1.2, 0.8, 0.05, '#e9e0c4', 3, 1.4, 8.57);
  k.deco(0.6, 0.4, 0.03, '#3f86c9', 3.1, 1.6, 8.53);
  weathered(k, 'n', -0.98, -7, 7, 0.2, 2.6, 5, [K2, K3], 0.35, (u, y) => Math.abs(u) < 1.4 || (y > 0.6 && y < 2));
  weathered(k, 's', 9.02, -7, 7, 0.2, 2.6, 6, [K2, K3], 0.35, u => Math.abs(Math.abs(u) - 4.5) < 1.5);
  weathered(k, 'e', 7.02, 1.4, 8.6, 0.2, 2.6, 7, [K2, K3], 0.35, u => Math.abs(u - 6) < 1.2);
  k.lamps.push({ x: -3.5, y: 2.3, z: 4, i: 4 }, { x: 3.5, y: 2.3, z: 4, i: 4 });
});

/**
 * Houses of mud brick built on one another's roofs, their back to a cliff in the north. Ladders go from roof to roof.
 * 24 m by 13.
 */
piece('Landmarks', 'ground', 'Cliff houses', { walls: colour('#d9a066') }, (k, { walls }) => {
  const A = walls;
  const B = '#c98d55';
  const E = '#e6b780';
  const dark = '#4a3022';
  const beams = (x0: number, x1: number, y: number, z: number) => {
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.1) k.deco(0.22, 0.22, 0.7, '#6b4a30', x, y, z + 0.25);
  };
  const room = (
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    c: string,
    s: Opening[],
    e: Opening[],
    west: Opening[],
    n: Opening[] = [],
    gaps: [Side, number, number][] = [],
    hole?: Rect,
    par = 0.45,
  ) => {
    k.wall('x', x, z - d / 2 + 0.2, w, 2.7, n, c, y, 0.4, B);
    k.wall('x', x, z + d / 2 - 0.2, w, 2.7, s, c, y, 0.4, B);
    k.wall('z', x - w / 2 + 0.2, z, d - 0.8, 2.7, west, c, y, 0.4, B);
    k.wall('z', x + w / 2 - 0.2, z, d - 0.8, 2.7, e, c, y, 0.4, B);
    k.slab([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y + 3, E, hole ? [hole] : [], 0.3);
    k.railing([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y + 3, gaps, par, c, 0.35);
    beams(x - w / 2, x + w / 2, y + 2.45, z + d / 2);
    k.deco(w - 0.8, 0.03, d - 0.8, '#b98a5c', x, y, z);
  };
  const T = (at = 0): Opening => [at, 1.3, 0, 2.1];
  const W = (at = 0): Opening => [at, 0.8, 1, 1.8];
  // The front row, the back row behind and over it, and a tower.
  room(
    -8.5,
    3,
    7,
    6,
    0,
    A,
    [T(-1.5), W(1.6)],
    [T(1)],
    [W()],
    [T(1.5)],
    [
      ['n', 0, 6.4],
      ['s', 2, 1.4],
      ['e', -1, 2.5],
    ],
  );
  room(
    -1.5,
    3.6,
    7,
    4.8,
    0,
    E,
    [W(-2), T(1)],
    [],
    [T(0.4)],
    [T(0)],
    [
      ['n', 0, 6.4],
      ['w', 0, 3],
    ],
    [-3, 3, -1.6, 4.4],
  );
  room(
    6.5,
    3,
    7,
    6,
    0,
    B,
    [T(0), W(2.3)],
    [T(0)],
    [],
    [T(-1)],
    [
      ['n', 0, 6.4],
      ['s', -2.4, 1.4],
    ],
  );
  room(
    -6,
    -3,
    12,
    6,
    0,
    B,
    [T(-1), T(4.5)],
    [T(0)],
    [],
    [],
    [
      ['s', 0, 11.2],
      ['e', 0, 3],
      ['w', 0, 3],
    ],
    undefined,
    0.2,
  );
  room(
    6,
    -3,
    12,
    6,
    0,
    A,
    [T(-0.5)],
    [T(-0.5)],
    [T(0)],
    [],
    [
      ['s', 0, 11.2],
      ['w', 0, 3],
    ],
    undefined,
    0.2,
  );
  // Doors that pair up need clear of one another's walls, so the back row upstairs is narrower.
  room(
    -5.5,
    -3.8,
    8,
    4.4,
    3,
    E,
    [T(-2), W(1)],
    [T(0)],
    [T(0)],
    [],
    [
      ['s', 1.5, 1.4],
      ['e', 0, 2.4],
    ],
  );
  room(
    5,
    -3.8,
    9,
    4.4,
    3,
    B,
    [T(0), W(-2.6), W(2.6)],
    [T(0)],
    [T(0)],
    [],
    [
      ['s', -3, 1.4],
      ['w', 0, 2.4],
      ['n', 2, 3.4],
    ],
  );
  k.box(1.2, 0.25, 1.6, '#6b4a30', 0, 5.75, -3.8);
  room(7, -4.4, 4, 3.2, 6, A, [T(-0.5)], [W()], [W()], [], [['s', 1.4, 1.3]]);
  k.ladder(8.4, -2.8, 6, 9, 's', '#8a6238');
  k.ladder(-6.5, 6, 0, 3, 's', '#8a6238');
  k.ladder(4.1, 6, 0, 3, 's', '#8a6238');
  k.ladder(-4, -1.6, 3, 6, 's', '#8a6238');
  k.ladder(2, -1.6, 3, 6, 's', '#8a6238');
  k.ladder(-2.3, 3, 0, 3, 'n', '#8a6238');
  for (const [x, z, y, n] of [
    [-10.6, 7, 0, 1],
    [0.8, 7, 0, 0.8],
    [-4, 7.4, 0, 0.7],
    [9, 7, 0, 1],
    [-10, 1.6, 3, 0.8],
    [8.8, 4.4, 3, 0.9],
    [2.4, -5, 6, 0.7],
  ]) {
    k.off(0.8 * n, 0.9 * n, 0.8 * n, '#b8653b', x, y, z);
    k.deco(0.5 * n, 0.25 * n, 0.5 * n, '#c97a4b', x, y + 0.9 * n, z);
    k.deco(0.84 * n, 0.14, 0.84 * n, '#f0cfa6', x, y + 0.45 * n, z);
  }
  for (const [x, z, y, c] of [
    [-9, 4, 3, '#c8432e'],
    [6, 2, 3, '#2f8f86'],
    [-6, -4, 6, '#e8a93c'],
  ] as const) {
    k.deco(2, 0.04, 1.2, c, x, y, z);
    k.deco(1.6, 0.05, 0.2, '#f7ecd0', x, y, z);
  }
  k.off(1.4, 0.4, 1.4, '#8a6a52', 3, 0, 8.4);
  k.deco(0.7, 0.35, 0.7, '#ff9a3c', 3, 0.36, 8.4, { glow: true, emit: 'embers' });
  for (const x of [-1.6, 2]) k.deco(0.07, 1.6, 0.07, '#8a6238', x - 6, 3, 2.5);
  k.deco(3.6, 0.05, 0.05, '#d9c08a', -5.8, 4.5, 2.5);
  for (let i = 0; i < 4; i++)
    k.deco(0.5, 0.7, 0.04, ['#c8432e', '#f7ecd0', '#2f8f86', '#e8a93c'][i], -7 + i * 0.8, 3.8, 2.5, { breeze: 0.4 });
  for (const [x, z] of [
    [-8.5, 3],
    [-1.5, 3.4],
    [6.5, 3],
    [-6, -3],
    [6, -3],
  ])
    k.lamps.push({ x, y: 1.9, z, i: 3 });
  void dark;
});
void yes;
