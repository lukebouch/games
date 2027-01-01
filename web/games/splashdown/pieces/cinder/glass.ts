// The Glassworks, where sand off the black beaches is blown into everything bright on Cinder Peak.
import { door, hash, win } from '../../../../engine/kit.ts';
import { chestAt, word } from '../../../../engine/pieces/parts.ts';
import { choice, colour, num, yes } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import {
  BASALT,
  both,
  BRASS,
  CREAM,
  disc,
  EDGE,
  EMBER,
  FLAME,
  INK,
  link,
  MAGMA,
  pick,
  TAU,
  TIMBER,
  TIMBER2,
} from './stone.ts';

const BRICKS = ['#b5583c', '#a44c34', '#c56a48', '#98452f'];
export const GLASS = ['#35c3b8', '#ff7a5c', '#ffc83d', '#7c6cf0', '#ff5fa2', '#4aa8ff', '#8fdc5a'];

/** A kiln like a bottle, 8 m across, with a fire in it to run round. Doors south and north. */
piece(
  'Buildings',
  'ground',
  'Bottle kiln',
  { h: num(11, 8, 15), c: colour('#fbf0da'), chest: yes(false) },
  (k, { h, c, chest }) => {
    // Eight-sided below: four walls and the corners between them.
    const H = 3.4;
    for (const s of both) {
      k.wall('x', 0, s * 3.7, 4.4, H, [[0, 1.8, 0, 2.4]], BRICKS[0], 0, 0.6, c);
      k.wall('z', s * 3.7, 0, 4.4, H, [win(0, 1.2)], BRICKS[1], 0, 0.6, c);
      for (const t of both) {
        k.off(1.1, H, 1.1, BRICKS[2], s * 2.55, 0, t * 3.05);
        k.off(1.1, H - 0.01, 1.1, BRICKS[3], s * 3.1, 0, t * 2.5);
      }
    }
    k.deco(5, 0.3, 8.1, c, 0, H - 0.2, 0);
    k.deco(8.1, 0.3, 5, c, 0, H - 0.21, 0);
    // The shoulder and the neck, narrower with every course.
    const n = Math.round((h - H) / 0.8);
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const r = 1.25 + 2.55 * Math.cos(Math.min(1, u * 1.35) * (Math.PI / 2)) ** 1.2;
      const y = H + i * 0.8;
      k.off(2 * r, 0.8, 1.2 * r, BRICKS[i % 4], 0, y, 0);
      k.off(1.2 * r, 0.8, 2 * r, BRICKS[(i + 1) % 4], 0, y, 0);
      k.off(1.66 * r, 0.8, 1.66 * r, BRICKS[(i + 2) % 4], 0, y, 0);
    }
    const top = H + n * 0.8;
    k.deco(3.1, 0.36, 3.1, c, 0, top, 0);
    k.deco(1.7, 0.1, 1.7, EMBER, 0, top + 0.36, 0, { glow: true });
    k.deco(0.6, 0.2, 0.6, '#fff', 0, top + 0.7, 0, { hide: true, emit: 'smoke' });
    k.off(2.1, 1, 2.1, BASALT[1], 0, 0, 0);
    k.deco(1.7, 0.2, 1.7, MAGMA, 0, 1, 0, { glow: true });
    k.deco(1, 0.6, 1, FLAME, 0, 1.05, 0, { glow: true, ry: 0.6, breeze: 0.4, emit: 'embers' });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.8;
      k.deco(0.34, 0.5, 0.34, pick(GLASS, i / 7), 2.9 * Math.cos(a), 0, 2.5 * Math.sin(a), { glow: true });
    }
    if (chest) chestAt(k, -2.6, 0, 0, 'wood', true);
    k.lamps.push({ x: 0, y: 2.4, z: 1.7, i: 10, halo: EMBER });
  },
);

/** What the glassblowers have made for themselves, standing in the open: a tree, a wave, or a flame of coloured glass. */
piece(
  'Cover and props',
  'ground',
  'Glass garden',
  { look: choice('tree', 'tree', 'reeds', 'orbs'), seed: num(1, 0, 99, 1) },
  (k, { look, seed }) => {
    const r = (n: number, s: number) => hash(n, seed, 660 + s);
    if (look === 'tree') {
      k.footing(1.9, 0.6, 1.9, BASALT[1], 0, 0, 0);
      k.deco(2.1, 0.14, 2.1, BRASS, 0, 0.52, 0);
      k.off(0.42, 4.4, 0.42, '#7c6cf0', 0, 0.6, 0, { glow: true });
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const u = i / 26;
        const far = 2.5 * Math.sin(0.5 + u * 2.4);
        const y = 2.6 + u * 3.4;
        const [x, z] = [far * Math.cos(a), far * Math.sin(a)];
        link(k, [0, y - 0.9, 0], [x, y, z], 0.12, 0.12, '#7c6cf0');
        const s = 0.42 + 0.36 * r(i, 1);
        k.deco(s, s, s, pick(GLASS, r(i, 2)), x, y - s / 2, z, { glow: true, ry: a, rx: 0.5, breeze: 0.12 });
      }
      k.lamps.push({ x: 0, y: 4, z: 1.4, i: 8, night: true, halo: '#ff5fa2' });
    } else if (look === 'reeds') {
      for (let i = 0; i < 18; i++) {
        const [x, z] = [-2 + 4 * r(i, 1), -0.8 + 1.6 * r(i, 2)];
        const h = 1 + 2.6 * r(i, 3);
        const c = pick(GLASS, r(i, 4));
        k.deco(0.16, h, 0.16, c, x, k.surface(x, z, 'point'), z, {
          glow: true,
          rz: 0.24 * (r(i, 5) - 0.5),
          breeze: 0.2,
        });
        k.deco(0.32, 0.5, 0.32, c, x, k.surface(x, z, 'point') + h - 0.1, z, { glow: true, ry: 0.7, breeze: 0.2 });
      }
      k.footing(4.4, 0.3, 1.5, BASALT[2], 0, 0, 0);
      k.lamps.push({ x: 0, y: 2, z: 0.9, i: 5, night: true, halo: '#35c3b8' });
    } else {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + r(i, 1);
        const s = 0.8 + 0.9 * r(i, 2);
        const [x, z] = [1.5 * Math.cos(a), 1.3 * Math.sin(a)];
        const c = pick(GLASS, r(i, 3));
        k.off(s, s * 0.7, s * 0.7, c, x, k.surface(x, z, 'point') + s * 0.15, z, { glow: true });
        k.footing(s * 0.7, s, s * 0.7, c, x, k.surface(x, z, 'point'), z, { glow: true });
        k.off(s * 0.7, s * 0.7, s, c, x, k.surface(x, z, 'point') + s * 0.15, z, { glow: true });
      }
      k.lamps.push({ x: 0, y: 2, z: 0, i: 5, night: true, halo: '#ffc83d' });
    }
  },
);

