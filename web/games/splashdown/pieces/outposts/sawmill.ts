// A sawmill.
import { C, hash } from '../../../../engine/kit.ts';
import { beam, both } from '../../../../engine/pieces/parts.ts';
import { colour } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { IRON, OLD } from './stone.ts';

const TAU = Math.PI * 2;

/**
 * A sawmill: an open shed over the great saw with a drying loft over that, a yard of stacked logs and a crane. 30 m by
 * 20.
 */
piece('Landmarks', 'ground', 'Sawmill', { roof: colour('#8a4a35') }, (k, { roof }) => {
  const P = '#8c6440';
  const P2 = '#a97c4e';
  const CUT = '#e0b880';
  // Sawdust under the roof and down the chute.
  k.tint(-9, -5, 5, 5, '#bf9561');
  k.tint(5, -1, 11, 1, '#bf9561');
  for (const x of [-8, -4, 0, 4]) {
    for (const z of [-4.6, 4.6]) {
      k.off(0.45, 6, 0.45, P, x, 0, z);
      beam(k, [x, 2.05, z], [x + (x < -2 ? 1 : -1), 3, z], 0.2, P);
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
  for (let i = 0; i < 7; i++) {
    const x = 4.75 + i * 0.95;
    const top = 3.1 - i * 0.425;
    const foot = i === 6 ? 0 : top - 0.35;
    k.box(0.95, top - foot, 2.2, P2, x, foot, 0);
    if (i === 2 || i === 4) k.off(0.3, foot, 1.6, P, x, 0, 0);
  }
  for (const s of both) beam(k, [4.3, 3.1, s * 1.1], [10.9, 0.15, s * 1.1], 0.16, P);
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
  k.deco(0.3, 0.06, 0.3, C.ink, 2.7, 3.7, -3.8);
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
    for (const side of both) k.off(0.2, 1.1, 0.2, P, x + side * l * 0.3, 0, z + (n / 2) * 0.9 + 0.62);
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
    for (const side of both) k.deco(0.05, 0.6, 0.6, CUT, 11.6 + side * 2.11, 3.65, 8.4);
  });
  k.hang(-2, 2.95, 0, 0.4);
  k.lamps.push({ x: -2, y: 5.2, z: 0, i: 4, night: true });
});
