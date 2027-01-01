// Along Splashdown's park road and behind it: a concrete dinosaur, a motor court, a gas station, billboards and wires,
// and what has been left where it stopped, from a school bus to an aeroplane.
import { C, FLOOR, type Kit, type Opening, door, hash, win } from '../../../engine/kit.ts';
import { both, link, word } from '../../../engine/pieces/parts.ts';
import { choice, colour, num, points, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';
import { bands } from './supports.ts';

const TAU = Math.PI * 2;
const IRON = '#3f4654';
const TIN = '#c3ccd6';
const CREAM = '#f7ecd0';
const RUBBER = '#2b2f3a';
const GLASS = '#8fd0e8';
const VINE = ['#4f8f3f', '#5fa24a', '#3f7d3a'];
const wheel = (k: Kit, x: number, y: number, z: number, r: number, t: number, hub = TIN, flat = false) => {
  for (let i = 0; i < 3; i++)
    k.deco(r * 2, r * 1.15, t - i * 0.01, RUBBER, x, y - r * 0.575, z, { rz: (i * TAU) / 6 + 0.2 });
  k.deco(r * 0.9, r * 0.9, t + 0.06, hub, x, y - r * 0.45, z, { rz: flat ? 0.3 : 0.78 });
};
/** Creeper grown over something, from `x0` to `x1` along a side `z`, hanging from `y`. */
const creeper = (k: Kit, x0: number, x1: number, y: number, z: number, drop: number, seed: number) => {
  for (let x = x0, i = 0; x < x1; x += 0.5, i++) {
    const l = drop * (0.35 + 0.65 * hash(i, seed, 161));
    k.deco(0.46, l, 0.12, VINE[i % 3], x, y - l, z, { breeze: 0.1 });
  }
};

/**
 * A concrete dinosaur the size of a house. Up its tail is a door to the gift shop in its belly, a ladder from there
 * comes out on its back, and its neck is a stair to a lookout on its head. It faces west.
 */
piece('Landmarks', 'ground', 'Dinosaur', { c: colour('#5fae5a') }, (k, { c }) => {
  const c2 = '#4d9a4e';
  const belly = '#d9e29a';
  const spot = '#3f8a45';
  const F = 3;
  // Legs, tail and the room inside.
  for (const x of [-3, 3]) {
    for (const side of both) {
      k.off(1.7, F - 0.3, 1.6, c2, x, 0, side * 1.7);
      k.deco(2.1, 0.5, 2, c, x - 0.1, 0, side * 1.7);
      for (const t of [-0.6, 0, 0.6]) k.deco(0.2, 0.3, 0.42, CREAM, x - 1.16, 0, side * 1.7 + t);
    }
  }
  k.slab([-5, -2.8, 5, 2.8], F, C.wood, [], 0.3);
  k.deco(9.4, 0.4, 5, belly, 0, F - 0.62, 0);
  const port = (x: number): Opening => [x, 0.9, 1, 1.9];
  k.wall('x', 0, -2.6, 10, 2.7, [port(-3), port(0), port(3)], c, F, 0.4, belly);
  k.wall('x', 0, 2.6, 10, 2.7, [port(-3), port(0), port(3)], c, F, 0.4, belly);
  k.wall('z', -4.8, 0, 4.8, 2.7, [], c, F);
  k.wall('z', 4.8, 0, 4.8, 2.7, [[0, 1.5, 0, 2.2]], c, F, 0.4, belly);
  k.slab([-5, -2.8, 5, 2.8], F + 3, c, [[2.4, -2.3, 3.7, -1]], 0.3);
  k.ladder(2.4, -1.65, F, F + 3, 'e', IRON);
  k.off(1.2, 0.9, 3.4, C.wood, -3.4, F, 0);
  for (let i = 0; i < 5; i++)
    k.deco(0.3, 0.42, 0.3, [c, '#f0503c', '#ffcf3f', '#3f86c9', '#ff8fb8'][i], -3.4, F + 0.9, -1.3 + i * 0.62);
  k.off(1.6, 1.7, 0.5, '#8a5f3f', 0.4, F, 2.1);
  for (const side of both) {
    k.deco(9.2, 0.7, 0.24, c2, 0, F + 1.95, side * 2.9);
    for (const [x, y, w] of [
      [-3.9, 0.4, 0.8],
      [-1.6, 2.2, 1.1],
      [1.5, 0.3, 0.7],
      [2, 2.3, 1],
      [4, 1.2, 0.8],
    ])
      k.deco(w, w * 0.8, 0.12, spot, x, F + y, side * 2.83);
    k.rail('x', 1.3, F + 3, side * 2.65, 7.2, [], 0.6, c2, 0.3);
  }
  for (let i = 0; i < 4; i++) k.deco(1, 0.8 - i * 0.09, 0.3, '#ffcf3f', -1 + i * 1.7, F + 3, s0(i), { rz: 0.785 });
  // The tail, a step at a time, down to the ground behind it.
  for (let i = 0; i < 6; i++) k.box(1.1, F - i * 0.5, 2.9 - i * 0.2, i % 2 ? c2 : c, 5.55 + i * 1.02, 0, 0);
  k.off(1.4, 0.35, 0.8, c, 11.9, 0, 0.8, { ry: 0.4 });
  k.off(1.2, 0.25, 0.5, c2, 12.9, 0, 1.3, { ry: 0.5 });
  // The neck, up from its shoulders, and the head.
  for (let i = 0; i < 8; i++)
    k.box(
      1.05,
      2.4 + i * 0.12,
      2.3 - i * 0.07,
      i % 2 ? c2 : c,
      -3.9 - i * 0.86,
      F + 3 + (i + 1) * 0.5 - 2.4 - i * 0.12,
      0,
    );
  const hy = F + 3 + 4;
  const hx = -12;
  k.box(3.4, 1.7, 2.8, c, hx, hy - 1.7, 0);
  k.off(1.3, 1, 2.2, c2, hx - 2.2, hy - 1.7, 0);
  k.deco(3.2, 0.3, 2.5, belly, hx - 0.7, hy - 1.95, 0);
  k.deco(1.4, 0.1, 2.24, '#2d5a35', hx - 2.2, hy - 1.35, 0);
  k.railing([hx - 1.7, -1.4, hx + 1.7, 1.4], hy, [['e', 0, 2.2]], 0.7, c2, 0.2);
  for (const side of both) {
    k.deco(0.75, 0.75, 0.1, '#ffffff', hx - 0.7, hy - 0.95, side * 1.42);
    k.deco(0.4, 0.45, 0.12, C.ink, hx - 0.85, hy - 0.88, side * 1.44);
    k.deco(0.14, 0.14, 0.13, '#fff', hx - 0.95, hy - 0.6, side * 1.45);
    k.deco(0.12, 0.16, 0.26, '#2d5a35', hx - 2.87, hy - 0.95, side * 0.5);
    k.deco(0.9, 0.14, 0.12, c2, hx - 0.7, hy - 0.15, side * 1.43, { rz: -0.2 });
  }
  k.lamps.push({ x: 0, y: F + 2.3, z: 0, i: 4 });
  function s0(i: number) {
    return i % 2 ? 0.7 : -0.7;
  }
});

/**
 * A motor court of five rooms in a row, each with its own door to the south and some with one between them. Steps at
 * its west end go to the roof. 24 m by 8.
 */
piece('Buildings', 'ground', 'Motor court', { c: colour('#7fd0c8'), trim: colour('#f0705a') }, (k, { c, trim }) => {
  const n = 5;
  const w = 4.6;
  const W = n * w;
  const D = 6;
  k.wall(
    'x',
    0,
    D / 2 - 0.2,
    W,
    2.7,
    Array.from({ length: n }, (_, i): Opening[] => {
      const x = (i - 2) * w;
      return [door(x - 1, 1.4, 2.2), [x + 1, 1.3, 1, 2]];
    }).flat(),
    c,
    0,
    0.4,
    CREAM,
  );
  k.wall(
    'x',
    0,
    -D / 2 + 0.2,
    W,
    2.7,
    [0, 1, 2, 3, 4].map((i): Opening =>
      i === 1 || i === 4 ? door((i - 2) * w - 1.25, 1.4, 2.2) : [(i - 2) * w, 1, 1.2, 2],
    ),
    c,
    0,
    0.4,
    CREAM,
  );
  for (const side of both) k.wall('z', side * (W / 2 - 0.2), 0, D - 0.8, 2.7, [win(0, 1.2)], c, 0, 0.4, CREAM);
  for (let i = 1; i < n; i++)
    k.wall('z', (i - 2.5) * w, 0, D - 0.8, 2.7, i % 2 ? [door(1.1, 1.3, 2.1)] : [], '#efe0c4', 0, 0.25);
  k.slab([-W / 2 - 0.3, -D / 2 - 0.3, W / 2 + 0.3, D / 2 + 2], FLOOR, '#d9d2c4', [], 0.3);
  k.railing([-W / 2 - 0.3, -D / 2 - 0.3, W / 2 + 0.3, D / 2 + 2], FLOOR, [['w', 0.5, 2.2]], 0.55, trim, 0.25);
  k.deco(W + 0.8, 0.5, 0.16, trim, 0, 2.65, D / 2 + 2.04);
  k.deco(W, 0.05, 2, '#c9c1b2', 0, 0, D / 2 + 1);
  k.deco(W - 0.8, 0.04, D - 0.8, '#b0705c', 0, 0, 0);
  for (let i = 0; i <= n; i++) k.off(0.24, 2.7, 0.24, CREAM, (i - 2.5) * w * 0.985, 0, D / 2 + 1.8);
  k.stairs(-W / 2 - 1.35, 0, 0.5 + 0.85 + 6 * 0.6 - 0.9, 1.9, 6, 'n', '#b9b4a8');
  k.box(1.9, 0.3, 1.9, '#b9b4a8', -W / 2 - 1.35, 2.7, 0);
  for (let i = 0; i < n; i++) {
    const x = (i - 2) * w;
    k.off(1.7, 0.5, 2, ['#f0705a', '#ffcf3f', '#3f86c9', '#ff8fb8', '#8f6be0'][i], x + 1.1, 0, -1);
    k.deco(1.6, 0.2, 0.5, '#fff', x + 1.1, 0.5, -1.7);
    k.off(0.6, 0.6, 0.5, C.wood, x - 0.15, 0, -2.3);
    k.deco(0.12, 0.12, 0.12, C.ink, x - 0.15, 0.6, -2.3);
    k.deco(0.3, 0.3, 0.3, '#ffe9a8', x - 0.15, 0.72, -2.3, { glow: true });
    word(k, `${i + 1}`, x - 1.95, 1.7, D / 2 + 0.03, 0.09, trim);
    k.lamps.push({ x: x, y: 2.2, z: 0, i: 2.6 });
    k.off(0.9, 0.5, 0.8, ['#ffcf3f', '#ff8fb8'][i % 2], x + 1, 0, D / 2 + 0.7);
    k.deco(0.9, 0.6, 0.14, ['#ffcf3f', '#ff8fb8'][i % 2], x + 1, 0.5, D / 2 + 0.4);
  }
  // The sign, out by the road.
  const x = W / 2 + 3;
  const z = D / 2 + 3;
  for (const side of both) k.off(0.3, 7, 0.3, TIN, x + side * 1, 0, z);
  k.off(4.4, 1.7, 0.4, trim, x, 4, z);
  k.off(3.2, 0.9, 0.3, '#2b3a5f', x, 3, z);
  k.deco(1.8, 1.8, 0.34, '#ffcf3f', x + 1.4, 5.9, z, { rz: 0.785 });
  k.deco(1.8, 1.8, 0.36, '#ffcf3f', x + 1.4, 5.9, z);
  for (const side of both) {
    word(k, 'MOTEL', x, 4.85, z + side * 0.23, 0.2, '#fff7e0', side, { glow: true });
    word(k, 'ROOMS', x, 3.45, z + side * 0.18, 0.13, '#7fe8d8', side, { glow: true });
  }
});

/**
 * A gas station: a little store and a canopy over two pumps, its roof reached by a ladder. The pumps are to the south.
 * 11 m by 15.
 */
piece('Buildings', 'ground', 'Gas station', { c: colour('#f7f1e3'), trim: colour('#e2483d') }, (k, { c, trim }) => {
  const south = [door(-2.4, 2), win(1.8, 3)];
  const north = [door(3)];
  k.house(0, -3.5, 10, 7, {
    r: 'flat',
    c,
    deck: '#d9d2c4',
    parapet: 0.6,
    noHatch: true,
    inner: false,
    gaps: [
      ['s', 0, 6],
      ['e', -1.5, 1.4],
    ],
    s: south,
    n: north,
    e: [win(0.6)],
    w: [win(-1)],
  });
  for (const y of [2.35, 0.5]) {
    for (const side of both) {
      bands(k, 'x', 0, 0, -3.5 + side * 3.53, 10.1, side > 0 ? south : north)(y, 0.28, 0.06, trim);
      k.deco(0.06, 0.28, 7.1, trim, side * 5.03, y, -3.5);
    }
  }
  k.ladder(5, -5, 0, 3, 'e', IRON);
  k.box(8, 0.4, 8, c, 0, 2.6, 4);
  for (const side of both) {
    k.deco(8.1, 0.44, 0.08, trim, 0, 2.58, 4 + side * 4.02);
    k.deco(0.08, 0.44, 8.1, trim, side * 4.02, 2.58, 4);
    k.off(0.4, 2.6, 0.4, TIN, side * 3.4, 0, 6.8);
  }
  k.railing([-4, 0, 4, 8], 3, [['n', 0, 6]], 0.5, trim, 0.2);
  k.box(5, 0.25, 1.4, '#c9c1b2', 0, 0, 4.6);
  for (const side of both) {
    const x = side * 1.5;
    k.off(0.8, 1.6, 0.6, trim, x, 0.25, 4.6);
    k.deco(0.5, 0.4, 0.64, CREAM, x, 1.2, 4.6);
    k.deco(0.62, 0.62, 0.62, '#fff7e0', x, 1.85, 4.6, { glow: true });
    k.deco(0.18, 0.09, 0.1, C.ink, x + 0.42, 1.42, 4.6);
    k.deco(0.07, 0.9, 0.07, C.ink, x + 0.47, 0.6, 4.6);
  }
  k.off(4.4, 1, 0.7, C.wood, 1.8, 0, -4);
  for (let i = 0; i < 3; i++) k.off(0.6, 1.8, 2, TIN, -4.2, 0, -5.9 + i * 0.01).x1 -= 0;
  k.off(1, 1.9, 0.8, trim, 4, 0, -0.95);
  k.deco(0.7, 1, 0.05, GLASS, 4, 0.6, -0.53);
  for (let i = 0; i < 4; i++) {
    for (const y of [0.4, 0.95, 1.5])
      k.deco(
        0.5,
        0.3,
        0.34,
        ['#ffcf3f', '#3f86c9', '#f0503c', '#5fae5a'][(i + Math.round(y * 2)) % 4],
        -4.1,
        y,
        -6.6 + i * 0.44,
      );
  }
  for (let i = 0; i < 3; i++) {
    for (const y of [0, 0.34, 0.68])
      k.deco(0.95, 0.34, 0.95, RUBBER, -6 + 0.08 * hash(i, y * 10, 163), y, -5.4 + i * 1.05, { ry: 0.4 * i });
  }
  k.off(1, 1.05, 3, RUBBER, -6, 0, -4.4, { hide: true });
  const z = 9.4;
  k.off(0.35, 6.5, 0.35, TIN, -5, 0, z);
  k.off(2.6, 2.6, 0.35, trim, -5, 5, z);
  k.deco(2.2, 2.2, 0.4, CREAM, -5, 5.2, z);
  for (const side of both) word(k, 'GAS', -5, 6.35, z + side * 0.22, 0.17, trim, side);
  k.lamps.push({ x: 0, y: 2.3, z: 4, i: 5, night: true }, { x: 0, y: 2.4, z: -3.5, i: 5 });
});

/** A big picture by the road on posts, with a ladder up the back to the ledge under it. It faces south. */
piece(
  'Cover and props',
  'ground',
  'Road billboard',
  { of: choice('dinosaur', 'dinosaur', 'peaks', 'beach', 'canyon') },
  (k, { of }) => {
    for (const x of [-4, 0, 4]) {
      k.footing(0.35, 7, 0.35, C.dark, x, 0, 0);
      k.deco(0.22, 3.4, 0.22, C.dark, x, 0.2, -1, { rx: 0.62 });
      k.deco(0.22, 0.18, 1.45, C.dark, x, 2.62, 0.7);
    }
    k.box(9.4, 0.2, 1.3, C.wood, 0, 2.8, 0.9);
    k.rail('x', 0, 3, 1.5, 9.4, [], 0.25, C.dark);
    k.box(1.8, 0.2, 1.6, C.wood, 5.4, 2.8, -0.1);
    k.box(1, 0.2, 0.8, C.wood, 5.1, 2.8, 1);
    k.ladder(6.3, -0.1, Math.min(0, k.surface(6.6, -0.1)), 3, 'e');
    k.rail('x', 5.4, 3, -0.85, 1.8, [], 0.7, C.dark);
    const y = 3.2;
    const z = 0.24;
    k.off(9, 4, 0.2, CREAM, 0, y, 0.05);
    const p = (w: number, h: number, c: string, x: number, v: number, o = 0, rz = 0) =>
      k.deco(w, h, 0.09 + o, c, x, y + v, z - 0.02 + o / 2, rz ? { rz } : {});
    const sky = { dinosaur: '#ffd76a', peaks: '#8fd0f2', beach: '#ffb37a', canyon: '#ffcf8a' }[of];
    k.deco(8.6, 3.6, 0.1, sky, 0, y + 0.2, 0.18);
    if (of === 'dinosaur') {
      p(8.6, 0.7, '#8fcb57', 0, 0.2);
      p(2.6, 1, '#4d9a4e', -1.6, 0.9, 0.02);
      p(0.45, 1.6, '#4d9a4e', -3, 1.5, 0.03, 0.3);
      p(1, 0.5, '#4d9a4e', -3.4, 2.9, 0.04);
      for (const x of [-2.4, -0.9]) p(0.4, 0.8, '#4d9a4e', x, 0.4, 0.03);
      p(1.4, 0.3, '#4d9a4e', 0.2, 1, 0.03, -0.35);
      word(k, 'DINO', 2.2, y + 2.8, z + 0.02, 0.24, '#e2483d');
      word(k, 'STOP', 2.2, y + 1.4, z + 0.02, 0.24, '#e2483d');
    } else if (of === 'peaks') {
      for (const [x, h, w] of [
        [-2.8, 2.3, 3],
        [-0.6, 3, 3.4],
      ]) {
        for (let i = 0; i < 5; i++)
          p(w * (1 - i / 5), h / 5, i > 2 ? '#fff' : ['#8b93a3', '#7c8494'][i % 2], x, 0.2 + (i * h) / 5, 0.02);
      }
      p(8.6, 0.5, '#3f8a45', 0, 0.2, 0.04);
      word(k, 'SKI', 2.8, y + 2.8, z + 0.02, 0.24, '#e2483d');
      word(k, 'PEAKS', 2.6, y + 1.5, z + 0.02, 0.17, '#22314f');
    } else if (of === 'beach') {
      p(8.6, 1, '#3fb0d8', 0, 1);
      p(8.6, 0.85, '#f7dda0', 0, 0.2);
      p(1.5, 1.5, '#fff3b0', -2.8, 1.9, -0.02, 0.785);
      p(1.5, 1.5, '#fff3b0', -2.8, 1.9, -0.01);
      for (let i = -2; i < 3; i++)
        p(0.6, 0.5, i % 2 ? '#fff' : '#e2483d', -0.9 + i * 0.6, 1.9 - Math.abs(i) * 0.14, 0.03);
      p(0.1, 1.5, '#8a5f3f', -0.9, 0.5, 0.02);
      word(k, 'SEA', 2.6, y + 2.8, z + 0.02, 0.26, '#fff');
      word(k, 'SIDE', 2.6, y + 1.5, z + 0.02, 0.22, '#e2483d');
    } else {
      for (const [x, h, w] of [
        [-3.4, 2.6, 1.4],
        [-1.9, 1.8, 1.2],
        [-0.4, 2.9, 1.7],
      ]) {
        for (let i = 0; i < 4; i++)
          p(w * (1.06 - 0.05 * i), h / 4, ['#b85732', '#c8663c', '#d9854f', '#e6ab78'][i], x, 0.2 + (i * h) / 4, 0.02);
      }
      p(8.6, 0.5, '#e2a86a', 0, 0.2, 0.04);
      word(k, 'RED', 2.6, y + 2.8, z + 0.02, 0.26, '#a8331f');
      word(k, 'CANYON', 2.4, y + 1.5, z + 0.02, 0.15, '#a8331f');
    }
    k.deco(9.3, 0.16, 0.3, C.dark, 0, y + 4, 0.05);
    for (const x of [-3, 0, 3]) {
      k.deco(0.12, 0.24, 0.12, IRON, x, y + 4.1, 0.14);
      k.deco(0.08, 0.08, 1.2, IRON, x, y + 4.3, 0.7);
      k.deco(0.5, 0.16, 0.3, IRON, x, y + 4.2, 1.3);
      k.lamps.push({ x, y: y + 3.9, z: 1.4, i: 2.4, night: true });
    }
  },
);

/** Poles with wires slung between them, through each point in turn. */
piece(
  'Cover and props',
  'ground',
  'Pole line',
  { keys: points([0, 0], [20, 0]), h: num(7, 5, 10, 0.5) },
  (k, { keys, h }) => {
    const tops = keys.map(([x, z], i) => {
      const [ax, az] = keys[Math.max(0, i - 1)];
      const [bx, bz] = keys[Math.min(keys.length - 1, i + 1)];
      return { x, y: k.surface(x, z, 'point') + h, z, a: Math.atan2(bz - az, bx - ax) };
    });
    tops.forEach(({ x, y, z, a }, i) => {
      k.off(0.34, h + 1, 0.34, '#6b4a30', x, y - h - 0.5, z);
      for (const [v, l] of [
        [-0.35, 2.4],
        [-1.1, 1.8],
      ]) {
        k.deco(0.16, 0.18, l, '#6b4a30', x, y + v, z, { ry: -a });
        for (const side of both)
          k.deco(
            0.14,
            0.22,
            0.14,
            '#7fd0c8',
            x - Math.sin(a) * side * l * 0.42,
            y + v + 0.18,
            z + Math.cos(a) * side * l * 0.42,
          );
      }
      if (i % 3 === 1) {
        k.deco(0.6, 0.9, 0.6, TIN, x + 0.45, y - 2.3, z);
      }
      if (!i) return;
      // Each wire sags a little, in four lengths.
      const prev = tops[i - 1];
      const sag = Math.hypot(x - prev.x, z - prev.z) * 0.03;
      for (const side of both) {
        // Both spans end at the same insulator, even where the road turns.
        const off = side * 2.4 * 0.42;
        const at = (t: number) =>
          [
            (prev.x - Math.sin(prev.a) * off) * (1 - t) + (x - Math.sin(a) * off) * t,
            prev.y + (y - prev.y) * t - 0.06 - sag * 4 * t * (1 - t),
            (prev.z + Math.cos(prev.a) * off) * (1 - t) + (z + Math.cos(a) * off) * t,
          ] as const;
        for (let j = 0; j < 4; j++) link(k, at(j / 4), at((j + 1) / 4), 0.045, 0.045, C.ink);
      }
    });
  },
);

/** Steel rail along a road at the edge of a drop, following the ground from point to point. */
piece('Walls and forts', 'ground', 'Guard rail', { keys: points([-6, 0], [6, 0]) }, (k, { keys }) => {
  for (let i = 1; i < keys.length; i++) {
    const [ax, az] = keys[i - 1];
    const [bx, bz] = keys[i];
    const L = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(L / 2));
    const q = Math.atan2(bz - az, bx - ax);
    for (let j = 0; j < n; j++) {
      const at = (t: number) => {
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        return [x, k.surface(x, z), z];
      };
      const [A, B] = [at(j / n), at((j + 1) / n)];
      const l = Math.hypot(L / n, B[1] - A[1]) + 0.05;
      k.deco(l, 0.34, 0.09, TIN, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.48, (A[2] + B[2]) / 2, {
        ry: -q,
        rz: Math.atan2(B[1] - A[1], L / n),
      });
      k.deco(l, 0.07, 0.12, '#98a4b3', (A[0] + B[0]) / 2, (A[1] + B[1]) / 2 + 0.61, (A[2] + B[2]) / 2, {
        ry: -q,
        rz: Math.atan2(B[1] - A[1], L / n),
      });
      k.off(0.2, 1.15, 0.2, '#6b4a30', A[0], A[1] - 0.35, A[2]);
      if (j % 2) k.deco(0.1, 0.12, 0.22, '#ffcf3f', A[0], A[1] + 0.6, A[2]);
    }
    if (i === keys.length - 1) k.off(0.2, 1.15, 0.2, '#6b4a30', bx, k.surface(bx, bz) - 0.35, bz);
  }
});

