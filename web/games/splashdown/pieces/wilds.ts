// Splashdown's woods, fields and hiding places: trees with a season of their own, thickets to walk into and hide in,
// mazes, hollow logs and rocks to squeeze between.
import { C, type Kit, hash } from '../../../engine/kit.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { choice, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';
import { support } from './supports.ts';

const TAU = Math.PI * 2;
const pick = <T>(l: readonly T[], r: number) => l[Math.floor(r * l.length) % l.length];
const MOSS = ['#6f9a45', '#7fae4e', '#5f8a3f'];
const ROCK = ['#8c909a', '#9ba0a8', '#7c818c', '#a9adb2'];
/** Crowns of leaves, each a middle, a size and a height, the first dark and the last in the light. */
const crowns = (
  k: Kit,
  l: readonly (readonly [x: number, y: number, z: number, w: number, h: number, d: number, c: string])[],
) => {
  for (const [i, [x, y, z, w, h, d, c]] of l.entries())
    k.off(w, h, d, c, x, y, z, {
      breeze: 0.12 + (0.6 * i) / l.length,
      ...(i === l.length - 1 ? { emit: 'leaves' as const } : {}),
    });
};

/** A slim white birch, sometimes with a twin leaning off it. */
piece(
  'Nature and rock',
  'ground',
  'Birch',
  { h: num(9, 6, 13), seed: num(1, 0, 99, 1), gold: yes(false) },
  (k, { h, seed, gold }) => {
    const cs = gold ? ['#e0a92e', '#f2c53f', '#ffdb66'] : ['#7fb84a', '#97cc58', '#b4de72'];
    const r = (n: number) => hash(seed, n, 61);
    const trunk = (x: number, z: number, t: number, w: number, lean: number) => {
      support(k, w, t, w, '#f1ece0', x, z);
      for (let y = 0.4, i = 0; y < t - 0.5; y += 0.55 + 0.5 * r(i + 20), i++) {
        const s = r(i + 40) < 0.5 ? -1 : 1;
        if (i % 2) k.deco(w * 0.7, 0.07, 0.03, '#3a3632', x, y, z + s * (w / 2 + 0.01));
        else k.deco(0.03, 0.07, w * 0.7, '#3a3632', x + s * (w / 2 + 0.01), y, z);
      }
      for (const s of both) k.deco(0.1, 1.5, 0.1, '#ddd6c6', x + s * 0.45, t * 0.62, z + lean * 0.3, { rz: -s * 0.75 });
    };
    trunk(0, 0, h * 0.78, 0.36, 0);
    if (seed % 3 === 0) trunk(0.85, 0.35, h * 0.6, 0.28, 1);
    crowns(k, [
      [0.2 * r(1), h * 0.42, 0, 2.6, h * 0.18, 2.4, cs[0]],
      [-0.25, h * 0.58, 0.2 * r(2), 2.1, h * 0.17, 2.2, cs[1]],
      [0.2, h * 0.74, -0.1, 1.5, h * 0.14, 1.4, cs[1]],
      [0, h * 0.87, 0, 0.9, h * 0.12, 0.9, cs[2]],
    ]);
    if (seed % 3 === 0) k.off(1.7, h * 0.18, 1.6, cs[0], 1.2, h * 0.5, 0.6, { breeze: 0.3 });
    for (const s of both) k.deco(1.2, 0.5, 1.1, cs[2], s * 0.9, h * (0.5 + 0.09 * s), s * 0.8, { breeze: 0.4 });
  },
);

/** A broad maple in autumn colours, with its own leaves lying round it. */
piece(
  'Nature and rock',
  'ground',
  'Maple',
  { k: num(1.4, 0.8, 2.4), c: choice('red', 'red', 'orange', 'gold', 'green'), seed: num(1, 0, 99, 1) },
  (k, { k: n, c, seed }) => {
    const cs = {
      red: ['#b5342a', '#d3472f', '#e9683f'],
      orange: ['#cf6420', '#e5822c', '#f7a243'],
      gold: ['#d39a22', '#ebb734', '#ffd65c'],
      green: ['#3f8a45', '#55a14c', '#74bb58'],
    }[c];
    const r = (i: number) => hash(seed, i, 67) - 0.5;
    k.footing(0.7 * n, 2.6 * n, 0.65 * n, '#6d4a34', 0, 0, 0);
    for (const s of both) {
      k.deco(0.26 * n, 1.7 * n, 0.26 * n, '#6d4a34', s * 0.62 * n, 1.7 * n, s * 0.15 * n, { rz: -s * 0.8 });
      k.deco(0.5 * n, 0.4, 0.9 * n, '#5c3e2c', s * 0.35 * n, -0.05, s * 0.2 * n, { ry: s * 0.5 });
    }
    crowns(k, [
      [0, 2.3 * n, 0, 3.6 * n, 1.2 * n, 3.4 * n, cs[0]],
      [1.1 * n * (0.6 + r(1)), 3 * n, 0.7 * n * r(2), 2.4 * n, 1.2 * n, 2.6 * n, cs[1]],
      [-1 * n, 3.1 * n, -0.4 * n + r(3), 2.2 * n, 1.1 * n, 2.2 * n, cs[1]],
      [0.1 * n, 3.9 * n, 0.1 * n, 2.3 * n, 1 * n, 2.1 * n, cs[1]],
      [0.2 * n * r(4), 4.8 * n, 0, 1.2 * n, 0.7 * n, 1.2 * n, cs[2]],
    ]);
    for (const s of both)
      k.deco(1.3 * n, 0.5 * n, 1.2 * n, cs[2], s * 1.05 * n, (3.75 + 0.2 * s) * n, -s * 0.8 * n, { breeze: 0.5 });
    for (let i = 0; i < 9; i++) {
      const a = i * 0.72 + r(i + 9);
      const d = (0.7 + 1.3 * hash(i, seed, 69)) * n;
      k.deco(
        0.5 + 0.5 * hash(i, seed, 70),
        0.05,
        0.4,
        cs[i % 3],
        d * Math.cos(a),
        k.surface(d * Math.cos(a), d * Math.sin(a), 'point') - 0.0035 * (i + 1),
        d * Math.sin(a),
        { ry: a },
      );
    }
  },
);

