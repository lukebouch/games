// What throws somebody up into the sky: a cannon, a mushroom and a geyser.
import { type Axis, hash, type Kit } from '../../../../engine/kit.ts';
import { both, word } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { beam, CREAM, disc, hoop, INK, mast, pennant, SUN } from './timber.ts';

/** Something five-pointed enough, flat against a face that looks along an axis. */
function star(k: Kit, ax: Axis, x: number, y: number, z: number, r: number, c = SUN) {
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3 + Math.PI / 6;
    if (ax === 'x') k.deco(0.05 + i * 0.01, 0.62 * r, 1.9 * r, c, x, y - 0.31 * r, z, { rx: a });
    else k.deco(1.9 * r, 0.62 * r, 0.05 + i * 0.01, c, x, y - 0.31 * r, z, { rz: a });
  }
}

/**
 * A cannon to climb into, which shoots whoever is in it to a spot `x`, `y`, `z` from here. 5 m by 7, pointing south.
 */
piece(
  'Getting about',
  'ground',
  'Circus cannon',
  { x: num(0, -400, 400), y: num(0, -60, 60), z: num(90, -400, 400) },
  (k, { x, y, z }) => {
    const NAVY = '#2a3f8f';
    const RED = '#e2382f';
    // A ring to stand it in, painted like a drum.
    disc(k, 'box', 2.45, 0.3, NAVY, 0, 0, 1.05);
    for (const [w, d] of [
      [4.92, 2.08],
      [2.08, 4.92],
      [3.7, 3.7],
    ]) {
      k.deco(w, 0.08, d, SUN, 0, 0.23, 1.05);
      k.deco(w, 0.07, d, SUN, 0, 0, 1.05);
    }
    disc(k, 'deco', 2.05, 0.03, RED, 0, 0.3, 1.05);
    disc(k, 'deco', 1.75, 0.045, CREAM, 0, 0.3, 1.05);
    // Its carriage: a cheek on each side, wheels, and a tail to stand on.
    for (const side of both) {
      k.off(0.3, 1, 2.6, RED, side * 0.98, 0.3, 1.7);
      k.off(0.3, 0.55, 1.3, RED, side * 0.98, 1.3, 1.95);
      k.deco(0.34, 0.12, 2.7, SUN, side * 0.98, 1.22, 1.7);
      k.deco(0.34, 0.12, 1.4, SUN, side * 0.98, 1.8, 1.95);
      k.deco(0.34, 0.12, 2.7, SUN, side * 0.98, 0.42, 1.7);
      star(k, 'x', side * 1.15, 0.86, 0.75, 0.22);
      // The wheels, gold on red.
      const w = side * 1.56;
      const a0 = 1.42;
      k.off(0.34, 2, 0.9, RED, w, a0 - 1.12, 1.95);
      k.off(0.34, 0.9, 2, RED, w, a0 - 0.45, 1.95);
      hoop(k, 'x', 1.14, 0.4, RED, w, a0, 1.95, 6);
      hoop(k, 'x', 0.92, 0.46, SUN, w, a0, 1.95, 6);
      hoop(k, 'x', 0.8, 0.5, NAVY, w, a0, 1.95, 6);
      for (let i = 0; i < 4; i++)
        k.deco(0.56 - i * 0.01, 0.17, 1.66, CREAM, w, a0 - 0.085, 1.95, { rx: (i * Math.PI) / 4 });
      k.deco(0.7, 0.5, 0.5, SUN, w, a0 - 0.25, 1.95, { rx: Math.PI / 4 });
      k.deco(0.78, 0.26, 0.26, RED, w, a0 - 0.13, 1.95);
      // What the barrel turns on.
      k.deco(0.5, 0.42, 0.42, SUN, side * 1.02, 1.74, 1.95, { rx: Math.PI / 4 });
    }
    k.off(1.7, 0.7, 1.2, NAVY, 0, 0.3, 2.2);
    // Three steps up at the back, onto the tail, in line with the barrel.
    k.box(1.8, 0.4, 2.4, RED, 0, 0, -1.6);
    k.box(1.8, 0.4, 1.8, RED, 0, 0.4, -1.3);
    k.box(1.8, 0.4, 1.4, RED, 0, 0.8, -0.35);
    for (const [i, [y0, z0]] of (
      [
        [0.4, -2.8],
        [0.8, -2.2],
        [1.2, -1.05],
      ] as const
    ).entries()) {
      k.deco(1.86, 0.1, 0.12, SUN, 0, y0 - 0.1, z0);
      k.deco(1.5, 0.03, i > 1 ? 1.3 : 0.5, i > 1 ? NAVY : CREAM, 0, y0, z0 + (i > 1 ? 0.7 : 0.33));
    }
    star(k, 'z', 0, 0.2, -2.82, 0.16);
    for (const side of both) {
      // A way in between two striped poles, with a sign over it.
      mast(k, side * 1.05, 0, -2.75, 3.5);
      pennant(k, side * 1.05, 3.1, -2.75, side, 0, side > 0 ? SUN : RED, 0.62);
      beam(k, [side * 1.05, 1.05, -2.7], [side * 0.98, 1.95, -1], 0.08, 0.1, SUN);
      k.deco(0.1, 1, 0.1, SUN, side * 0.98, 1, -1);
      // Shot for it, though it hardly needs any.
      for (const [i, j, y0] of [
        [0, 0, 0.3],
        [0.46, 0, 0.3],
        [0.23, 0.02, 0.68],
      ]) {
        const r = 0.42;
        k.deco(r, r, r, y0 > 0.4 ? SUN : INK, side * 1.75, y0, 0.15 + i, { ry: 0.3 + j });
      }
    }
    k.deco(2.5, 0.85, 0.14, SUN, 0, 2.62, -2.75);
    k.deco(2.3, 0.65, 0.2, RED, 0, 2.72, -2.75);
    for (const side of both) word(k, 'BOOM', 0, 2.98, -2.75 + side * 0.12, 0.1, CREAM, side);
    k.mark('cannon', 0, 1.2, 0, { to: [x, y, z] });
  },
);