/** A road sign on a post: a bend, a deer, falling rocks or a way to somewhere. It faces south. */
piece(
  'Cover and props',
  'ground',
  'Road sign',
  { of: choice('deer', 'deer', 'bend', 'rocks', 'bear', '1', '2', '3', '4', '5', '6') },
  (k, { of }) => {
    k.off(0.14, 2.6, 0.14, TIN, 0, 0, 0);
    const n = '123456'.includes(of);
    if (n) {
      k.deco(0.62, 0.9, 0.08, '#2f7a4c', 0, 1.7, 0.1);
      word(k, of, 0, 2.05, 0.15, 0.11, '#fff');
      word(k, 'MI', 0, 2.42, 0.15, 0.05, '#fff');
      return;
    }
    k.deco(1.1, 1.1, 0.06, '#ffcf3f', 0, 1.75, 0.1, { rz: 0.785 });
    k.deco(0.95, 0.95, 0.03, C.ink, 0, 1.825, 0.125, { rz: 0.785 });
    k.deco(0.88, 0.88, 0.03, '#ffcf3f', 0, 1.86, 0.14, { rz: 0.785 });
    const p = (w: number, h: number, x: number, y: number, rz = 0) => k.deco(w, h, 0.03, C.ink, x, y, 0.165, { rz });
    if (of === 'deer') {
      p(0.42, 0.2, 0, 2.2);
      p(0.12, 0.3, -0.2, 2.3, 0.4);
      p(0.2, 0.1, -0.32, 2.56);
      for (const x of [-0.16, 0.16]) p(0.05, 0.26, x, 1.96);
      p(0.04, 0.2, -0.24, 2.62, -0.4);
    } else if (of === 'bend') {
      p(0.13, 0.36, -0.13, 1.95);
      p(0.36, 0.13, 0.02, 2.26);
      p(0.13, 0.3, 0.16, 2.28);
      p(0.3, 0.12, 0.16, 2.52, 0.78);
    } else if (of === 'rocks') {
      for (const [x, y, w] of [
        [-0.2, 1.98, 0.3],
        [0.1, 2.05, 0.24],
        [0.2, 2.35, 0.17],
        [-0.1, 2.5, 0.12],
      ])
        p(w, w * 0.8, x, y, x);
    } else {
      p(0.5, 0.34, 0.02, 2.12);
      p(0.24, 0.24, -0.3, 2.24);
      for (const x of [-0.14, 0.18]) p(0.12, 0.2, x, 1.96);
      p(0.08, 0.08, -0.36, 2.46);
    }
  },
);

