// What grows on Cinder Peak, and what the fire has left standing.
import { hash } from '../../../../engine/kit.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { BASALT, EMBER, INK, link, pick, TAU } from './stone.ts';

const FROND = ['#3f9a45', '#55b04a', '#74c24e'];
/** A tree fern: a dark trunk with a crown of long fronds. */
piece('Nature and rock', 'ground', 'Tree fern', { h: num(5, 2.5, 9), seed: num(1, 0, 99, 1) }, (k, { h, seed }) => {
  k.footing(0.5, h, 0.5, '#5d4334', 0, 0, 0);
  k.deco(0.62, h * 0.55, 0.62, '#4a3529', 0, 0, 0, { ry: 0.78 });
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + hash(i, seed, 701) * 0.5;
    const l = 1.5 + h * 0.13 + 0.4 * hash(i, seed, 702);
    const [cx, sz] = [Math.cos(a), Math.sin(a)];
    link(k, [0, h - 0.1, 0], [cx * l * 0.6, h + 0.62, sz * l * 0.6], 0.5, 0.09, FROND[i % 3]);
    link(
      k,
      [cx * l * 0.55, h + 0.6, sz * l * 0.55],
      [cx * l * 1.35, h - 0.25, sz * l * 1.35],
      0.62,
      0.08,
      FROND[(i + 1) % 3],
    );
  }
  k.deco(0.5, 0.5, 0.5, '#a9c24a', 0, h - 0.1, 0, { ry: 0.5 });
});

/** Splinters of black glass as high as a house, thrown out when the mountain broke. */
piece(
  'Nature and rock',
  'ground',
  'Obsidian shards',
  { h: num(3, 1.2, 7), seed: num(1, 0, 99, 1) },
  (k, { h, seed }) => {
    const n = 5;
    for (let i = 0; i < n; i++) {
      const r = (s: number) => hash(i, seed, 710 + s);
      const a = (i / n) * TAU + r(1);
      const tall = i ? h * (0.35 + 0.4 * r(2)) : h;
      const far = i ? 0.35 + h * 0.2 * (0.6 + 0.5 * r(3)) : 0;
      const [x, z] = [far * Math.cos(a), far * Math.sin(a)];
      const w = 0.4 + tall * 0.17;
      const g = k.surface(x, z, 'point');
      k.off(w, tall * 0.84, w * 0.8, i % 2 ? '#262235' : '#1f1c2c', x, g - 0.1, z);
      k.deco(w * 1.05, tall, w * 0.7, i % 2 ? '#39325a' : '#2d2747', x, g - 0.1, z, {
        ry: r(4) * 2,
        rz: 0.3 * (r(5) - 0.5),
        rx: 0.3 * (r(6) - 0.5),
      });
      k.deco(0.07, tall * 0.7, w * 0.4, '#8d7fd6', x + w * 0.52, g + tall * 0.14, z, { ry: r(4) * 0.2 });
    }
  },
);

/** A tree the last fall of ash caught, still smoldering. */
piece('Nature and rock', 'ground', 'Charred tree', { h: num(6, 3, 10), seed: num(1, 0, 99, 1) }, (k, { h, seed }) => {
  k.footing(0.6, h * 0.72, 0.6, INK, 0, 0, 0);
  k.deco(0.4, h * 0.36, 0.4, '#3a3440', 0.06, h * 0.66, 0, { rz: 0.12 });
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + seed;
    const y = h * (0.42 + 0.11 * i);
    const l = h * (0.3 - 0.03 * i);
    const [x, z] = [Math.cos(a) * l, Math.sin(a) * l];
    link(k, [0, y, 0], [x, y + l * 0.6, z], 0.22, 0.24, pick([INK, '#3a3440'], hash(i, seed, 721)));
    link(k, [x * 0.7, y + l * 0.42, z * 0.7], [x * 0.9 + 0.3, y + l * 1.05, z * 0.7], 0.12, 0.12, '#3a3440');
  }
  for (let i = 0; i < 3; i++) k.deco(0.08, 0.4, 0.1, EMBER, i % 2 ? 0.3 : -0.3, 0.5 + i * 0.9, 0.12, { glow: true });
});

/** A lump of basalt the mountain threw out, big enough to hide behind. */
piece(
  'Nature and rock',
  'ground',
  'Basalt boulder',
  { n: num(1, 0.5, 2), seed: num(1, 0, 99, 1) },
  (k, { n, seed }) => {
    const r = (s: number) => hash(s, seed, 731);
    k.footing(2.1 * n, 1.2 * n, 1.7 * n, pick(BASALT, r(1)), 0, 0, 0);
    k.off(1.5 * n, 0.6 * n, 1.3 * n, pick(BASALT, r(2)), (r(3) - 0.5) * 0.4 * n, 1.2 * n, (r(4) - 0.5) * 0.3 * n);
    k.deco(1.5 * n, 1.1 * n, 1.5 * n, pick(BASALT, r(5)), 0.3 * n, -0.1, 0.2 * n, { ry: 0.5 + r(6) });
    k.deco(0.8 * n, 0.5 * n, 0.7 * n, '#7a4636', -0.9 * n, -0.05, 0.6 * n, { ry: r(7) * 2 });
  },
);

const HULLS = ['#e8543c', '#1fae9f', '#f6c667', '#e98fa0'];
/** A canoe with a float out to one side and a sail with a red sun on it, drawn up on a beach. 8 m long. */
piece('Cover and props', 'ground', 'Outrigger', { seed: num(1, 0, 99, 1) }, (k, { seed }) => {
  const c = HULLS[Math.floor(seed) % 4];
  k.off(5.4, 0.75, 1, c, 0, 0.1, 0);
  k.deco(5.5, 0.14, 1.12, '#fbf0da', 0, 0.74, 0);
  k.deco(4.8, 0.06, 0.7, INK, 0, 0.86, 0);
  for (const s of [-1, 1]) {
    link(k, [s * 2.5, 0.4, 0], [s * 4, 1.3, 0], 0.7, 0.44, c);
    k.deco(0.3, 0.5, 0.3, '#d9a441', s * 3.9, 1.3, 0);
    link(k, [s * 1.3, 0.86, 0], [s * 1.3, 0.4, 2.7], 0.16, 0.16, '#6b4429');
  }
  k.off(4.6, 0.4, 0.4, '#c08a55', 0, 0.14, 2.7);
  k.off(0.2, 5, 0.2, '#6b4429', 0.6, 0.8, 0);
  for (let i = 0; i < 6; i++)
    k.deco(2.7 - i * 0.4, 0.66, 0.06, i === 2 ? '#f0705a' : '#fbf0da', -0.86 + i * 0.2, 1.7 + i * 0.65, 0, {
      breeze: 0.12,
    });
});