const CAPS = ['red', 'gold', 'violet', 'teal'] as const;

/** A mushroom that throws whoever lands on it `up` metres into the air. 5 m across. */
piece(
  'Getting about',
  'ground',
  'Bounce mushroom',
  { up: num(9, 3, 30, 0.5), seed: num(1, 0, 99, 1) },
  (k, { up, seed }) => {
    // The cap is the game's to squash, so here is only what it stands on, and what there is to step up onto and land
    // on.
    const unseen = { hide: true, see: true } as const;
    const rnd = (n: number) => hash(seed, n, 71);
    for (const [r, y0, y1] of [
      [2.3, 0.12, 0.46],
      [1.75, 0.46, 0.8],
      [1.05, 0.8, 1.05],
    ]) {
      for (const [w, d] of [
        [2 * r, 0.84 * r],
        [0.84 * r, 2 * r],
        [1.5 * r, 1.5 * r],
      ])
        k.box(w, y1 - y0, d, '#fff', 0, y0, 0, unseen);
    }
    disc(k, 'deco', 0.8, 0.4, '#f6e9cf', 0, 0, 0);
    disc(k, 'deco', 1.02, 0.14, '#e9d6b4', 0, 0, 0);
    disc(k, 'deco', 1.98, 0.05, '#f1dcc0', 0, 0.4, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 8;
      k.deco(3.7, 0.12, 0.06, '#d9bd98', 0, 0.3, 0, { ry: a });
    }
    // Moss, and its young ones round about.
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7 + rnd(i);
      const r = 1.9 + 0.5 * rnd(i + 20);
      k.deco(
        0.5 + 0.3 * rnd(i + 40),
        0.1 + 0.08 * rnd(i + 50),
        0.5,
        i % 3 ? '#5fae4c' : '#7cc45a',
        r * Math.cos(a),
        0,
        r * Math.sin(a),
        { ry: a },
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.5 + rnd(i + 60);
      const x = 2.15 * Math.cos(a);
      const z = 2.15 * Math.sin(a);
      const s = 0.55 + 0.45 * rnd(i + 70);
      const c = ['#e8412f', '#f2a531', '#9a55c8', '#1fae9f'][seed % 4];
      k.deco(0.16 * s, 0.34 * s, 0.16 * s, '#f6e9cf', x, 0, z);
      k.deco(0.56 * s, 0.18 * s, 0.56 * s, c, x, 0.3 * s, z, { ry: a });
      k.deco(0.36 * s, 0.12 * s, 0.36 * s, c, x, 0.47 * s, z, { ry: a });
      k.deco(0.12 * s, 0.05 * s, 0.12 * s, CREAM, x, 0.58 * s, z);
    }
    k.mark('bounce', 0, 1.05, 0, { n: up, is: CAPS[seed % 4] });
  },
);

