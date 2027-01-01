// Things to come across on the island that crashed, died or washed up there.
import { C, hash, type Opening } from '../../../../engine/kit.ts';
import { both, link } from '../../../../engine/pieces/parts.ts';
import { colour, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { bands } from '../supports.ts';
import { IRON, leg, TAU } from './wood.ts';

const BONE = ['#f1ead8', '#e3d9c0', '#fbf6ea'];

/**
 * A flying saucer that has ploughed in at a slant. There is a way in by the hatch to the south, and light coming out of
 * it. 12 m across.
 */
piece('Landmarks', 'ground', 'Flying saucer', { glow: colour('#7dffb2') }, (k, { glow }) => {
  const c = '#c3ccd6';
  const c2 = '#a9b4c2';
  const c3 = '#dbe2ea';
  const ring = (r: number, y: number, h: number, cc: string, hole = 0, gap = 0) => {
    const e = r * 0.55;
    for (const side of both) {
      if (side > 0 && gap) {
        for (const g of both)
          k.off(r - e / 2 - gap / 2, h, r - e, cc, g * (gap / 2 + (r - e / 2 - gap / 2) / 2), y, (r + e) / 2);
      } else {
        k.off(2 * r - e, h, r - Math.max(e, hole), cc, 0, y, (side * (r + Math.max(e, hole))) / 2);
      }
      k.off(r - Math.max(hole, e), h, 2 * Math.max(e, hole), cc, (side * (r + Math.max(e, hole))) / 2, y, 0);
    }
  };
  // The rim, a wall with a room in it.
  ring(5.4, -0.3, 1, c2, 3, 1.6);
  ring(6, 0.5, 0.7, c, 3, 1.6);
  ring(5.6, 1.2, 0.7, c3, 3, 1.6);
  ring(4.7, 1.9, 0.5, c, 3, 1.6);
  k.off(7.4, 0.35, 7.4, c2, 0, 2.4, 0);
  k.off(5, 0.8, 5, '#8fd8c8', 0, 2.75, 0);
  k.off(3.4, 0.7, 3.4, '#aee8da', 0, 3.55, 0);
  k.off(1.6, 0.4, 1.6, '#d3f5ec', 0, 4.25, 0);
  k.deco(6, 0.05, 6, '#4a5368', 0, 0, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + 0.2;
    if (Math.abs(Math.cos(a)) < 0.25 && Math.sin(a) > 0) continue;
    k.deco(0.4, 0.3, 0.4, i % 2 ? glow : '#ffd23c', 5.7 * Math.cos(a), 0.7, 5.7 * Math.sin(a), { glow: true, ry: a });
  }
  for (const [x, z, w, d] of [
    [-2.2, -1.8, 1.2, 1.4],
    [2.2, -1.8, 1.2, 1.4],
  ]) {
    k.off(w, 0.95, d, c, x, 0, z);
    k.deco(w * 0.8, 0.05, d * 0.7, glow, x, 0.95, z, { glow: true });
  }
  k.off(0.9, 0.5, 0.9, '#6a4fa0', 0, 0, -1.6);
  k.off(0.9, 1.2, 0.25, '#6a4fa0', 0, 0.4, -2.1);
  k.deco(0.6, 0.6, 0.6, glow, 0, 1.6, 0.3, { glow: true, ry: 0.78, rz: 0.78 });
  k.box(1.6, 0.2, 2.4, c2, 0, 0, 6.6);
  k.lamps.push({ x: 0, y: 1.6, z: 0, i: 6 }, { x: 0, y: 1, z: 6.6, i: 3 });
  // The furrow behind it, and bits of it.
  for (let i = 0; i < 12; i++) {
    const s = i % 2 ? 1 : -1;
    const z = -7 - i * 0.9;
    const x = s * (4.6 - i * 0.18 + hash(i, 1, 175));
    k.off(1.7, 0.9 + 0.5 * hash(i, 2, 175), 1.4, ['#a77a4c', '#93683f', '#b88a5a'][i % 3], x, k.surface(x, z) - 0.3, z);
  }
  for (let i = 0; i < 6; i++)
    k.deco(
      0.9,
      0.12,
      0.6,
      i % 2 ? c : c2,
      3 * Math.sin(i * 2),
      k.surface(3 * Math.sin(i * 2), -7 - i * 1.6) + 0.05,
      -7 - i * 1.6,
      { ry: i, rx: 0.3 },
    );
});

/** The bones of a whale on the sand, its ribs a hall to run down. It lies along x, 15 m long. */
piece('Landmarks', 'ground', 'Whale bones', {}, k => {
  let last: [number, number, number] = [-5, 1, 0];
  for (let i = 0; i < 9; i++) {
    const x = -3.4 + i * 1.15;
    const h = 3 * Math.sin(((i + 2) / 11.5) * Math.PI) + 0.6;
    const w = 1.7 * Math.sin(((i + 2) / 11.5) * Math.PI) + 0.4;
    const g = k.surface(x, 0, 'point');
    const joint: [number, number, number] = [x, g + h * 0.86 + 0.18, 0];
    link(k, last, joint, 0.25, 0.23, BONE[1]);
    last = joint;
    for (const side of both) {
      const z = side * w;
      const knee = g + h * 0.72 - 0.3;
      const foot = Math.min(g, k.surface(x, z, 'point')) - 0.3;
      k.footing(0.3, knee - foot, 0.34, BONE[i % 3], x, foot, z);
      const bend: [number, number, number] = [x, joint[1] - 0.13, z * 0.64];
      link(k, [x, knee - 0.06, z], bend, 0.28, 0.3, BONE[(i + 1) % 3]);
      link(k, bend, joint, 0.28, 0.28, BONE[i % 3]);
    }
    k.deco(0.75, 0.42, 0.6, BONE[i % 3], x, g + h * 0.86, 0);
    k.deco(0.2, 0.5, 0.16, BONE[1], x, g + h * 0.86 + 0.36, 0);
  }
  for (let i = 0; i < 5; i++) {
    const x = 7.2 + i * 0.7;
    const z = 0.1 * i;
    const y = k.surface(x, z, 'point') + 0.5 - i * 0.1;
    const joint: [number, number, number] = [x, y + 0.1, z];
    link(k, last, joint, 0.18, 0.16, BONE[1]);
    last = joint;
    k.deco(0.6, 0.36 - i * 0.04, 0.4, BONE[i % 3], x, y, z, { ry: z });
  }
  link(k, last, [10.8, k.surface(10.8, 0.5) + 0.1, 0.5], 0.16, 0.14, BONE[1]);
  k.deco(0.5, 0.2, 2.6, BONE[0], 10.8, k.surface(10.8, 0.5), 0.5, { ry: 0.2 });
  k.off(2.6, 1.5, 2.2, BONE[0], -5.6, -0.3, 0);
  k.off(2, 0.7, 1.4, BONE[1], -7.8, -0.2, 0);
  k.deco(1.4, 0.3, 1, BONE[2], -9.2, 0, 0);
  for (const side of both) {
    k.off(4, 0.4, 0.34, BONE[1], -7.4, -0.05, side * 1.45);
    k.deco(0.6, 0.5, 0.12, '#5c4c3a', -5.2, 0.5, side * 1.12);
  }
});

/**
 * A dig: the skeleton of a dinosaur half out of the ground, under an awning, with a grid of strings and the diggers'
 * things.
 */
piece('Landmarks', 'ground', 'Bone dig', { awning: colour('#e9dcb8') }, (k, { awning }) => {
  k.deco(11, 0.05, 7, '#c08a55', 0, 0, 0);
  for (let i = 0; i < 9; i++) {
    k.deco(0.5, 0.3, 0.42, BONE[i % 3], -3.6 + i * 0.75, 0.05, 0.5 * Math.sin(i * 0.5));
    if (i > 1 && i < 7) {
      for (const side of both)
        k.deco(
          0.16,
          0.16,
          1.5 - Math.abs(i - 4) * 0.2,
          BONE[(i + 1) % 3],
          -3.6 + i * 0.75,
          0.08,
          0.5 * Math.sin(i * 0.5) + side * 0.9,
          { rx: -side * 0.2, ry: side * 0.25 },
        );
    }
  }
  k.off(1.6, 0.75, 1.1, BONE[0], -4.9, 0, -0.1);
  k.deco(1.1, 0.3, 0.9, BONE[1], -5.8, 0.02, -0.2);
  k.deco(0.3, 0.24, 0.08, '#5c4c3a', -4.8, 0.4, 0.47);
  for (let i = 0; i < 4; i++) k.deco(0.09, 0.2, 0.09, '#fff', -6.2 + i * 0.24, 0.24, 0.24);
  for (const [x, z, a] of [
    [-1.6, -1.7, 0.4],
    [1.4, -1.6, -0.5],
    [1.6, 1.9, 0.7],
  ])
    k.deco(1.5, 0.24, 0.26, BONE[2], x, 0.03, z, { ry: a });
  for (let x = -5; x <= 5; x += 2.5) k.deco(0.03, 0.03, 7, '#fff', x, 0.42, 0);
  for (let z = -3.2; z <= 3.3; z += 1.6) k.deco(11, 0.03, 0.03, '#fff', 0, 0.42, z);
  for (const x of [-5.3, 5.3]) {
    for (const z of [-3.4, 3.4]) k.off(0.18, 3, 0.18, C.wood, x, 0, z);
  }
  k.off(6, 0.12, 7.6, awning, 2.7, 2.9, 0);
  k.deco(6.1, 0.4, 0.06, '#c8662e', 2.7, 2.6, 3.8, { breeze: 0.3 });
  k.deco(6.1, 0.4, 0.06, '#c8662e', 2.7, 2.6, -3.8, { breeze: 0.3 });
  k.off(2.4, 0.85, 1, C.wood, 3.9, 0, -4.7);
  k.deco(0.9, 0.2, 0.4, BONE[0], 3.6, 0.85, -4.7);
  k.deco(0.6, 0.04, 0.45, '#fff', 4.5, 0.86, -4.6);
  k.crate(-3.4, -4.9, 1.2);
  k.off(1.6, 0.9, 1.3, '#a9743f', -1.2, 0, -5);
  k.off(2.6, 1.2, 1.8, '#b07a4a', -6.9, 0, 3.2);
  k.off(1.7, 0.7, 1.2, '#c08a55', -6.7, 1.2, 3.1);
});

/** A pole carved with an eagle, a bear and a frog. */
piece('Cover and props', 'ground', 'Totem pole', { seed: num(0, 0, 9, 1) }, (k, { seed }) => {
  const set = [
    ['#c8432e', '#2f7a6a'],
    ['#2f5f9c', '#e0a93c'],
    ['#3f7d4a', '#d8652e'],
  ];
  k.footing(1.3, 5.4, 1.2, '#8a5a3a', 0, -0.4, 0);
  for (let i = 0; i < 3; i++) {
    const [a, b] = set[(i + seed) % 3];
    const y = 0.15 + i * 1.62;
    k.deco(1.44, 1.45, 1.34, i % 2 ? '#7a4e32' : '#96633f', 0, y, 0);
    for (const side of both) {
      k.deco(0.42, 0.36, 0.1, '#fff7e0', side * 0.34, y + 0.88, 0.7);
      k.deco(0.2, 0.2, 0.12, C.ink, side * 0.34, y + 0.94, 0.71);
      k.deco(0.4, 0.14, 0.14, a, side * 0.36, y + 1.24, 0.7, { rz: -side * 0.25 });
      k.deco(0.12, 0.8, 0.9, b, side * 0.76, y + 0.2, 0);
    }
    if (i === 1) {
      k.deco(0.9, 0.3, 0.12, a, 0, y + 0.3, 0.7);
      for (let t = -1.5; t < 2; t++) k.deco(0.14, 0.2, 0.14, '#fff', t * 0.22, y + 0.36, 0.71);
    } else {
      k.deco(0.34, 0.5, i ? 0.6 : 0.3, i ? '#f2c14a' : a, 0, y + 0.4, i ? 0.9 : 0.75);
    }
  }
  for (const side of both) {
    for (let i = 0; i < 3; i++)
      k.deco(0.85, 0.34, 0.16 + i * 0.04, set[(seed + 2) % 3][i % 2], side * (1.1 + i * 0.5), 4 + i * 0.22, -0.1, {
        rz: side * 0.3,
      });
  }
  k.off(0.9, 0.5, 0.9, '#96633f', 0, 5, 0);
});

/** A snow house, tall enough to stand in. Its way in is to the south. */
piece('Buildings', 'ground', 'Igloo', {}, k => {
  const S = ['#eef5fb', '#dce9f4', '#f8fcff'];
  const rows = [
    [3, 0],
    [2.95, 0.7],
    [2.75, 1.4],
    [2.35, 2.05],
  ];
  for (const [i, [r, y]] of rows.entries()) {
    const h = 0.72;
    const t = 0.6;
    const e = r * 0.6;
    const c = S[i % 3];
    for (const side of both) {
      if (side > 0 && i < 3) {
        const g = 0.75;
        const w = r - e / 2 - g;
        if (w > 0.1) {
          for (const q of both) k.off(w, h, t, c, q * (g + w / 2), y, r - t / 2);
        }
      } else {
        k.off(2 * r - e, h, t, c, 0, y, side * (r - t / 2));
      }
      k.off(t, h, 2 * r - e, c, side * (r - t / 2), y, 0);
      for (const q of both)
        k.off(e / 2 + 0.35, h, e / 2 + 0.35, S[(i + 1) % 3], side * (r - e / 2), y, q * (r - e / 2));
    }
  }
  k.off(4, 0.6, 4, S[2], 0, 2.75, 0);
  k.off(2.4, 0.4, 2.4, S[0], 0, 3.35, 0);
  for (const side of both) k.off(0.6, 2.1, 2, S[1], side * 1.05, 0, 3.7);
  k.off(2.7, 0.5, 2, S[2], 0, 2.1, 3.7);
  k.deco(4.6, 0.04, 4.6, '#cfe0ee', 0, 0, 0);
  k.off(1.5, 0.4, 1, '#b98d5a', -1.4, 0, -1.4);
  k.deco(1.5, 0.12, 0.9, '#f1ead8', -1.4, 0.4, -1.4);
  k.deco(0.5, 0.2, 0.5, '#ff9a3c', 1, 0.05, -0.8, { glow: true });
  k.lamps.push({ x: 0.6, y: 1.2, z: -0.4, i: 4 });
});

/**
 * A hot-air balloon that came down in the trees: its basket on its side, and the envelope draped over a frame of
 * branches to make a tent open at both ends.
 */
piece('Landmarks', 'ground', 'Balloon wreck', { c: colour('#ea4057'), c2: colour('#ffd23c') }, (k, { c, c2 }) => {
  for (let i = 0; i < 9; i++) {
    const x = -4 + i;
    const cc = i % 2 ? c2 : c;
    const crown = 3 + 0.35 * Math.sin((i / 8) * Math.PI);
    for (const side of both) {
      k.off(1, 1.7, 0.28, cc, x, 0, side * 2.9);
      k.off(1, 1.2, 0.4, cc, x, 1.6, side * 2.6);
      k.off(1, crown - 2.65, 1.3, cc, x, 2.7, side * 1.9);
    }
    k.off(1, 0.3, 2.9, cc, x, crown, 0);
  }
  for (let i = 0; i < 6; i++)
    k.deco(1.6, 0.16, 1.2, i % 2 ? c2 : c, 5.4 + i * 0.8, 0.02 * (i % 2), 1.6 * Math.sin(i * 1.4), {
      ry: i * 0.5,
    });
  k.off(1.5, 1.4, 1.5, '#b98d5a', -7, 0, 1.2);
  k.deco(1.56, 0.2, 1.56, '#8a5f3f', -7, 1.2, 1.2);
  k.deco(1.56, 0.16, 1.56, '#8a5f3f', -7, 0.5, 1.2);
  for (const side of both)
    k.deco(3, 0.05, 0.05, '#d9c08a', -5.6, 1.4 + side * 0.3, 1.2 + side * 0.6, { rz: 0.35, ry: side * 0.2 });
  k.off(0.5, 0.4, 0.5, IRON, -7, 1.4, 1.2);
  k.off(1.8, 0.4, 0.9, '#3f86c9', 1, 0, -1.6);
  k.crate(3, 1.5, 1.1);
});

/** A hunter's hide on legs among the trees, clad in branches, with slits on every side. */
piece('Buildings', 'ground', 'Hunting blind', { h: num(3.6, 2.5, 6) }, (k, { h }) => {
  for (const i of both) {
    for (const j of both) leg(k, i * 1.6, j * 1.6, h, 0.28, C.dark);
  }
  k.box(3.8, 0.25, 3.8, C.wood, 0, h - 0.25, 0);
  const slit: Opening[] = [[0, 2.2, 1.15, 1.65]];
  const c = '#6f7a45';
  k.wall('x', 0, -1.8, 3.8, 2.1, slit, c, h, 0.16, C.dark);
  k.wall(
    'x',
    0,
    1.8,
    3.8,
    2.1,
    [
      [-1, 1.2, 0, 2],
      [0.9, 1, 1.15, 1.65],
    ],
    c,
    h,
    0.16,
    C.dark,
  );
  for (const side of both) k.wall('z', side * 1.8, 0, 3.4, 2.1, slit, c, h, 0.16, C.dark);
  k.off(4.4, 0.2, 4.4, '#5f6a3a', 0, h + 2.1, 0);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const x = 2 * Math.max(-1, Math.min(1, 1.3 * Math.cos(a)));
    const z = 2 * Math.max(-1, Math.min(1, 1.3 * Math.sin(a)));
    if (z > 1.6 && x < 0) continue;
    k.deco(0.7, 0.8, 0.5, ['#4f8f3f', '#5fa24a', '#3f7d3a'][i % 3], x, h + (i % 2 ? 0.1 : 1.85), z, {
      ry: a,
      breeze: 0.15,
    });
  }
  k.box(1.4, 0.2, 0.9, C.wood, -1, h - 0.2, 2.3);
  k.ladder(-1, 2.75, k.surface(-1, 3.1), h, 's');
  k.off(0.5, 0.5, 0.5, C.wood, 1.2, h, -1.2);
});