/** A willow whose branches hang to the ground, with room to stand unseen inside. */
piece('Nature and rock', 'ground', 'Willow', { k: num(1, 0.8, 1.5), seed: num(1, 0, 99, 1) }, (k, { k: n, seed }) => {
  k.footing(0.8 * n, 4 * n, 0.75 * n, '#6b5136', 0, 0, 0);
  for (const s of both) k.deco(0.3, 2 * n, 0.3, '#6b5136', s * 0.8 * n, 3 * n, 0, { rz: -s * 0.9 });
  k.off(5 * n, 1.1 * n, 4.8 * n, '#6f9f3c', 0, 3.9 * n, 0, { breeze: 0.15 });
  k.off(3.6 * n, 0.9 * n, 3.4 * n, '#86b548', 0.2, 5 * n, -0.1, { breeze: 0.3 });
  k.off(1.8 * n, 0.6 * n, 1.9 * n, '#a0c95a', 0, 5.9 * n, 0, { breeze: 0.5, emit: 'leaves' });
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const R = (2.45 + 0.25 * hash(i, seed, 71)) * n;
    const foot = 0.25 + 1.3 * hash(i, seed, 72) ** 2;
    const x = R * Math.cos(a);
    const z = R * Math.sin(a) * 0.96;
    k.veil(0.55, 4.2 * n - foot, 0.4, pick(['#7dae45', '#8fbe52', '#6f9f3c'], hash(i, seed, 73)), x, foot, z, {
      ry: -a + Math.PI / 2,
      breeze: [0.8, 0.1],
    });
  }
});

/** A dead tree, bleached and broken off, with a hole for an owl. */
piece('Nature and rock', 'ground', 'Snag', { h: num(7, 4, 12), seed: num(1, 0, 99, 1) }, (k, { h, seed }) => {
  const c = '#a79a88';
  const c2 = '#8b7f70';
  k.footing(0.75, h * 0.6, 0.7, c, 0, 0, 0);
  k.off(0.5, h * 0.4, 0.5, c2, 0.05, h * 0.6, 0);
  k.deco(0.18, 0.7, 0.2, c, 0.18, h - 0.1, 0, { rz: -0.2 });
  k.deco(0.14, 0.45, 0.16, c2, -0.12, h - 0.1, 0.08);
  k.deco(0.28, 0.4, 0.05, '#2b2420', 0, h * 0.5, 0.36);
  for (let i = 0; i < 5; i++) {
    const a = hash(i, seed, 75) * TAU;
    const y = h * (0.38 + 0.12 * i);
    const l = 1.7 - 0.2 * i;
    k.deco(0.15, l, 0.15, i % 2 ? c : c2, Math.cos(a) * l * 0.4, y, Math.sin(a) * l * 0.4, { ry: -a, rz: -0.95 });
  }
  for (let i = 0; i < 3; i++) k.deco(0.3, 0.09, 0.26, '#d98c4a', i % 2 ? 0.36 : -0.36, 0.7 + i * 0.35, 0.1);
});

/** What is left of a felled tree, wide enough to duck behind or stand on. */
piece('Nature and rock', 'ground', 'Stump', { k: num(1, 0.6, 2.2) }, (k, { k: n }) => {
  k.footing(1.3 * n, 0.95, 1.25 * n, '#7a5138', 0, 0, 0);
  k.deco(1.12 * n, 0.03, 1.07 * n, '#d9b07a', 0, 0.94, 0);
  k.deco(0.7 * n, 0.03, 0.66 * n, '#c4965e', 0, 0.955, 0);
  k.deco(0.3 * n, 0.03, 0.28 * n, '#e4c08c', 0, 0.97, 0);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.3;
    k.deco(0.9 * n, 0.34, 0.34, '#6b452f', 0.72 * n * Math.cos(a), -0.06, 0.72 * n * Math.sin(a), { ry: -a, rz: 0.2 });
  }
  k.deco(0.6 * n, 0.12, 0.5 * n, MOSS[0], -0.35 * n, 0.9, 0.35 * n);
  for (let i = 0; i < 3; i++) k.deco(0.26, 0.08, 0.22, '#e8b06a', 0.66 * n, 0.25 + i * 0.22, 0.1 * i);
});

// ---- Thickets. Nothing here stops a player or paint, but it hides whoever is in it from robots too.
const LOOKS = {
  bramble: { h: 1.75, leaf: ['#3d7f3c', '#4c9246', '#35703a', '#5aa24c'], bits: ['#7a2a52', '#c23a4e'] },
  laurel: { h: 2.2, leaf: ['#2f7044', '#3c8450', '#28623c', '#4a955a'], bits: ['#f28fb8', '#ffc2da'] },
  hazel: { h: 2.1, leaf: ['#7a9a3a', '#8fae45', '#6b8a35', '#a6c152'], bits: ['#d9a441', '#e0c060'] },
  autumn: { h: 1.9, leaf: ['#c8622a', '#d98032', '#b34a2a', '#e6a13e'], bits: ['#8f2f2a', '#ffd23c'] },
  sage: { h: 1.5, leaf: ['#9aa878', '#aab787', '#8a9a6c', '#b9c497'], bits: ['#e9d07a', '#d7b35c'] },
  juniper: { h: 2, leaf: ['#4f7a5e', '#5f8c6c', '#456c54', '#71a07c'], bits: ['#5b79c9', '#8fa8e0'] },
  sea: { h: 1.6, leaf: ['#8fae78', '#a3bf88', '#7d9c6a', '#b7cf9b'], bits: ['#ff9ab4', '#fff0f4'] },
} as const;