/**
 * An old school bus gone to seed, open at the front door and the back. It can be got onto by its nose. It lies along x,
 * front to the west.
 */
piece('Cover and props', 'ground', 'School bus', { c: colour('#f0b429') }, (k, { c }) => {
  const L = 9;
  const F = 0.55;
  const dark = '#c98f1a';
  k.box(L, 0.2, 2.5, '#5a5f6b', 0.6, F - 0.2, 0);
  const win2 = (x: number): Opening => [x, 0.95, 0.95, 1.65];
  const south = [door(-3.7, 1.2, 2.02), win2(-2), win2(-0.7), win2(0.6), win2(1.9), win2(3.2)];
  k.wall('x', 0.6, 1.25, L, 2.1, south, c, F, 0.14, dark);
  k.wall(
    'x',
    0.6,
    -1.25,
    L,
    2.1,
    [win2(-3.4), win2(-2), win2(-0.7), win2(0.6), win2(1.9), win2(3.2)],
    c,
    F,
    0.14,
    dark,
  );
  k.wall('z', L / 2 + 0.55, 0, 2.4, 2.1, [[0, 1.2, 0, 1.95]], c, F, 0.12, dark);
  k.wall('z', -L / 2 + 0.65, 0, 2.4, 2.1, [[0, 2, 0.95, 1.8]], c, F, 0.12, dark);
  k.box(L + 0.1, 0.22, 2.6, c, 0.6, F + 2.1, 0);
  k.deco(L - 0.6, 0.12, 2, dark, 0.6, F + 2.3, 0);
  for (const side of both) {
    const stripe = bands(k, 'x', 0.6, F, side * 1.34, L, side > 0 ? south : []);
    stripe(0.62, 0.1, 0.04, C.ink);
    stripe(0.3, 0.06, 0.04, C.ink);
    word(k, 'SCHOOL', 1.4, F + 1.88, side * 1.33, 0.06, C.ink, side);
  }
  k.box(1.7, 1.05, 2.1, c, -4.8, 0.35, 0);
  k.deco(0.1, 0.7, 1.5, IRON, -5.67, 0.5, 0);
  for (const side of both) {
    k.deco(0.12, 0.3, 0.3, '#fff3c0', -5.68, 0.9, side * 0.8);
    wheel(k, -4.6, 0.45, side * 1.12, 0.48, 0.3);
    wheel(k, 3.4, 0.45, side * 1.12, 0.48, 0.3, TIN, true);
  }
  k.box(0.7, 0.55, 2, IRON, -6, 0, 0);
  k.box(0.9, 0.3, 1.1, IRON, -3.1, 0, 1.8);
  k.box(0.8, 0.3, 1.2, '#8a5f3f', 5.6, 0, 0);
  for (const x of [-1.4, 0, 1.4, 2.8]) k.off(0.5, 0.9, 0.72, '#5a7f6a', x, F, x % 2.8 ? 0.81 : -0.81);
  k.off(0.5, 0.9, 0.7, '#3f4654', -2.6, F, -0.8);
  k.ladder(4.1, -1.32, 0, F + 2.32, 'n', IRON);
  creeper(k, -1, 3, F + 2.3, 1.36, 1.6, 1);
  creeper(k, 1.5, 4.6, F + 2.3, -1.36, 2.2, 2);
  k.deco(2, 0.14, 1.6, VINE[1], 2.4, F + 2.34, 0.3);
});