/**
 * A geyser that goes off now and then and takes whoever stands on it `up` metres into the air, high enough to open
 * their parachute again. 6 m across.
 */
piece('Nature and rock', 'ground', 'Launch geyser', { up: num(50, 10, 90, 1) }, (k, { up }) => {
  // Terraces of whatever comes up with the water, hot colours at the cold edge.
  for (const [r, y0, h, c] of [
    [3, -0.6, 0.9, '#c9622e'],
    [2.62, 0.3, 0.06, '#e58a35'],
    [2.35, 0.3, 0.32, '#f0b445'],
    [1.98, 0.62, 0.05, '#dcd07a'],
    [1.75, 0.62, 0.3, '#f4ecd6'],
  ] as const)
    disc(k, r === 2.62 || r === 1.98 ? 'deco' : 'box', r, h, c, 0, y0, 0);
  // The pool on top is brim full.
  disc(k, 'deco', 1.45, 0.03, '#58c7a8', 0, 0.92, 0);
  disc(k, 'deco', 1.2, 0.045, '#2fb3cf', 0, 0.92, 0);
  disc(k, 'deco', 0.72, 0.06, '#1c7fc0', 0, 0.92, 0);
  disc(k, 'deco', 0.34, 0.075, '#125a96', 0, 0.92, 0);
  for (let i = 0; i < 12; i++) {
    const a = i * 0.524 + 0.3 * hash(i, 1, 41);
    const r = 1.62 + 0.12 * hash(i, 2, 41);
    const s = 0.26 + 0.3 * hash(i, 3, 41);
    k.deco(s, 0.1 + 0.16 * hash(i, 4, 41), s, i % 3 ? '#fffaf0' : '#e8dcc0', r * Math.cos(a), 0.9, r * Math.sin(a), {
      ry: a,
    });
  }
  // Runnels down over the edges, and stains where they go.
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.4 * hash(i, 5, 41);
    const c = ['#58c7a8', '#e58a35', '#f0b445'][i % 3];
    for (const [r, y] of [
      [1.9, 0.67],
      [2.55, 0.36],
    ])
      k.deco(0.5, 0.03, 0.16 + 0.14 * hash(i, 6, 41), c, r * Math.cos(a), y, r * Math.sin(a), { ry: -a });
  }
  for (let i = 0; i < 10; i++) {
    const a = i * 0.63 + 0.5 * hash(i, 7, 41);
    const r = 2.95 + 0.2 * hash(i, 8, 41);
    const s = 0.3 + 0.3 * hash(i, 9, 41);
    k.deco(
      s,
      0.12 + 0.2 * hash(i, 10, 41),
      s * 0.8,
      i % 2 ? '#b5522a' : '#dba35a',
      r * Math.cos(a),
      0,
      r * Math.sin(a),
      { ry: a },
    );
  }
  k.deco(0.5, 0.2, 0.5, '#fff', 0, 1.1, 0, { hide: true, emit: 'smoke' });
  k.mark('geyser', 0, 0.92, 0, { n: up });
});