/** Shrubs to walk into and disappear, `w` by `d`. */
piece(
  'Nature and rock',
  'ground',
  'Thicket',
  {
    look: choice('bramble', 'bramble', 'laurel', 'hazel', 'autumn', 'sage', 'juniper', 'sea'),
    w: num(3, 1.6, 8),
    d: num(2.4, 1.6, 6),
    seed: num(1, 0, 99, 1),
  },
  (k, { look, w, d, seed }) => {
    const { h, leaf, bits } = LOOKS[look];
    const nx = Math.max(1, Math.round(w / 1.5));
    const nz = Math.max(1, Math.round(d / 1.5));
    let n = 0;
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const r = (s: number) => hash(i + seed * 7, j, s);
        const x = ((i + 0.5) * w) / nx - w / 2 + 0.4 * (r(81) - 0.5);
        const z = ((j + 0.5) * d) / nz - d / 2 + 0.4 * (r(82) - 0.5);
        const g = k.surface(x, z, 'point');
        const t = h * (0.78 + 0.4 * r(83));
        const a = r(84) * 1.5;
        const s = 1.55 + 0.4 * r(85);
        k.veil(s, t * 0.66, s, leaf[n++ % 3], x, g - 0.1, z, { ry: a, breeze: [0, 0.25] });
        const cx = x + 0.3 * (r(86) - 0.5);
        const cz = z + 0.3 * (r(87) - 0.5);
        k.veil(s * 0.72, t * 0.42, s * 0.72, leaf[(n + 1) % 4], cx, g + t * 0.58, cz, {
          ry: a + 0.5,
          breeze: [0.25, 0.5],
        });
        for (let b = 0; b < 4; b++) {
          const q = r(88 + b) * TAU;
          const y = t * (0.25 + 0.6 * r(92 + b));
          // Put berries on the face of whichever tier they grow from, including the offset of the crown.
          const upper = y >= t * 0.58;
          const angle = q + a + (upper ? 0.5 : 0);
          const radius = (s * (upper ? 0.36 : 0.5)) / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle)));
          k.deco(
            0.2,
            0.18,
            0.2,
            bits[b % 2],
            (upper ? cx : x) + radius * Math.cos(q),
            g + y,
            (upper ? cz : z) + radius * Math.sin(q),
            { ry: q, breeze: upper ? 0.35 : 0.18 },
          );
        }
        k.deco(s * 0.42, 0.22, s * 0.42, leaf[3], x, g + t * 0.98, z, { ry: a + 0.2, breeze: 0.5 });
      }
    }
  },
);