/** A tractor. */
piece('Cover and props', 'ground', 'Tractor', { c: colour('#4d9a4e') }, (k, { c }) => {
  k.deco(2.7, 0.23, 0.6, IRON, -0.35, 0.56, 0);
  k.deco(0.22, 0.3, 1.4, IRON, -1.5, 0.34, 0);
  k.deco(0.32, 0.28, 1.9, IRON, 0.9, 0.61, 0);
  k.off(2, 0.9, 0.9, c, -0.9, 0.55, 0);
  k.deco(0.1, 0.7, 0.8, IRON, -1.93, 0.6, 0);
  k.off(1.3, 0.35, 1.5, c, 0.8, 0.8, 0);
  k.off(0.5, 0.7, 0.7, RUBBER, 1, 1.15, 0);
  k.deco(0.12, 1, 0.12, IRON, -1.2, 1.4, 0.2);
  k.deco(0.05, 0.8, 0.05, IRON, 0.18, 1.05, 0, { rz: 0.5 });
  k.deco(0.05, 0.45, 0.45, C.ink, 0.0, 1.55, 0, { rz: 0.5 });
  for (const side of both) {
    wheel(k, 0.9, 0.75, side * 0.95, 0.78, 0.42, '#ffcf3f');
    wheel(k, -1.5, 0.4, side * 0.7, 0.42, 0.26, '#ffcf3f');
    k.off(1.4, 1.4, 0.42, '#000', 0.9, 0, side * 0.95, { hide: true });
  }
  for (const i of both) {
    for (const j of both) k.deco(0.07, 1.4, 0.07, IRON, 0.8 + i * 0.6, 1.1, j * 0.6);
  }
  k.off(1.6, 0.1, 1.5, c, 0.8, 2.5, 0);
});

