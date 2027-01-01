// Splashdown's national parks: sequoias, red rock, a geyser and the mine railroad's trestle. Rough shapes that make the
// land, to be finished with the buildings.
import { C, hash } from '../../../engine/kit.ts';
import { choice, colour, data, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const BARK = '#a0522f';
const BARK2 = '#8a4527';
const BARK3 = '#b8653b';
const RED = ['#c8663c', '#d9854f', '#b85732', '#e6ab78', '#cf7443'];

/**
 * A giant sequoia, its trunk 5 m across. `through` cuts a way through its foot along z, and `deck` puts a ladder up to
 * a lookout round it 10 m up.
 */
piece(
  'Nature and rock',
  'ground',
  'Sequoia',
  { h: num(30, 22, 36), through: yes(false), deck: yes(false) },
  (k, { h, through, deck }) => {
    const low = -1.5;
    if (through) {
      for (const s of [-1, 1]) k.off(1.5, 3.4 - low, 5, BARK, s * 1.9, low, 0);
      k.off(5.3, 3.6, 5, BARK, 0, 3.4, 0);
    } else {
      k.off(5.2, 7 - low, 5, BARK, 0, low, 0);
    }
    // Roots flare out round its foot, and it tapers on the way up.
    for (const [x, z, w, d, t] of [
      [-2.8, 1.2, 1, 1.8, 1.7],
      [2.8, -1, 1, 2, 2.2],
      [-2.8, -1.6, 0.8, 1.2, 1],
      [2.75, 1.7, 0.8, 1, 1.2],
    ])
      k.off(w, t - low, d, BARK2, x, low, z);
    for (const [x, z] of [
      [-1.7, 2.53],
      [0.95, 2.53],
      [-0.9, -2.53],
      [1.8, -2.53],
    ])
      k.deco(0.35, h * 0.2, 0.12, BARK3, x, through && Math.abs(x) < 1.2 ? 3.6 : 0.4, z);
    k.off(4.4, h * 0.36, 4.3, BARK, 0, 7, 0);
    k.off(3.2, h * 0.42, 3.2, BARK3, 0, 7 + h * 0.36, 0);
    for (const [i, c] of ['#2f6b46', '#387a4c', '#477a45', '#549c56'].entries()) {
      const y = h * (0.56 + i * 0.12);
      const w = 10.4 - i * 2;
      const x = 1.1 * (hash(i, h | 0, 3) - 0.5);
      const z = 1.1 * (hash(i, h | 0, 4) - 0.5);
      k.off(w, h * 0.085, w, c, x, y, z, { breeze: 0.05 + i * 0.1 });
      k.deco(w * 0.55, h * 0.05, w * 0.55, '#6aa056', x + w * 0.22 * (i % 2 ? -1 : 1), y + h * 0.085, z + w * 0.18, {
        breeze: 0.1 + i * 0.12,
      });
    }
    if (!deck) return;
    k.box(8.4, 0.3, 8.4, C.wood, 0, 9.7, 0);
    k.ladder(1.5, 4.2, Math.min(0, k.surface(1.5, 4.7)), 10, 's');
    for (const s of [-1, 1]) {
      k.off(0.15, 1, 8.4, C.dark, s * 4.12, 10, 0);
      k.off(8.4, 1, 0.15, C.dark, 0, 10, s === 1 ? 4.12 : -4.12).x1 -= s === 1 ? 3.6 : 0;
    }
    k.off(1.9, 1, 0.15, C.dark, 3.25, 10, 4.12);
  },
);

/** A spire of banded red rock, no two alike: `seed` picks which. */
piece('Nature and rock', 'ground', 'Hoodoo', { h: num(8, 3, 14), seed: num(1, 0, 99, 1) }, (k, { h, seed }) => {
  const n = Math.max(3, Math.round(h / 1.6));
  for (let i = 0; i < n; i++) {
    const cap = i === n - 1;
    const w = (cap ? 1.9 : 2.3 - (1.1 * i) / n) * (0.8 + 0.45 * hash(i, seed, 1));
    const t = h / n;
    k.off(
      w,
      t + (i ? 0 : 1),
      w * (0.85 + 0.3 * hash(i, seed, 2)),
      cap ? '#f0cfa6' : RED[(i + seed) % RED.length],
      0.3 * (hash(i, seed, 3) - 0.5),
      i * t - (i ? 0 : 1),
      0.3 * (hash(i, seed, 4) - 0.5),
    );
  }
});

/** A natural arch of red rock or grey along x, open underneath: `w` across its opening and `h` up to it. */
piece(
  'Landmarks',
  'ground',
  'Rock arch',
  { w: num(12, 6, 20), h: num(8, 4, 12), look: choice('red', 'red', 'grey') },
  (k, { w, h, look }) => {
    const ROCK = look === 'grey' ? ['#8c9096', '#9a9da2', '#7d8189', '#a5a6a6', '#868a86'] : RED;
    for (const s of [-1, 1]) {
      for (let i = 0, n = 5; i < n; i++) {
        const t = h / n;
        const a = 5.2 - i * 0.35 + 1.5 * hash(i, s + 5, 7);
        const lean = i * i * 0.16;
        const x = s * (w / 2 + a / 2 - lean);
        const c = ROCK[(i + (s > 0 ? 1 : 0)) % 5];
        if (i) k.off(a, t, 4.6 - i * 0.3, c, x, i * t, 0);
        else {
          const y = Math.min(-2, k.surface(x, 0, 'point'));
          k.footing(a, t - y, 4.6, c, x, y, 0);
        }
      }
    }
    const l = w + 6.5;
    k.off(l, 1.5, 3.2, ROCK[1], 0, h, 0);
    k.off(l * 0.8, 1.2, 2.9, ROCK[3], 0.4, h + 1.5, 0);
    k.off(l * 0.42, 0.9, 2.5, ROCK[0], 1, h + 2.7, 0);
    for (const s of [-1, 1]) k.off(2.4, 1.1, 3, ROCK[4], s * (w / 2 - 1.6), h - 1.1, 0);
  },
);

/**
 * A geyser on a low cone of its own white stone. It steams, and every eighteen seconds or so throws up thin jets of
 * water, the tallest `h` high. Nothing but the cone stops anybody.
 */
piece('Landmarks', 'ground', 'Geyser', { h: num(14, 4, 24) }, (k, { h }) => {
  for (const [i, w] of [7, 5.2, 3.4].entries())
    k.box(w, 0.45, w * 0.92, i % 2 ? '#e4dcc8' : '#f2ecdf', 0.2 * i, i * 0.45, 0);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + hash(i, 1, 13);
    const r = 1.9 + 1.9 * hash(i, 2, 13);
    k.deco(
      0.7,
      0.25 + 0.3 * hash(i, 3, 13),
      0.6,
      i % 3 ? '#efe8da' : '#d9c9a4',
      0.3 + r * Math.cos(a),
      r > 2.8 ? 0.2 : 0.6,
      r * Math.sin(a),
      { ry: a },
    );
  }
  k.deco(1.5, 0.06, 1.4, '#8fd6ee', 0.4, 1.34, 0);
  k.deco(0.7, 0.1, 0.7, '#e8f8ff', 0.4, 1.36, 0, { breeze: 0.3 });
  // Each jet waits under the ground with its top at the vent, and is lifted out of it.
  for (const [i, [f, x, z, w, lean]] of (
    [
      [1, 0, 0, 0.55, 0],
      [0.82, 0.3, 0.12, 0.34, -0.05],
      [0.7, -0.28, -0.16, 0.36, 0.07],
      [0.55, 0.12, -0.34, 0.26, -0.12],
      [0.45, -0.14, 0.32, 0.26, 0.13],
      [0.34, 0.42, -0.2, 0.2, -0.2],
    ] as const
  ).entries()) {
    const up = h * f;
    const X = 0.4 + x;
    k.moving({ kind: 'rock', x: X, y: 1.3, z, yaw: 0, axis: 'lift', swing: up, rate: 0.35, phase: -0.12 * i }, () => {
      const n = Math.max(3, Math.round(up / 1.3));
      const l = up / n;
      for (let j = 0; j < n; j++) {
        const t = j / n;
        const y = 1.3 - up + j * l;
        const thick = w * (1 - 0.45 * t) * (0.75 + 0.5 * hash(i, j, 21));
        k.deco(
          thick,
          l + 0.25,
          thick,
          (i + j) % 3 ? '#ffffff' : '#cdeefb',
          X - Math.tan(lean) * (j + 0.5) * l + 0.12 * (hash(i, j, 22) - 0.5),
          y,
          z + 0.12 * (hash(i, j, 23) - 0.5),
          { rz: lean, ry: 0.8 * hash(i, j, 24) },
        );
      }
      // It breaks up into drops at its head.
      for (let j = 0; j < 7; j++) {
        const a = hash(i, j, 25) * 6.283;
        const r = 0.2 + 0.9 * hash(i, j, 26);
        const size = 0.12 + 0.2 * hash(i, j, 27);
        k.deco(
          size,
          size * 1.5,
          size,
          j % 2 ? '#e3f6ff' : '#ffffff',
          X - Math.tan(lean) * up + r * Math.cos(a),
          0.9 - up * 0.4 * hash(i, j, 28),
          z + r * Math.sin(a),
          { ry: a },
        );
      }
    });
  }
  k.deco(0.5, 0.2, 0.5, '#fff', 0.4, 1.4, 0, { hide: true, emit: 'spray' });
  for (const [x, z] of [
    [0.4, 0],
    [-0.5, 0.6],
  ])
    k.deco(0.5, 0.2, 0.5, '#fff', x, 1.8, z, { hide: true, emit: 'smoke' });
});
/** Steam off hot water, and nothing else. */
piece('Nature and rock', 'ground', 'Steam', {}, k => {
  k.deco(0.4, 0.1, 0.4, '#fff', 0, 0.2, 0, { hide: true, emit: 'smoke' });
});