/** Bracken over your head, on arching stems. */
piece('Nature and rock', 'ground', 'Bracken', { k: num(1, 0.6, 1.6), seed: num(1, 0, 99, 1) }, (k, { k: n, seed }) => {
  const g = k.surface(0, 0, 'point');
  k.veil(1.3 * n, 0.75 * n, 1.3 * n, '#3c7a3e', 0, g - 0.1, 0, { ry: 0.6 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + hash(i, seed, 95);
    const l = n * (1.25 + 0.4 * hash(i, seed, 96));
    const c = pick(['#4f9a47', '#62ad52', '#458c43'], hash(i, seed, 97));
    const x = Math.cos(a);
    const z = Math.sin(a);
    k.veil(l, 0.07, 0.5 * n, c, x * l * 0.36, g + 0.75 * n, z * l * 0.36, { ry: -a, rz: 0.85, breeze: 0.3 });
    k.veil(l * 0.75, 0.06, 0.42 * n, c, x * l * 0.98, g + 1.12 * n, z * l * 0.98, { ry: -a, rz: -0.35, breeze: 0.5 });
  }
});

/** A stand of tall stalks, `w` by `d`: reeds and bulrushes by the water, dry grass on the plateau, bamboo, or corn. */
export const stalks = (
  k: Kit,
  look: 'reeds' | 'straw' | 'bamboo' | 'corn',
  cells: Iterable<[x: number, z: number]>,
  seed: number,
) => {
  // Robots see no farther into it than people do, without so many stalks.
  for (const [x, z] of cells) {
    const h = { corn: 2.1, reeds: 1.8, bamboo: 2.2, straw: 1.4 }[look];
    k.veil(0.62, h, 0.62, '#7fa53a', x, k.surface(x, z, 'point'), z, { hide: true });
  }
  for (const [x0, z0] of cells) {
    for (let i = 0; i < 2; i++) {
      const X = Math.round(x0 * 2);
      const Z = Math.round(z0 * 2);
      const r = (s: number) => hash(X + i * 531, Z + seed * 3, s);
      const x = x0 + 0.5 * (i - 0.5) + 0.25 * (r(101) - 0.5);
      const z = z0 + 0.7 * (r(102) - 0.5);
      const g = k.surface(x, z, 'point');
      const a = r(103) * 3;
      if (look === 'corn') {
        const h = 2 + 0.55 * r(104);
        k.veil(0.17, h, 0.17, pick(['#7fa53a', '#8fb644', '#719634'], r(105)), x, g, z, { ry: a, breeze: [0, 0.3] });
        for (let j = 0; j < 4; j++) {
          const b = a + j * 1.57 + r(111 + j);
          const s = 0.42;
          k.veil(
            0.95,
            0.05,
            0.2,
            pick(['#9cc24e', '#86ac3e', '#a9cf5c'], r(115 + j)),
            x + s * Math.cos(b),
            g + h * (0.24 + 0.19 * j),
            z + s * Math.sin(b),
            { ry: -b, rz: 0.55 - 0.28 * r(119 + j), breeze: 0.3 },
          );
        }
        k.veil(0.12, 0.4, 0.12, '#e8cf7a', x, g + h, z, { breeze: 0.4 });
        if (r(106) < 0.6) k.veil(0.16, 0.4, 0.16, '#ffd23c', x + 0.18, g + h * 0.5, z + 0.1, { rz: -0.3 });
      } else if (look === 'reeds') {
        const h = 1.7 + 0.7 * r(104);
        for (let j = 0; j < 4; j++) {
          const xx = x + 0.42 * (r(121 + j) - 0.5);
          const zz = z + 0.5 * (r(125 + j) - 0.5);
          k.veil(
            0.17,
            h * (1 - 0.13 * j),
            0.05,
            pick(['#7f9f4a', '#92b255', '#6d8c40', '#a3c062'], r(105 + j)),
            xx,
            k.surface(xx, zz, 'point') - 0.3,
            zz,
            { ry: a + j, rz: 0.3 * (r(107 + j) - 0.5), breeze: [0, 0.8] },
          );
        }
        if (r(109) < 0.45) {
          const base = k.surface(x, z + 0.15, 'point');
          k.veil(0.05, h + 0.2, 0.05, '#7f8f4a', x, base - 0.3, z + 0.15, { breeze: [0, 0.8] });
          k.veil(0.15, 0.42, 0.15, '#7a4a2a', x, base + h - 0.25, z + 0.15, { breeze: 0.8 });
        }
      } else if (look === 'bamboo') {
        const h = 5 + 2.5 * r(104);
        k.veil(0.17, h, 0.17, pick(['#8fb04a', '#a4c25a', '#7a9c3e'], r(105)), x, g - 0.1, z, { breeze: [0, 0.8] });
        for (let j = 0; j < 2; j++)
          k.veil(
            1.3,
            0.55,
            1,
            pick(['#5f9a42', '#74ae4c', '#86bf58'], r(106 + j)),
            x + 0.4 * (r(108 + j) - 0.5),
            g + h * (0.62 + 0.28 * j),
            z,
            { ry: a + j, rz: 0.2, breeze: 0.8 },
          );
        if (r(110) < 0.5) k.veil(0.9, 1.1, 0.7, '#6aa446', x, g - 0.1, z, { ry: a, breeze: [0, 0.4] });
      } else {
        const h = 1.3 + 0.5 * r(104);
        for (let j = 0; j < 5; j++) {
          const xx = x + 0.5 * (r(121 + j) - 0.5);
          const zz = z + 0.6 * (r(126 + j) - 0.5);
          k.veil(
            0.15,
            h * (1 - 0.12 * j),
            0.05,
            pick(['#d9bd6b', '#c8a654', '#e7d08a', '#b8944a'], r(105 + j)),
            xx,
            k.surface(xx, zz, 'point') - 0.18,
            zz,
            { ry: a + j * 1.3, rz: 0.36 * (r(107 + j) - 0.5), breeze: [0, 0.9] },
          );
        }
      }
    }
  }
};

piece(
  'Nature and rock',
  'ground',
  'Tall stalks',
  {
    look: choice('reeds', 'reeds', 'straw', 'bamboo', 'corn'),
    w: num(4, 1, 16, 0.5),
    d: num(3, 1, 16, 0.5),
    seed: num(1, 0, 99, 1),
  },
  (k, { look, w, d, seed }) => {
    const cells: [number, number][] = [];
    const e = look === 'bamboo' ? 1.25 : 1;
    for (let x = -w / 2 + 0.5; x < w / 2; x += e) {
      for (let z = -d / 2 + 0.5; z < d / 2; z += e) {
        if (hash(Math.round(x * 2), Math.round(z * 2) + seed, 111) > 0.16 + 0.3 * (Math.hypot(x / w, z / d) * 2) ** 4)
          cells.push([x, z]);
      }
    }
    stalks(k, look, cells, seed);
  },
);

// ---- Mazes
/**
 * Rooms `nx` by `nz` all joined up, with more than one way round: which walls stand, `v` those to the east of each room
 * and `h` those to the south.
 */
export function labyrinth(nx: number, nz: number, seed: number, open = 0.18) {
  const v = new Set<number>();
  const h = new Set<number>();
  const seen = new Set([0]);
  const path = [0];
  let s = seed;
  const roll = () => hash(s++, seed, 113);
  for (let i = 0; i < nx * nz; i++) {
    if (i % nx < nx - 1) v.add(i);
    if (i < nx * (nz - 1)) h.add(i);
  }
  while (path.length) {
    const c = path[path.length - 1];
    const x = c % nx;
    const to = [x ? c - 1 : -1, x < nx - 1 ? c + 1 : -1, c - nx, c + nx].filter(
      n => n >= 0 && n < nx * nz && !seen.has(n),
    );
    if (!to.length) {
      path.pop();
      continue;
    }
    const n = pick(to, roll());
    const a = Math.min(c, n);
    (Math.abs(n - c) === 1 ? v : h).delete(a);
    seen.add(n);
    path.push(n);
  }
  for (const w of [v, h]) {
    for (const i of [...w]) {
      if (roll() < open) w.delete(i);
    }
  }
  return { v, h };
}

/** Hedges over your head with a rose garden in the middle, 23 m each way. A way in on every side. */
piece('Landmarks', 'ground', 'Hedge maze', { seed: num(7, 0, 99, 1) }, (k, { seed }) => {
  const N = 7;
  const P = 3.2;
  const H = 2.5;
  const at = (i: number) => (i - N / 2) * P;
  const { v, h } = labyrinth(N, N, seed);
  const leaf = ['#3f9148', '#459a4e', '#378544'];
  const mid = (i: number) => i > 1 && i < 5;
  const run = (ax: 'x' | 'z', u: number, a: number, b: number) => {
    const l = b - a + 0.9;
    const m = (a + b) / 2;
    const along = ax === 'x';
    const c = pick(leaf, hash(Math.round(u * 5), Math.round(m * 5), seed));
    k.off(along ? l : 0.9, H, along ? 0.9 : l, c, along ? m : u, 0, along ? u : m);
    k.deco(along ? l + 0.06 : 1, 0.22, along ? 1 : l + 0.06, '#5fb158', along ? m : u, H - 0.12, along ? u : m);
    for (let e = a, i = 0; e < b; e += 1.1, i++) {
      const s = i % 2 ? 1 : -1;
      const y = 0.4 + 1.6 * hash(i, Math.round(u * 3), 115);
      k.deco(
        along ? 0.5 : 0.1,
        0.4,
        along ? 0.1 : 0.5,
        hash(i, Math.round(m), 116) < 0.12 ? '#ff8fb0' : '#5aa953',
        along ? e : u + s * 0.46,
        y,
        along ? u + s * 0.46 : e,
      );
    }
  };
  // Walls joined up into as few hedges as will do. The four middle rooms are one, round the fountain.
  const wall = (ax: 'x' | 'z', line: number, on: (i: number) => boolean) => {
    for (let i = 0; i < N; i++) {
      if (on(i)) {
        let j = i;
        while (j + 1 < N && on(j + 1)) j++;
        run(ax, at(line), at(i), at(j + 1));
        i = j;
      }
    }
  };
  for (let l = 1; l < N; l++) {
    wall('z', l, i => v.has(i * N + l - 1) && !(mid(i) && l > 2 && l < 5));
    wall('x', l, i => h.has((l - 1) * N + i) && !(mid(i) && l > 2 && l < 5));
  }
  for (const l of [0, N]) {
    wall('z', l, i => i !== (l ? 2 : 4));
    wall('x', l, i => i !== (l ? 3 : 1));
  }
  k.box(3.2, 0.3, 3.2, '#d9d2c4', 0, 0, 0);
  k.off(1.9, 0.75, 1.9, '#e9e3d5', 0, 0.3, 0);
  k.deco(1.5, 0.05, 1.5, '#6fd3e0', 0, 1.02, 0);
  k.off(0.5, 1.6, 0.5, '#e9e3d5', 0, 0.3, 0);
  k.deco(1.1, 0.16, 1.1, '#d9d2c4', 0, 1.9, 0);
  k.deco(0.26, 0.5, 0.26, '#cdeefb', 0, 2.05, 0, { emit: 'spray' });
  for (const i of both) {
    for (const j of both) {
      k.off(0.8, 0.6, 0.8, '#c9785a', i * 3.3, 0, j * 3.3);
      k.off(0.9, 0.8, 0.9, '#4c9a48', i * 3.3, 0.6, j * 3.3, { breeze: 0.1 });
      for (let e = 0; e < 4; e++)
        k.deco(
          0.26,
          0.22,
          0.26,
          ['#f0503c', '#ff8fb0', '#fff3f7'][(e + i + 1) % 3],
          i * 3.3 + 0.4 * Math.cos(e * 1.6),
          1.15 + 0.07 * e,
          j * 3.3 + 0.4 * Math.sin(e * 1.6),
        );
    }
  }
});

/** How far it is from one lane of the maze to the next. Half of that is the lane and half the corn beside it. */
const PITCH = 4;
/** A maze of corn, `nx` lanes by `nz`: `v` and `h` are the walls that stand between them. */
type Maze = ReturnType<typeof labyrinth> & { nx: number; nz: number; wide: number; deep: number };

/** Whether corn stands at a spot, measured from the corner. There are ways in on all four sides. */
function stands({ nx, nz, v, h, wide, deep }: Maze, x: number, z: number) {
  const i = Math.floor((x - 2) / PITCH);
  const j = Math.floor((z - 2) / PITCH);
  const inX = x < 2 ? -1 : (x - 2) % PITCH;
  const inZ = z < 2 ? -1 : (z - 2) % PITCH;
  if (Math.hypot(x - wide / 2, z - deep / 2) < 4.6) return false;
  if ((i < 0 || i >= nx) && (j < 0 || j >= nz)) return true;
  if (x < 2) return !(j === Math.floor(nz / 2) && inZ >= 0 && inZ < 2);
  if (z < 2) return !(i === Math.floor(nx / 3) && inX >= 0 && inX < 2);
  if (inX >= 2 && inZ >= 2) return true;
  if (inX >= 2) return i === nx - 1 ? j !== Math.floor(nz / 3) : v.has(j * nx + i);
  if (inZ >= 2) return j === nz - 1 ? i !== Math.floor((nx * 2) / 3) : h.has(j * nx + i);
  return false;
}

/** Tall corn, `w` by `d`, with a maze trodden through it and a circle flattened in the middle. */
piece(
  'Nature and rock',
  'ground',
  'Corn maze',
  { nx: num(8, 4, 12, 1), nz: num(7, 4, 12, 1), seed: num(3, 0, 99, 1) },
  (k, { nx, nz, seed }) => {
    const open = labyrinth(nx, nz, seed, 0.12);
    const maze: Maze = { nx, nz, ...open, wide: nx * PITCH + 2, deep: nz * PITCH + 2 };
    const cells: [number, number][] = [];
    for (let x = 0.5; x < maze.wide; x++) {
      for (let z = 0.5; z < maze.deep; z++) {
        if (stands(maze, x, z)) cells.push([x - maze.wide / 2, z - maze.deep / 2]);
      }
    }
    stalks(k, 'corn', cells, seed);
    // What flattened it?
    for (let i = 0; i < 40; i++) {
      const a = i * 0.7;
      const r = 0.5 + 4 * (i / 40);
      const x = r * Math.cos(a);
      const z = r * Math.sin(a);
      k.deco(
        1.5,
        0.06,
        0.3,
        pick(['#d9bd6b', '#c8a654', '#b9a04a'], hash(i, seed, 117)),
        x,
        k.surface(x, z, 'point') - 0.01 * (i % 3),
        z,
        { ry: -a + Math.PI / 2 },
      );
    }
  },
);

/** Rows of tulips, `w` by `d`, a colour to a row. */
piece(
  'Nature and rock',
  'ground',
  'Tulip rows',
  { w: num(14, 4, 24, 1), d: num(9, 3, 24, 1), seed: num(0, 0, 9, 1) },
  (k, { w, d, seed }) => {
    const cs = ['#f0503c', '#ffcf3f', '#ff8fb8', '#ffffff', '#8f5fd0', '#ff9438'];
    for (let z = -d / 2 + 0.6, j = 0; z < d / 2; z += 1.2, j++) {
      for (let x = -w / 2; x < w / 2 - 0.1; x += 2) {
        const c = cs[(j + seed) % cs.length];
        const n = Math.min(2, w / 2 - x);
        const g = k.surface(x + n / 2, z, 'point');
        k.deco(n, 0.34, 0.5, '#4f9a42', x + n / 2, g, z, { breeze: 0.1 });
        for (let i = 0; i < n * 2.5; i++)
          k.deco(
            0.22,
            0.26 + 0.12 * hash(i + Math.round(x), j, 119),
            0.24,
            c,
            x + 0.2 + i * 0.4,
            g + 0.32,
            z + 0.22 * (hash(i, j + Math.round(x), 120) - 0.5),
            { breeze: 0.3 },
          );
      }
    }
  },
);

// ---- Rock and wood to get in, under and on
/** A fallen giant, hollowed out by time, to walk through from end to end. It lies along x. */
piece('Nature and rock', 'ground', 'Hollow log', { l: num(11, 6, 18, 1), seed: num(1, 0, 99, 1) }, (k, { l, seed }) => {
  const c = '#8a5a3c';
  const c2 = '#74492f';
  const y0 = -0.6;
  for (const s of both) {
    k.off(l, 2.45, 0.55, c, 0, y0 + 0.4, s * 1.55);
    k.deco(l - 0.3, 1.5, 0.3, c2, 0, 0.35, s * 1.9);
    k.deco(l, 0.5, 0.4, c2, 0, 1.95, s * 1.4);
  }
  k.box(l, 0.45, 3, c, 0, 2.2, 0);
  k.deco(l, 0.05, 2.3, '#5a3a26', 0, 0.01, 0);
  k.deco(l - 0.6, 0.35, 1.6, c2, 0, 2.55, 0);
  for (const e of both) {
    for (const s of both) {
      k.deco(0.5, 0.8, 0.45, '#c49360', e * (l / 2 + 0.05), 1.2 + 0.5 * s, s * 1.52);
      k.deco(0.7, 0.3, 0.8, '#c49360', e * (l / 2 + 0.02), 2.25, s * 0.8);
    }
  }
  for (let i = 0; i < l * 1.3; i++) {
    const x = (hash(i, seed, 121) - 0.5) * (l - 1);
    const z = 2.4 * (hash(i, seed, 122) - 0.5);
    k.deco(0.9 + hash(i, 1, 123), 0.14, 0.7, pick(MOSS, hash(i, seed, 124)), x, 2.62, z);
    if (i % 3 === 0) k.deco(0.7, 0.1, 0.5, '#e8b06a', x, 0.7 + 0.8 * hash(i, 2, 125), (i % 2 ? 1 : -1) * 2.1);
  }
  // A broken limb at one end makes a way up on top.
  const x = -l / 2 + 1.3;
  k.box(1.1, 0.6, 1.1, c2, x, -0.05, 2.5);
  k.box(1, 1.1, 1, c, x + 1, -0.05, 2.4);
  k.box(1, 1.6, 0.8, c2, x + 2, -0.05, 2.35);
  k.box(0.9, 2.15, 0.8, c, x + 2.95, -0.05, 2.3);
});

/** Mushrooms taller than you are, with the smallest to jump up on. */
piece(
  'Nature and rock',
  'ground',
  'Giant mushrooms',
  { c: choice('red', 'red', 'blue', 'gold'), h: num(4, 2.5, 7), seed: num(1, 0, 99, 1) },
  (k, { c, h, seed }) => {
    const [cap, cap2, spot] = {
      red: ['#d8432e', '#ea5b40', '#fff3e0'],
      blue: ['#3f6fc9', '#5b8fe4', '#dff3ff'],
      gold: ['#d99a2e', '#efb646', '#fff3cf'],
    }[c];
    const one = (x: number, z: number, h: number, w: number, stand: boolean) => {
      const g = k.surface(x, z);
      const t = w * 0.24;
      const put = stand ? 'box' : 'off';
      k.off(t, h + 1, t, '#f3e8d2', x, g - 1, z);
      k.deco(t * 1.5, 0.4, t * 1.5, '#e6d6b8', x, g - 0.05, z);
      k.deco(t * 1.7, 0.16, t * 1.7, '#fff7e8', x, g + h * 0.7, z);
      k.deco(w * 0.8, 0.14, w * 0.8, '#ecd9b6', x, g + h - 0.12, z);
      k[put](w, w * 0.2, w, cap, x, g + h, z);
      k[put](w * 0.76, w * 0.16, w * 0.76, cap2, x, g + h + w * 0.2, z);
      if (!stand) k.off(w * 0.4, w * 0.1, w * 0.4, cap2, x, g + h + w * 0.36, z);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + seed;
        const r = i % 2 ? 0.43 : 0.3;
        k.deco(
          w * 0.13,
          0.07,
          w * 0.13,
          spot,
          x + w * r * Math.cos(a),
          g + h + w * (i % 2 ? 0.2 : 0.36) - 0.02,
          z + w * r * Math.sin(a),
        );
      }
      if (h > 3) k.lamps.push({ x, y: g + h - 0.4, z, i: 3, night: true });
    };
    one(0, 0, h, h * 0.95, false);
    one(2.3, 1.3, h * 0.58, h * 0.55, false);
    one(-1.9, 1.5, 0.65, 1.7, true);
    one(-2, -1.2, 1.15, 1.6, true);
    one(1.2, -1.9, h * 0.4, h * 0.36, false);
  },
);