const SHADE = '#b7c1cc';
const CABIN = 0.4;
const TALL = 2.35;

/** Half of the fuselage, with its windows wherever there is no door. */
function hull(
  k: Kit,
  paint: string,
  trim: string,
  x: number,
  z: number,
  long: number,
  south: Opening[],
  north: Opening[],
) {
  const ports = (doors: Opening[]): Opening[] => [
    ...doors,
    ...Array.from({ length: Math.floor(long / 1.4) }, (_, i): Opening => [
      -long / 2 + 0.9 + i * 1.4,
      0.5,
      1.05,
      1.6,
    ]).filter(p => doors.every(q => Math.abs(q[0] - p[0]) > q[1] / 2 + 0.45)),
  ];
  k.box(long, CABIN, 2.8, '#6d7280', x, 0, z);
  k.wall('x', x, z + 1.45, long, TALL, ports(south), paint, CABIN, 0.18, SHADE);
  k.wall('x', x, z - 1.45, long, TALL, ports(north), paint, CABIN, 0.18, SHADE);
  k.box(long, 0.25, 3, paint, x, CABIN + TALL, z);
  k.deco(long - 0.1, 0.35, 2, SHADE, x, CABIN + TALL + 0.2, z);
  for (const side of both) {
    const openings = side > 0 ? south : north;
    bands(k, 'x', x, CABIN, z + side * 1.56, long, openings)(0.55, 0.32, 0.05, trim);
    bands(k, 'x', x, CABIN, z + side * 1.35, long, openings)(-0.35, 0.5, 0.3, SHADE);
    for (const end of both) k.deco(0.08, TALL, 0.05, '#98a4b3', x + end * (long / 2 - 0.05), CABIN, z + side * 1.55);
  }
}