/** The long shop between the kilns: open along the south, with a gallery over the back. 16 m by 9. */
piece('Buildings', 'ground', 'Glass hall', {}, k => {
  const [w, d] = [16, 9];
  k.deco(w - 0.8, 0.04, d - 0.8, '#6a6570', 0, 0, 0);
  // The gallery sits above the lower openings. Build each storey separately so its sill doesn't fill the doorway.
  const back = -d / 2 + 0.25;
  k.wall('x', 0, back, w, 3, [door(-4), win(0), win(4)], BRICKS[1], 0, 0.5);
  k.wall(
    'x',
    0,
    back,
    w,
    2.6,
    [-4, 0, 4].map(x => [x, 1.6, 1, 2]),
    BRICKS[1],
    3,
    0.5,
  );
  for (const s of both) k.wall('z', s * (w / 2 - 0.25), 0, d - 1, 5.6, [door(1.6), [-2, 1.6, 4, 5]], BRICKS[0], 0, 0.5);
  for (const x of [-7.6, -2.6, 2.6, 7.6]) {
    k.off(0.7, 5.6, 0.7, BASALT[1], x, 0, d / 2 - 0.35);
    k.deco(0.9, 0.4, 0.9, EDGE, x, 0, d / 2 - 0.35);
  }
  k.off(w, 0.5, 0.6, TIMBER2, 0, 5.1, d / 2 - 0.35);
  // Panes of every colour under the eaves.
  for (let i = 0; i < 20; i++)
    k.deco(0.66, 0.9, 0.08, GLASS[(i * 3) % 7], -7.2 + i * 0.758, 4.2, d / 2 - 0.35, { glow: true });
  k.deco(w - 1, 0.12, 0.16, INK, 0, 4.12, d / 2 - 0.35);
  // The gallery, and its stairs.
  k.slab([-7.5, -4, 7.5, -1.3], 3, '#b98352', [[4.5, -2.7, 7.5, -1.3]], 0.25);
  k.stairs(4.8, 0, -2, 1.4, 5, 'e', BASALT[2], 0.5, 0.6);
  k.railing(
    [-7.5, -4, 7.5, -1.3],
    3,
    [
      ['n', 0, 15],
      ['e', 0, 3],
      ['w', 0, 3],
      ['s', 6, 3.2],
    ],
    0.8,
    TIMBER2,
    0.14,
  );
  // The roof, open along the ridge over the fires.
  for (let i = 0; i < 4; i++) {
    for (const s of both)
      k.off(w + 1, 0.4, 1.35, i % 2 ? '#2f8f86' : '#1fae9f', 0, 5.6 + i * 0.42, s * (4.6 - i * 1.12));
  }
  for (const s of both) k.off(0.5, 1.6, 6.4, BRICKS[2], s * (w / 2 - 0.25), 5.6, 0);
  // Benches, and what is on them.
  for (const x of [-4.6, 0.6]) {
    k.off(3, 0.9, 1, TIMBER, x, 0, 1.4);
    k.deco(3.2, 0.1, 1.2, CREAM, x, 0.9, 1.4);
    for (let i = 0; i < 5; i++) {
      const s = 0.22 + 0.2 * hash(i, x, 671);
      k.deco(s, s * 1.7, s, pick(GLASS, hash(i, x, 672)), x - 1.2 + i * 0.6, 1, 1.4, { glow: true, ry: i });
    }
  }
  k.off(1.8, 1.5, 1.6, BRICKS[3], 5.4, 0, 1.8);
  k.deco(1, 0.7, 0.1, MAGMA, 5.4, 0.5, 2.62, { glow: true });
  k.deco(1.2, 0.2, 1, EMBER, 5.4, 1.5, 1.8, { glow: true, emit: 'embers' });
  k.deco(4.2, 1, 0.14, INK, 0, 5.5, d / 2 + 0.8);
  word(k, 'GLASS', 0, 5.9, d / 2 + 0.9, 0.16, FLAME);
  disc(k, 'deco', 0.5, 0.5, GLASS[4], -7, 3, -2.6, true);
  k.lamps.push({ x: -3.6, y: 3.6, z: 1, i: 8 }, { x: 4, y: 3, z: 1, i: 9, halo: EMBER });
});