/** Great rocks leaning together, with a gap to run through under them. The low one is a step up to the top. */
piece(
  'Nature and rock',
  'ground',
  'Boulder pile',
  { look: choice('granite', 'granite', 'red', 'mossy'), seed: num(1, 0, 99, 1) },
  (k, { look, seed }) => {
    const cs = look === 'red' ? ['#c8663c', '#d9854f', '#b85732', '#e6ab78'] : ROCK;
    const r = (n: number) => hash(seed, n, 131);
    const low = (x: number, z: number) => Math.min(0, k.surface(x, z)) - 0.6;
    const rock = (w: number, h: number, d: number, x: number, z: number, i: number, y = low(x, z)) => {
      k.box(w, h - y, d, cs[i % 4], x, y, z);
      k.deco(w * 0.86, 0.3, d * 0.86, cs[(i + 1) % 4], x + 0.05, h - 0.12, z - 0.05);
      k.deco(w + 0.24, h * 0.5, d * 0.8, cs[(i + 2) % 4], x, Math.max(y, -0.2), z + 0.05);
      k.deco(w * 0.78, h * 0.42, d + 0.24, cs[(i + 1) % 4], x, Math.max(y, -0.2), z);
      if (look === 'mossy') {
        k.deco(w * 0.62, 0.12, d * 0.6, MOSS[i % 3], x - w * 0.1, h + 0.14, z);
        k.deco(w * 0.3, 0.7, 0.1, MOSS[(i + 1) % 3], x + w * 0.2, h - 0.6, z + d / 2 + 0.03);
      }
    };
    const e = 2.1 + 0.3 * r(1);
    rock(2.6 + r(2), 2.3, 3.4, -e - 0.4, 0, 0);
    rock(2.4, 2.4, 3 + r(3), e + 0.3, 0.3, 1);
    k.box(5.2 + r(4), 1.1, 3 + 0.4 * r(5), cs[2], 0.1, 2.4, 0.1);
    k.box(4.2, 0.4, 2.5, cs[3], -0.2, 3.4, 0);
    k.deco(5.6, 0.5, 2.3, cs[0], 0.1, 2.6, 0.1);
    if (look === 'mossy') {
      k.box(2.6, 0.14, 1.7, MOSS[0], 0.4, 3.76, 0);
      for (let i = 0; i < 5; i++)
        k.deco(0.35, 0.5 + 0.7 * r(i + 20), 0.08, MOSS[i % 3], -1.4 + i * 0.7, 1.9 - 0.4 * r(i + 20), 1.72);
    }
    rock(1.7, 0.95, 1.7, -e - 1, 2.6, 3);
    rock(1.5, 1.65, 1.5, -e + 0.5, 2.4, 2);
    rock(1.6, 0.8, 1.4, e + 1.4, -2.4, 0);
    rock(1.2, 0.5, 1.2, 0.6, -2.7, 1);
  },
);

