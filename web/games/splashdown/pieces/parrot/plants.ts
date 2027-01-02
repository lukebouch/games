// What grows on Parrot Keys and nowhere else.
import { both, link } from '../../../../engine/pieces/parts.ts';
import { choice, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { support } from '../supports.ts';
import { hash, TAU } from './sculpt.ts';

const BARK = ['#8c7358', '#7d664d'];
const MANGROVE = ['#4c8f46', '#5a9f4c', '#3f7f42'];
const BANANA = ['#7cc24a', '#6ab043', '#93d25a'];
const KAPOK = ['#58a048', '#6bb350', '#4b9143'];

/** Up on its roots out of the water, with room between them to hide or to wade through. */
piece('Nature and rock', 'ground', 'Mangrove', { k: num(1, 0.6, 1.8), seed: num(1, 0, 99, 1) }, (k, { k: s, seed }) => {
  const h = 3 * s;
  k.off(0.5 * s, 3 * s, 0.5 * s, BARK[0], 0, h * 0.6, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + seed;
    const r = (1.5 + 0.7 * hash(i, seed, 11)) * s;
    const knee = [Math.cos(a) * r * 0.62, h * 0.55, Math.sin(a) * r * 0.62] as const;
    const foot = [
      Math.cos(a) * r,
      k.surface(Math.cos(a) * r, Math.sin(a) * r, 'point') - 0.2,
      Math.sin(a) * r,
    ] as const;
    link(k, foot, knee, 0.17 * s, 0.17 * s, BARK[i % 2]);
    link(k, knee, [0, h * 0.95, 0], 0.2 * s, 0.2 * s, BARK[(i + 1) % 2]);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + seed * 1.7;
    const r = i ? 1.5 * s : 0;
    k.off(
      (2.2 + hash(i, seed, 13)) * s,
      1.05 * s,
      (2 + hash(i, seed, 15)) * s,
      MANGROVE[i % 3],
      Math.cos(a) * r,
      h * 1.2 + (i ? hash(i, seed, 17) : 1.1) * s,
      Math.sin(a) * r,
      { breeze: [0, 0.06] },
    );
  }
});

/** Broad leaves and a hand of fruit: enough to stand behind and not be seen. */
piece(
  'Nature and rock',
  'ground',
  'Banana clump',
  { k: num(1, 0.7, 1.6), seed: num(1, 0, 99, 1) },
  (k, { k: s, seed }) => {
    for (let j = 0; j < 3; j++) {
      const b = (j / 3) * TAU + seed;
      const [x, z] = [Math.cos(b) * 0.7 * s, Math.sin(b) * 0.7 * s];
      const h = (2 + 0.9 * hash(j, seed, 21)) * s;
      support(k, 0.3 * s, h, 0.3 * s, '#9db35c', x, z);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + j + seed;
        const l = (1.6 + 0.5 * hash(i, j + seed, 23)) * s;
        const [cx, cz] = [Math.cos(a), Math.sin(a)];
        k.veil(l, 0.07, 0.62 * s, BANANA[(i + j) % 3], x + cx * l * 0.5, h + 0.3 * s, z + cz * l * 0.5, {
          ry: -a,
          rz: 0.42,
          breeze: [0.1, 0.2],
        });
        k.deco(l * 0.7, 0.07, 0.56 * s, BANANA[(i + j + 1) % 3], x + cx * l * 1.2, h + 0.34 * s, z + cz * l * 1.2, {
          ry: -a,
          rz: -0.55,
          breeze: [0.1, 0.3],
        });
      }
      if (j < 2) {
        k.deco(0.34 * s, 0.5 * s, 0.34 * s, '#f2d24a', x + 0.3 * s, h - 0.5 * s, z + 0.2 * s, { ry: j });
        k.deco(0.2 * s, 0.37 * s, 0.2 * s, '#8b3f6b', x + 0.3 * s, h - 0.85 * s, z + 0.2 * s, { ry: j });
      }
    }
  },
);

/** A round bush all over flowers. */
piece(
  'Nature and rock',
  'ground',
  'Hibiscus',
  { k: num(1, 0.6, 1.8), look: choice('red', 'red', 'pink', 'gold', 'white'), seed: num(1, 0, 99, 1) },
  (k, { k: s, look, seed }) => {
    const c = { red: '#e8432f', pink: '#f06fa6', gold: '#f8b833', white: '#fff4ea' }[look];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + seed;
      const r = i ? 0.55 * s : 0;
      const h = (1 + 0.4 * hash(i, seed, 31)) * s;
      const dx = Math.cos(a);
      const dz = Math.sin(a);
      k.veil(1.5 * s, h, 1.4 * s, KAPOK[i % 3], dx * r, 0, dz * r, { ry: -a, breeze: [0, 0.12] });
      // The first cluster is set back. Grow the flowers from each cluster's outer face.
      const count = i === 0 ? 1 : i === 1 ? 2 : 3;
      for (let j = 0; j < count; j++) {
        const along = (j - (count - 1) / 2) * 0.46 * s;
        const x = dx * (r + 0.75 * s) - dz * along;
        const z = dz * (r + 0.75 * s) + dx * along;
        const y = (0.3 + 0.6 * hash(i * 3 + j, seed, 33)) * h;
        k.deco(0.36, 0.34, 0.36, c, x, y, z, { ry: -a, rz: 0.5, breeze: 0.12 });
        if ((i + j) % 2)
          k.deco(0.12, 0.3, 0.12, '#ffe27a', x + dx * 0.16, y + 0.08, z + dz * 0.16, {
            ry: -a,
            rz: -0.8,
            breeze: 0.12,
          });
      }
    }
  },
);

/** Tall and pale over everything else, its roots like walls, flat on top. */
piece('Nature and rock', 'ground', 'Kapok', { h: num(17, 11, 26, 1), seed: num(1, 0, 99, 1) }, (k, { h, seed }) => {
  const w = h / 11;
  support(k, w, h, w, '#b8a98a', 0, 0);
  for (let i = 0; i < 4; i++) {
    const x = i % 2 ? 0 : i ? -1 : 1;
    const z = i % 2 ? i - 2 : 0;
    support(k, x ? w * 1.7 : 0.4, h * 0.13, z ? w * 1.7 : 0.4, '#a89878', x * w * 0.9, z * w * 0.9);
    support(k, x ? w * 0.9 : 0.4, h * 0.25, z ? w * 0.9 : 0.4, '#b8a98a', x * w * 0.7, z * w * 0.7);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * TAU + seed;
    const r = i < 6 ? h * 0.24 : 0;
    const s = h * (0.3 + 0.08 * hash(i, seed, 41));
    const y = h * (0.86 + 0.1 * hash(i, seed, 43)) + (i < 6 ? 0 : 1.2);
    k.off(s, h * 0.09, s * 0.9, KAPOK[i % 3], Math.cos(a) * r, y, Math.sin(a) * r);
    k.deco(s * 0.7, h * 0.05, s * 0.7, KAPOK[(i + 1) % 3], Math.cos(a) * r, y + h * 0.09, Math.sin(a) * r);
    if (i < 6) link(k, [0, h * 0.72, 0], [Math.cos(a) * r, y + 0.3, Math.sin(a) * r], w * 0.45, w * 0.45, '#a89878');
  }
  for (const s of both)
    k.deco(0.22, h * 0.55, 0.22, KAPOK[1], s * h * 0.2, h * 0.42, s * h * 0.1, { breeze: [0.5, 0] });
});