/**
 * A yellow submarine run aground, a hatch in its side to the south, another out of its tower. It lies along x, 13 m
 * long.
 */
piece('Landmarks', 'ground', 'Submarine', { c: colour('#ffc93c') }, (k, { c }) => {
  const c2 = '#e8a92c';
  const F = 0.4;
  k.box(9, 0.6, 2.6, c2, 0, F - 0.6, 0);
  const south: Opening[] = [
    [-2.2, 1.4, 0, 2.05],
    [0.6, 0.8, 0.9, 1.6],
    [2.4, 0.8, 0.9, 1.6],
  ];
  k.wall('x', 0, 1.6, 9, 2.2, south, c, F, 0.3, '#e2483d');
  k.wall(
    'x',
    0,
    -1.6,
    9,
    2.2,
    [
      [-2.4, 0.8, 0.9, 1.6],
      [0, 0.8, 0.9, 1.6],
      [2.4, 0.8, 0.9, 1.6],
    ],
    c,
    F,
    0.3,
    '#e2483d',
  );
  for (const side of both) {
    bands(k, 'x', 0, F, side * 1.82, 8.8, side > 0 ? south : [])(0.35, 0.5, 0.3, c2);
    k.off(1.4, 2, 2.6, c, side * 5.1, F - 0.1, 0);
    k.off(0.9, 1.3, 1.8, c2, side * 6.1, F + 0.2, 0);
  }
  k.slab([-4.5, -1.75, 4.5, 1.75], F + 2.45, c, [[0.3, -0.7, 1.7, 0.7]], 0.25);
  k.ladder(0.3, 0, F, F + 2.45, 'e', IRON);
  for (const [x, z, w, d] of [
    [1, -1.05, 2.7, 0.3],
    [1, 1.05, 2.7, 0.3],
    [2.2, 0, 0.3, 1.8],
  ])
    k.off(w, 1.2, d, c2, x, F + 2.45, z);
  k.off(0.2, 1.8, 0.2, IRON, 2.6, F + 2.45, 0);
  k.deco(0.6, 0.24, 0.24, IRON, 2.4, F + 4.2, 0);
  k.moving({ kind: 'wheel', x: 6.75, y: F + 0.85, z: 0, yaw: 0, r: 0.8 }, () => {
    for (let i = 0; i < 2; i++) k.deco(0.1, 1.8, 0.36, '#e2483d', 6.75, F - 0.05, 0, { rx: i * 1.57 + 0.4 });
  });
  for (const side of both) k.off(1.2, 0.16, 1.4, '#e2483d', 5.6, F + 0.9, side * 1.9);
  k.off(1.8, 0.85, 0.6, IRON, -3.4, F, -1.05);
  for (let i = 0; i < 4; i++)
    k.deco(0.18, 0.18, 0.05, ['#ff5a4a', '#7dffb2', '#ffd23c', '#7dd8ff'][i], -4 + i * 0.4, F + 0.62, -0.73, {
      glow: true,
    });
  k.off(0.5, 1.4, 0.5, '#c9785a', 3.6, F, -1);
  k.box(1.4, 0.3, 0.8, '#8a5f3f', -2.2, 0, 2.2);
  k.lamps.push({ x: -1, y: F + 1.9, z: 0, i: 4 });
});