/** A ring of old stones, two of them still with a lintel on, and an altar in the middle. */
piece('Landmarks', 'ground', 'Standing stones', { r: num(8, 5, 12) }, (k, { r }) => {
  const n = 9;
  const low = (x: number, z: number) => Math.min(0, k.surface(x, z)) - 0.5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.2;
    const x = Math.round(r * Math.cos(a) * 2) / 2;
    const z = Math.round(r * Math.sin(a) * 2) / 2;
    const h = i === 4 ? 1 : 3 + 0.9 * hash(i, 3, 133);
    const along = Math.abs(Math.cos(a)) > 0.7;
    const y = low(x, z);
    const g = k.surface(x, z, 'point');
    const w = along ? 0.9 : 1.5;
    const d = along ? 1.5 : 0.9;
    if (i === 4) {
      k.footing(3.2, 0.9, 1.1, ROCK[1], x, g - 0.1, z, { off: false });
      k.deco(1.4, 0.12, 0.7, MOSS[1], x + 0.5, g + 0.78, z);
      continue;
    }
    k.footing(w, h - y + g, d, ROCK[i % 4], x, y, z);
    k.deco(w + 0.12, h * 0.4, d * 0.8, ROCK[(i + 1) % 4], x, g + 0.3, z);
    k.deco(w * 0.7, 0.25, d + 0.12, MOSS[i % 3], x, g + h - 0.2, z);
    k.deco(w + 0.14, 0.5, d + 0.14, MOSS[(i + 1) % 3], x, g - 0.1, z);
    k.deco(
      along ? 0.05 : 0.5,
      0.5,
      along ? 0.5 : 0.05,
      '#bfe3ff',
      along ? x - Math.sign(Math.cos(a)) * (w / 2 + 0.015) : x,
      g + h * 0.55,
      along ? z : z - Math.sign(Math.sin(a)) * (d / 2 + 0.015),
      { rx: along ? 0.78 : 0, rz: along ? 0 : 0.78 },
    );
  }
  for (const s of both) k.off(1, 3.3 - low(s * 1.7, -r + 1.7), 1, ROCK[2], s * 1.7, low(s * 1.7, -r + 1.7), -r + 1.7);
  k.off(5, 0.8, 1.2, ROCK[1], 0, 3.3, -r + 1.7);
  k.deco(3, 0.14, 1, MOSS[0], 0.4, 4.08, -r + 1.7);
  k.box(2.8, 0.45, 1.8, ROCK[3], 0, 0, 0);
  k.box(2.2, 0.45, 1.2, ROCK[1], 0, 0.45, 0);
  for (const s of both) {
    k.deco(0.12, 0.26, 0.12, '#fff3d0', s * 0.8, 0.9, 0.2);
    k.deco(0.08, 0.12, 0.08, '#ffb347', s * 0.8, 1.16, 0.2, { glow: true });
  }
  k.lamps.push({ x: 0, y: 1.4, z: 0, i: 4, night: true });
});