const wing = (k: Kit, paint: string, z: number, w: number, y: number) => k.box(3.2, 0.55, w, paint, -5.6, y - 0.55, z);

/** The nose and its glass. */
function planeNose(k: Kit, paint: string, trim: string) {
  k.wall('z', -10.95, 0, 2.7, TALL, [[0, 1, 0, 2.05]], SHADE, CABIN, 0.14, SHADE);
  k.box(2.2, CABIN, 2.6, '#6d7280', -12.1, 0, 0);
  for (const side of both) {
    k.off(2.1, 1.1, 0.2, paint, -12.1, CABIN, side * 1.25);
    k.deco(2, 0.8, 0.08, GLASS, -12.1, CABIN + 1.1, side * 1.25);
    k.off(0.5, 0.9, 0.7, '#3a4152', -11.9, CABIN, side * 0.62);
  }
  k.off(0.9, 1.3, 2.3, paint, -13.6, CABIN - 0.1, 0);
  k.off(0.7, 0.9, 1.6, trim, -14.3, CABIN, 0);
  k.deco(0.1, 0.85, 2.3, GLASS, -13.15, CABIN + 1.15, 0, { rz: -0.35 });
  k.off(2.2, 0.22, 2.7, paint, -12, CABIN + TALL - 0.05, 0);
  k.off(0.6, 0.6, 2, '#3a4152', -12.9, CABIN, 0);
  k.deco(0.05, 0.3, 1.6, '#5ff0c0', -12.58, CABIN + 0.4, 0, { glow: true });
}

