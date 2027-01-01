// Things to come across on the island that somebody built and left.
import { C, hash, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { colour, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { IRON } from './wood.ts';

const ROCK = ['#8c909a', '#9ba0a8', '#7c818c', '#a9adb2'];
const MOSS = ['#6f9a45', '#7fae4e', '#5f8a3f'];

/** A stump of a round stone tower with a stair wound up inside to what is left of its top. Its door is to the south. */
piece('Landmarks', 'ground', 'Broken tower', { h: num(7, 5, 10, 0.5) }, (k, { h }) => {
  const S = ['#9b988f', '#aaa69b', '#8b8983', '#b7b2a6'];
  const R = 3.6;
  const low = -1;
  k.wall('x', 0, R, 2 * R, 3, [[0, 1.7, 0, 2.3]], S[1], 0, 0.7, S[3]);
  for (const side of both) k.off(R - 0.85, 1, 0.7, S[1], (side * (R + 0.85)) / 2, low, R);
  k.off(2 * R, h - low, 0.7, S[0], 0, low, -R);
  k.off(0.7, h - low, 2 * R, S[1], -R, low, 0);
  k.off(0.7, h * 0.7 - low, 2 * R, S[1], R, low, 0);
  k.off(2 * R * 0.66, h - 3.2, 0.7, S[1], -R * 0.34, 3, R);
  k.off(1.4, h * 0.5 - 2, 0.7, S[2], R - 0.9, 3, R);
  for (const i of both) {
    for (const j of both) k.off(1.1, (i > 0 ? h * 0.62 : h + 0.5) - low, 1.1, S[2], i * R, low, j * R);
  }
  // Up three sides of it, then a floor along the west.
  const n = 5;
  const r = (h - 1) / 14;
  for (let i = 0; i < n; i++) {
    k.box(1.25, r * (i + 1), 1.05, S[i % 4], 2.55, 0, 1.6 - i * 0.95);
    k.box(
      1,
      r * (n + i + 1) - Math.max(0, r * (n + i + 1) - 1),
      1.25,
      S[(i + 1) % 4],
      1.5 - i * 0.92,
      Math.max(0, r * (n + i + 1) - 1),
      -2.6,
    );
    if (i < 4) k.box(1.25, 1, 1, S[(i + 2) % 4], -2.6, r * (2 * n + i + 1) - 1, -2.4 + i * 0.95 + 0.4);
  }
  k.box(1.6, 0.3, 3, C.wood, -2.45, h - 1.3, 2.1);
  k.box(5, 0.3, 1.6, C.wood, 0.4, h - 1.3, 2.4);
  k.railing(
    [-3.25, 1.6, 2.9, 3.25],
    h - 1,
    [
      ['n', -2.4, 1.6],
      ['s', 0, 6.2],
      ['w', 0, 2],
    ],
    0.6,
    C.dark,
  );
  for (let i = 0; i < 16; i++) {
    const a = Math.floor(i / 4);
    const u = 6 * (hash(i, 1, 177) - 0.5);
    const y = 0.3 + h * 0.6 * hash(i, 2, 177);
    const v = R + 0.37;
    if (a === 0 && y < 3) continue;
    const c = i % 3 ? S[i % 4] : MOSS[i % 2];
    if (a < 2) k.deco(0.8, 0.42, 0.06, c, u, y, a ? -v : v);
    else k.deco(0.06, 0.42, 0.8, c, a === 2 ? v : -v, y, u);
  }
  for (const [x, z, w, q] of [
    [4.8, 2.6, 1.4, 0.8],
    [4.9, -0.6, 1, 0.6],
    [3.2, 5, 1.1, 0.5],
    [5.9, 1, 0.8, 0.4],
  ]) {
    k.box(w, q + 1, w, S[1], x, k.surface(x, z) - 1, z);
    k.deco(w * 0.7, 0.1, w * 0.6, MOSS[0], x, k.surface(x, z) + q, z);
  }
});

/** A steel mast in lattice with ladders from one landing to the next, and a red light at its head. */
piece('Landmarks', 'ground', 'Radio mast', { n: num(3, 1, 4, 1) }, (k, { n }) => {
  const H = 7;
  const c = '#e2483d';
  const w2 = '#f4f1ea';
  for (let i = 0; i < n; i++) {
    const y = i * H;
    const r = 1.75;
    const cc = i % 2 ? w2 : c;
    for (const a of both) {
      for (const b of both) k.off(0.2, H, 0.2, cc, a * r, y, b * r);
    }
    for (let j = 0; j < 3; j++) {
      for (const side of both) {
        k.deco(3.5, 0.1, 0.1, cc, 0, y + ((j + 0.98) * H) / 3, side * r);
        k.deco(0.1, 0.1, 3.5, cc, side * r, y + ((j + 0.98) * H) / 3, 0);
        k.deco(4.1, 0.08, 0.08, cc, 0, y + ((j + 0.5) * H) / 3, side * r, { rz: j % 2 ? 0.58 : -0.58 });
        k.deco(0.08, 0.08, 4.1, cc, side * r, y + ((j + 0.5) * H) / 3, 0, { rx: j % 2 ? 0.58 : -0.58 });
      }
    }
    // Each landing leaves room for the ladder up from the one below, on alternate sides.
    const s = i % 2 ? -1 : 1;
    const top = y + H;
    k.slab([-1.9, -1.9, 1.9, 1.9], top, IRON, [[-0.6, s > 0 ? 0.6 : -1.9, 0.6, s > 0 ? 1.9 : -0.6]], 0.2);
    k.ladder(0, s * 0.6, y, top, s > 0 ? 's' : 'n', '#c3ccd6');
    k.railing([-1.9, -1.9, 1.9, 1.9], top, [], 0.8, cc, 0.1);
  }
  const y = n * H;
  k.off(0.24, 6, 0.24, c, 1.5, y, -1.5);
  for (let i = 0; i < 4; i++) k.deco(1.3 - i * 0.22, 0.08, 0.08, w2, 1.5, y + 2.6 + i * 0.8, -1.5);
  k.deco(0.42, 0.42, 0.42, '#ff4a3c', 1.5, y + 6, -1.5, { glow: true });
  k.deco(0.12, 1.6, 0.12, w2, -1.86, y, 1);
  k.deco(0.1, 1.3, 1.3, '#dbe2ea', -1.95, y + 0.9, 1, { rz: 0.2 });
  k.off(1.6, 1.8, 1.1, '#7d8a6a', 3.2, 0, -0.6);
  k.deco(0.5, 0.3, 0.06, '#ffcf3f', 3.2, 1.2, -0.04);
  k.lamps.push({ x: 1.5, y: y + 6, z: -1.5, i: 4, night: true });
});

/** A hut of stones with a roof of turf, where a hermit lived. Its door is to the south. */
piece('Buildings', 'ground', 'Turf hut', {}, k => {
  k.house(0, 0, 6, 5, { r: 'none', c: '#9b988f', n: [win(1, 1)], s: [[-0.9, 1.5, 0, 2.2]], e: [win(0, 1)], w: [] });
  for (let i = 0; i < 4; i++) {
    k.off(7 - i * 0.2, 0.55, 6.2 - i * 1.5, ['#7fae4e', '#6f9a45', '#8fbe58', '#7fae4e'][i], 0, 2.95 + i * 0.45, 0);
  }
  for (let i = 0; i < 14; i++)
    k.deco(
      0.14,
      0.4,
      0.14,
      i % 3 ? '#9ccf5f' : ['#ff8fb8', '#ffcf3f', '#fff'][((i % 9) / 3) | 0],
      6 * (hash(i, 1, 179) - 0.5),
      3.4 + 1.1 * (1 - Math.abs(hash(i, 2, 179) - 0.5) * 2),
      5 * (hash(i, 2, 179) - 0.5),
      { breeze: 0.4 },
    );
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1;
    const u = hash(i, 3, 179) - 0.5;
    const y = 0.1 + 2.2 * hash(i, 4, 179);
    if (i % 4 < 2) k.deco(0.07, 0.4, 0.8, ROCK[i % 4], s * 3.02, y, u * 4);
    else if (s < 0 || Math.abs(u * 5 + 0.9) > 1.3)
      k.deco(0.8, 0.4, 0.07, i % 5 ? ROCK[i % 4] : MOSS[0], u * 5, y, s * 2.52);
  }
  k.off(1.1, 4.6, 1, '#8b8983', -3.1, 0, 0.8);
  k.deco(0.4, 0.1, 0.4, C.ink, -3.1, 4.6, 0.8, { emit: 'smoke' });
  k.off(1.8, 0.45, 0.9, '#8a5f3f', 1.6, 0, 1.4);
  k.deco(1.7, 0.12, 0.8, '#c8432e', 1.6, 0.45, 1.4);
  k.off(1.6, 1, 0.7, '#8a5f3f', 3.9, 0, 1.6);
  k.deco(1.5, 0.3, 0.6, '#d9b07a', 3.9, 1, 1.6);
  k.lamps.push({ x: 0, y: 2, z: 0, i: 3.4 });
});

/** A red telephone box, or a blue one, somewhere no telephone should be. */
piece('Cover and props', 'ground', 'Phone box', { c: colour('#d8432e') }, (k, { c }) => {
  k.off(1.3, 0.2, 1.3, '#9ba0a8', 0, 0, 0);
  for (const i of both) {
    for (const j of both) k.off(0.16, 2.3, 0.16, c, i * 0.52, 0.2, j * 0.52);
  }
  k.off(0.05, 2.2, 0.9, '#a9dcec', -0.55, 0.2, 0, { see: true });
  k.off(0.05, 2.2, 0.9, '#a9dcec', 0.55, 0.2, 0, { see: true });
  k.off(0.9, 2.2, 0.06, c, 0, 0.2, -0.55);
  for (const y of [0.8, 1.4, 2]) {
    for (const side of both) k.deco(0.08, 0.07, 0.92, c, side * 0.56, y, 0);
  }
  k.off(1.3, 0.35, 1.3, c, 0, 2.5, 0);
  k.deco(1, 0.2, 0.06, '#fff7e0', 0, 2.56, 0.66, { glow: true });
  k.off(0.9, 0.2, 0.9, c, 0, 2.85, 0);
  k.deco(0.4, 0.6, 0.2, C.ink, 0, 1.1, -0.42);
  k.lamps.push({ x: 0, y: 2.2, z: 0.4, i: 3, night: true });
});