/** A big tree with a rope swing off its bough, and a ladder of planks up to a perch in the fork. */
piece('Nature and rock', 'ground', 'Swing tree', { c: choice('green', 'green', 'red') }, (k, { c }) => {
  const cs = c === 'red' ? ['#b5342a', '#d3472f', '#e9683f'] : ['#3f8a45', '#4fa052', '#6abb5c'];
  k.footing(1.5, 7, 1.4, '#6f4d35', 0, 0, 0);
  for (const [x, z, a] of [
    [1, 0.5, 0.4],
    [-1, -0.3, 2.8],
    [0.2, -1, 1.7],
    [-0.4, 1, -1.5],
  ])
    k.deco(1.4, 0.5, 0.45, '#5c3f2c', x, -0.05, z, { ry: -a, rz: 0.15 });
  k.off(4.4, 0.5, 0.5, '#6f4d35', 2.9, 5, 0);
  k.deco(0.4, 2.2, 0.4, '#6f4d35', -1.1, 5.4, 0, { rz: 0.8 });
  k.moving({ kind: 'rock', x: 4, y: 5.1, z: 0, yaw: 0, axis: 'along', swing: 0.22, rate: 1.5 }, () => {
    for (const s of both) k.deco(0.05, 4.2, 0.05, '#d9c08a', 4 + s * 0.35, 0.95, 0);
    k.deco(1, 0.1, 0.4, C.wood, 4, 0.9, 0);
  });
  // The fork: a deck to lie in wait on.
  k.box(3.2, 0.25, 2.6, C.wood, -1.2, 3.6, 1.1);
  k.rail('x', -1.2, 3.85, 2.35, 3.2, [], 0.7, C.dark);
  k.rail('z', -2.75, 3.85, 1.1, 2.6, [], 0.7, C.dark);
  for (const s of both) k.deco(0.18, 1.6, 0.18, C.dark, -1.2 + s * 1.2, 2.2, 1.5, { rx: 0.5 });
  k.ladder(0.4, 1.4, Math.min(0, k.surface(0.6, 1.4)), 3.85, 'e');
  crowns(k, [
    [0, 6.6, 0, 7.4, 1.8, 7, cs[0]],
    [1.4, 8.1, 0.6, 5, 1.7, 5.2, cs[1]],
    [-1.7, 8.2, -0.8, 4.4, 1.6, 4.4, cs[1]],
    [0.2, 9.6, 0, 3.6, 1.4, 3.6, cs[2]],
  ]);
});