/** The tail. */
function planeTail(k: Kit, paint: string, trim: string) {
  k.off(3.4, 2.4, 2.3, paint, 12.1, CABIN, 2);
  k.off(2.2, 1.3, 1.6, SHADE, 14.7, 1.3, 2);
  for (let i = 0; i < 5; i++)
    k.off(2.6 - i * 0.25, 0.8, 0.28, i === 3 ? '#fff' : trim, 14.1 + i * 0.34, 2.5 + i * 0.8, 2);
  k.off(1.6, 0.2, 7, paint, 14.8, 2.2, 2);
  for (const side of both) k.deco(1.62, 0.22, 0.6, trim, 14.8, 2.21, 2 + side * 3.2);
}

/** One wing still on and dug in, a way up to the roof. The other lies where it was torn off. */
function wings(k: Kit, paint: string, trim: string) {
  wing(k, paint, -2.5, 2.1, 2.4);
  wing(k, paint, -4.2, 1.6, 1.95);
  wing(k, paint, -5.8, 1.7, 1.5);
  wing(k, paint, -7.4, 1.6, 1);
  wing(k, paint, -9, 1.7, 0.55);
  for (const [z, y] of [
    [-2.5, 1.95],
    [-5.8, 1.05],
  ])
    k.deco(0.5, 0.34, 1.6, trim, -7, y, z);
  k.off(2.6, 1.5, 1.3, SHADE, -6.4, 0, -5);
  k.deco(0.3, 1.5, 1.5, trim, -7.8, 0.1, -5);
  for (let i = 0; i < 2; i++) k.deco(0.12, 2.6, 0.3, IRON, -8, -0.4, -5, { rx: 0.5 + i * 1.57 });
  k.off(3, 0.4, 7.5, paint, -1.6, 0, 8.4, { ry: 0 });
  k.off(2.8, 1.2, 0.4, SHADE, -1.6, 0.4, 5);
  k.off(2.4, 1.4, 1.4, SHADE, -2.2, 0, 11);
  k.deco(0.3, 1.6, 1.6, trim, -3.5, -0.1, 11);
  k.deco(0.6, 0.44, 7.52, trim, -0.4, 0, 8.4);
}

/** Seats, cases and a trail of its insides between the two halves. */
function planeInsides(k: Kit, trim: string) {
  for (const [x, z] of [
    [-9.6, 0.8],
    [-8.4, -0.8],
    [-7, 0.8],
    [-3.4, -0.8],
    [4, 2.8],
    [6.8, 1.2],
    [8.6, 2.8],
    [9.6, 1.2],
  ]) {
    k.off(0.6, 0.5, 0.75, '#3f6fa8', x, CABIN, z);
    k.off(0.18, 1.05, 0.75, '#355f92', x + 0.3, CABIN, z);
  }
  for (const [x, z, w, colour] of [
    [0, -0.4, 1, '#c9785a'],
    [1, 0.9, 0.7, '#3f86c9'],
    [-0.6, 2.8, 0.8, '#ffcf3f'],
    [1.8, -1.6, 1.1, '#8a5f3f'],
    [2.6, 5.2, 0.8, '#8f6be0'],
  ] as const) {
    k.off(w, 0.55, 0.45, colour, x, 0, z);
    k.deco(0.3, 0.1, 0.12, IRON, x, 0.55, z);
  }
  k.crate(3, -2.6, 1.3);
  k.crate(9.6, -1.4, 1.2);
  for (let i = 0; i < 9; i++)
    k.deco(
      0.6 + 0.8 * hash(i, 1, 165),
      0.06,
      0.5,
      i % 3 ? SHADE : trim,
      -3 + 8 * hash(i, 2, 165),
      0.02,
      -4 + 9 * hash(i, 3, 165),
      { ry: i, rz: 0.15 },
    );
}

/**
 * A silver aeroplane that came down long ago and broke in two. Both halves can be run through, and one wing is a ramp
 * up to the roof. It lies along x, nose to the west. 28 m by 24.
 */