/** Railroad track over the ground through `keys`, each an x and a z. */
piece('Getting about', 'ground', 'Railroad', { keys: data() }, (k, v) => {
  const line = v.keys as unknown as [number, number][];
  const y = (x: number, z: number) => k.surface(x, z, 'point');
  for (let i = 1; i < line.length; i++) {
    const [a, b] = line[i - 1];
    const [p, q] = line[i];
    const l = Math.hypot(p - a, q - b) || 1;
    const nx = -(q - b) / l;
    const nz = (p - a) / l;
    const h0 = y(a, b);
    const h1 = y(p, q);
    const ry = Math.atan2(-(q - b), p - a);
    for (const s of [-0.75, 0.75])
      k.deco(
        Math.hypot(l, h1 - h0) + 0.06,
        0.13,
        0.12,
        '#6d7280',
        (a + p) / 2 + nx * s,
        (h0 + h1) / 2 + 0.07,
        (b + q) / 2 + nz * s,
        { ry, rz: Math.atan2(h1 - h0, l) },
      );
    for (const t of [0.25, 0.75])
      k.deco(0.36, 0.09, 2.5, C.dark, a + (p - a) * t, h0 + (h1 - h0) * t, b + (q - b) * t, { ry });
  }
});

/** A timber railroad trestle along x, its deck at 0, 0 and its legs reaching the ground wherever that is. */
piece(
  'Getting about',
  'ground',
  'Canyon trestle',
  { l: num(50, 8, 100, 2), w: num(4.4, 3, 8), c: colour('#8a5b36') },
  (k, { l, w, c }) => {
    k.box(l, 0.4, w, c, 0, -0.4, 0);
    for (const s of [-1, 1]) {
      k.off(l, 0.3, 0.25, C.dark, 0, 0.7, s * (w / 2 - 0.12));
      k.deco(l, 0.14, 0.12, '#6d7280', 0, 0, s * 0.75);
    }
    for (let x = -l / 2 + 0.6; x < l / 2; x += 1.2) k.deco(0.4, 0.06, 2.6, C.dark, x, 0, 0);
    for (let x = -l / 2 + 3; x < l / 2 - 1; x += 6) {
      const low = Math.min(k.surface(x, -2), k.surface(x, 2));
      for (const s of [-1, 1]) {
        k.off(0.4, 0.7, 0.2, C.dark, x, 0, s * (w / 2 - 0.12));
        if (low < -1.5) k.off(0.5, -0.4 - low, 0.5, c, x, low, s * (w / 2 - 0.4));
      }
      for (let y = -3.4; y > low + 1; y -= 3) {
        k.deco(0.3, 0.35, w, C.dark, x, y, 0);
        if (x + 6 < l / 2 - 1) {
          for (const s of [-1, 1]) k.deco(6, 0.3, 0.25, C.dark, x + 3, y, s * (w / 2 - 0.4));
        }
      }
    }
  },
  4,
);