/**
 * Ivy down the face of a cliff or a wall, `w` along it and `h` up it, hanging to the south from its top. Only drawn.
 */
piece(
  'Nature and rock',
  'ground',
  'Ivy',
  { w: num(3, 1, 8, 0.5), h: num(5, 1.5, 14, 0.5), seed: num(1, 0, 99, 1) },
  (k, { w, h, seed }) => {
    const G = ['#4f8f3c', '#6aa84a', '#3f7a3a', '#7fb552'];
    const n = Math.round(w / 0.75);
    for (let i = 0; i < n; i++) {
      const r = (s: number) => hash(i, s, seed + 211);
      const x = ((i + 0.5) / n) * w - w / 2 + 0.3 * (r(1) - 0.5);
      const edge = Math.sin(((i + 0.5) / n) * Math.PI);
      const l = h * (0.25 + 0.7 * r(2) * (0.35 + 0.65 * edge));
      k.deco(0.6 + 0.3 * r(3), l, 0.12, pick(G, r(4)), x, h - l + 0.1, 0.07 + 0.05 * (i % 2));
      k.deco(0.34, l * 0.32, 0.1, pick(G, r(5)), x + 0.1, h - l * 1.24 + 0.1, 0.07);
      for (let j = 0; j * 1.5 < l; j++)
        k.deco(
          0.5,
          0.42,
          0.3,
          pick(G, hash(i, j, seed + 212)),
          x + 0.5 * (hash(i, j, seed + 213) - 0.5),
          Math.max(h - l - 0.16, h - 0.6 - j * 1.5 - hash(i, j, seed + 214)),
          0.2,
          { ry: hash(i, j, 215), breeze: 0.2 },
        );
    }
    k.deco(w * 0.9, 0.3, 0.5, G[1], 0, h - 0.05, 0);
  },
);
