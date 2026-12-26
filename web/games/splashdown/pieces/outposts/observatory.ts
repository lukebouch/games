// An observatory.
import { C, door, FLOOR, hash, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { colour } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { IRON } from './stone.ts';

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
    for (const side of both) k.off(0.7, 0.35, W - 0.8, trim, side * h, y, 0);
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
      for (const side of both) {
        k.off(th, t, r * 2 - e, cc, side * (r - th / 2), q, 0);
        if (r - e / 2 > gap) k.off(r - e / 2 - gap, t, th, cc, (side * (gap + r - e / 2)) / 2, q, r - th / 2);
        for (const j of both)
          k.off(e / 2 + 0.3, t, e / 2 + 0.3, cc, side * (r - e / 2 - 0.05), q, j * (r - e / 2 - 0.05));
      }
      for (const side of both) {
        if (r > gap + 0.3) k.deco(0.2, t + 0.04, 0.4, trim, side * (gap + 0.1), q, r + 0.05);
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