piece(
  'Landmarks',
  'ground',
  'Crashed plane',
  { c: colour('#d9dfe6'), trim: colour('#e2483d') },
  (k, { c: paint, trim }) => {
    hull(k, paint, trim, -6.5, 0, 9, [[1.6, 1.4, 0, 2.05]], []);
    hull(k, paint, trim, 6.5, 2, 8, [], [[-1.2, 1.4, 0, 2.05]]);
    planeNose(k, paint, trim);
    planeTail(k, paint, trim);
    wings(k, paint, trim);
    planeInsides(k, trim);
    k.box(6.2, 0.5, 0.75, '#7a5a3c', 0.3, CABIN + TALL + 0.22, 0.95);
    for (const [x, s] of [
      [-1, 1],
      [0.6, -1],
      [1.8, 1],
    ])
      k.deco(0.16, 1.3, 0.16, '#7a5a3c', x, CABIN + TALL + 0.3, 0.95 + s * 0.5, { rx: s * 0.8 });
    creeper(k, -9, -7, CABIN + TALL + 0.2, 1.62, 1.8, 3);
    creeper(k, 6.8, 10.2, CABIN + TALL + 0.2, 3.57, 2, 4);
    creeper(k, 2.8, 4.5, CABIN + TALL + 0.2, 0.42, 1.5, 5);
    k.deco(3, 0.14, 2.2, VINE[0], 8.4, CABIN + TALL + 0.5, 2.2);
    k.lamps.push({ x: -6, y: 2.2, z: 0, i: 2.5, night: true });
  },
);

/**
 * The mine's engine with an open boxcar and a load of crates behind it, stopped for good. It stands along x on a track,
 * nose to the west. 23 m long.
 */
piece('Landmarks', 'ground', 'Ore train', { c: colour('#2f5a4c') }, (k, { c }) => {
  const RED = '#b5382c';
  const y = 0.5;
  // Both sizes of wheel rest on the rail heads, 0.2 m above the sleepers' bed and 1.5 m apart.
  const bogie = (x: number, n: number, r = 0.42) => {
    for (let i = 0; i < n; i++) {
      for (const side of both) wheel(k, x + (i - (n - 1) / 2) * r * 2.3, 0.2 + 1.12 * r, side * 0.75, r, 0.16, RED);
    }
  };
  // The engine.
  k.off(5, 0.35, 2.1, IRON, -7.8, y + 0.3, 0);
  bogie(-7.4, 3, 0.5);
  bogie(-10.2, 1, 0.32);
  k.off(4.2, 1.5, 1.5, c, -8.6, y + 0.65, 0);
  k.deco(4, 0.3, 1, c, -8.6, y + 2.1, 0);
  for (const x of [-10, -8.6, -7.2]) k.deco(0.12, 1.58, 1.58, '#f2c14a', x, y + 0.61, 0);
  k.off(0.6, 1.3, 1.3, IRON, -10.9, y + 0.75, 0);
  k.deco(0.12, 0.6, 0.6, '#fff3c0', -11.24, y + 1.7, 0, { glow: true });
  k.off(0.5, 1, 0.5, IRON, -10.1, y + 2.1, 0);
  k.off(0.9, 0.35, 0.9, IRON, -10.1, y + 3.1, 0);
  k.off(0.5, 0.6, 0.5, '#f2c14a', -8.4, y + 2.2, 0);
  for (let i = 0; i < 4; i++) k.deco(0.24, 0.7 - i * 0.14, 2 - i * 0.45, RED, -11.3 - i * 0.22, 0.12, 0);
  for (const side of both) k.deco(3.2, 0.12, 0.12, TIN, -7.6, y + 0.2, side * 0.91);
  k.box(2.4, 0.2, 2.5, C.wood, -5.3, y + 0.5, 0);
  k.box(2.8, 0.25, 2.8, RED, -5.3, y + 3, 0);
  for (const i of both) {
    for (const j of both) k.off(0.16, 2.3, 0.16, c, -5.3 + i * 1.1, y + 0.7, j * 1.15);
  }
  k.off(0.16, 1, 2.2, c, -6.4, y + 0.7, 0);
  for (const side of both) k.box(0.7, 0.55, 0.45, IRON, -5.3, 0, side * 1.5);
  k.off(0.5, 0.9, 1.4, IRON, -6.1, y + 0.7, 0);
  k.deco(0.05, 0.3, 0.5, '#ff9a3c', -5.83, y + 0.9, 0, { glow: true });
  // The boxcar, its doors open on both sides.
  k.box(7.6, 0.25, 2.5, C.wood, 0.4, y + 0.45, 0);
  bogie(-1.9, 2);
  bogie(2.7, 2);
  for (const side of both) {
    k.wall('x', 0.4, side * 1.17, 7.6, 2.2, [[0, 2, 0, 2.05]], RED, y + 0.7, 0.16, CREAM);
    k.box(1.2, 0.6, 0.5, IRON, 0.4, 0, side * 1.55);
    k.deco(1.9, 2, 0.08, '#9c2e24', 2.4, y + 0.75, side * 1.32);
    k.deco(1.9, 0.14, 0.05, CREAM, 2.4, y + 1.7, side * 1.38);
    word(k, 'ORE', -1.9, y + 2, side * 1.27, 0.14, CREAM, side);
  }
  for (const side of both) k.off(0.16, 2.2, 2.2, RED, 0.4 + side * 3.72, y + 0.7, 0);
  k.off(8, 0.22, 2.8, '#4a4f5c', 0.4, y + 2.9, 0);
  k.off(1.2, 1.1, 1.2, C.wood, 3, y + 0.7, -0.4);
  // The flatcar.
  k.box(6.4, 0.25, 2.5, C.wood, 8.4, y + 0.45, 0);
  bogie(6.6, 2);
  bogie(10.4, 2);
  k.box(1.3, 1.85, 1.5, C.wood, 5.9, y + 0.7, 0.3);
  k.deco(1.4, 0.16, 1.6, C.dark, 5.9, y + 1.5, 0.3);
  k.box(1.1, 0.95, 1.2, C.dark, 7.15, y + 0.7, 0.3);
  k.off(1.4, 1.9, 1.9, '#6f7a55', 10.5, y + 0.7, 0);
  for (const side of both) k.box(1, 0.6, 0.45, IRON, 8.4, 0, side * 1.5);
  for (const x of [-3.9, 4.7]) k.deco(1, 0.16, 0.16, IRON, x, y + 0.5, 0);
  k.deco(0.12, 1.5, 0.12, IRON, 10.5, y + 2.6, 0);
});

void yes;
