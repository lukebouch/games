// The plain things any map is made of: crates and hay, trees and rocks, hills, water and lamps.
import { C, type Side } from '../kit.ts';
import { K1, K2, butte } from './parts.ts';
import { choice, colour, dabs, num, piece, yes } from './piece.ts';

piece('Getting about', 'ground', 'Fallen log', { l: num(8, 3, 16) }, (k, v) => {
  k.box(v.l, 0.8, 1.2, C.trunk, 0, 0, 0);
  for (const i of [-0.35, 0, 0.3]) k.deco(0.3, 0.1, 1.3, C.dark, i * v.l, 0.75, 0);
});
piece('Getting about', 'ground', 'Crawl space', { l: num(4, 2, 8) }, (k, v) => {
  k.box(v.l, 0.4, 2, C.steel, 0, 1.3, 0);
  for (const z of [-1.2, 1.2]) k.off(v.l, 1.3, 0.3, C.steel, 0, 0, z);
});
piece(
  'Cover and props',
  'ground',
  'Cover block',
  { w: num(3, 0.8, 8), d: num(0.8, 0.8, 8), h: num(1.3, 0.6, 2.4), c: colour(C.blue) },
  (k, v) => k.cover(0, 0, v.w, v.d, v.c, v.h),
);
piece('Cover and props', 'ground', 'Crate stack', {}, k => {
  k.crate(-0.75, 0, 1.4);
  k.crate(0.8, 0.1, 1.2);
  k.crate(-0.5, 0, 1, 1.4);
});
piece('Cover and props', 'ground', 'Pipe', { l: num(7, 3, 20), c: colour(C.steel) }, (k, v) =>
  k.pipe(0, 0, v.l, 'x', v.c),
);
piece('Cover and props', 'ground', 'Log pile', {}, k => k.logs(0, 0));
piece('Cover and props', 'ground', 'Hay bale', {}, k => {
  k.off(1.5, 0.9, 1.1, '#e3b94a', 0, 0, 0);
  for (const i of [-1, 1]) k.deco(0.1, 0.92, 1.12, C.dark, i * 0.4, 0, 0);
});
piece('Cover and props', 'ground', 'Mine cart', {}, k => k.cart(0, 0));
/** Lying along x, pulled up on a shore or upturned on a rack. */
piece('Cover and props', 'ground', 'Canoe', { c: colour(C.red), upturned: yes(false) }, (k, v) => {
  k.off(3.4, 0.5, 0.9, v.c, 0, 0, 0);
  for (const i of [-1, 1]) k.off(0.5, 0.4, 0.5, v.c, i * 1.95, 0.05, 0);
  if (v.upturned) {
    k.deco(3.2, 0.06, 0.6, C.dark, 0, 0.5, 0);
  } else {
    k.deco(3, 0.05, 0.6, C.dark, 0, 0.46, 0);
    for (const i of [-0.9, 0.9]) k.deco(0.25, 0.08, 0.86, C.wood, i, 0.48, 0);
  }
});
/** A straw boss on legs, its face to the south. */
piece('Cover and props', 'ground', 'Archery target', {}, k => {
  for (const i of [-0.6, 0.6]) k.off(0.15, 1.2, 0.15, C.dark, i, 0, 0.3);
  k.off(1.7, 1.7, 0.5, '#e3b94a', 0, 0.6, 0);
  [
    ['#f4ecd6', 1.3],
    [C.ink, 1],
    ['#2f7de0', 0.75],
    [C.red, 0.5],
    [C.yellow, 0.25],
  ].forEach(([c, s], i) => k.deco(+s, +s, 0.04, String(c), 0, 1.45 - +s / 2, 0.26 + i * 0.01));
});

piece('Nature and rock', 'ground', 'Tree', { k: num(1.2, 0.6, 2.4) }, (k, v) => k.tree(0, 0, v.k));
piece('Nature and rock', 'ground', 'Hedge', { w: num(5, 1, 16), d: num(1, 0.6, 4), h: num(2, 0.8, 3) }, (k, v) => {
  k.footing(v.w, v.h, v.d, C.leaf);
  k.deco(v.w + 0.2, 0.4, v.d + 0.2, C.leaf2, 0, v.h, 0);
});
piece('Nature and rock', 'ground', 'Cactus', {}, k => k.cactus(0, 0));
/** `look` changes only its colours. */
piece(
  'Nature and rock',
  'ground',
  'Boulder',
  { n: num(1, 0.5, 2), look: choice('sandstone', 'sandstone', 'granite', 'mossy') },
  (k, { n, look }) => {
    const [a, b] = look === 'granite' ? ['#8e929c', '#a3a7b0'] : look === 'mossy' ? ['#878b93', '#6f9a4f'] : [K1, K2];
    k.footing(2.4 * n, 1.5 * n, 2 * n, a);
    k.off(1.7 * n, 0.8 * n, 1.5 * n, b, -0.1, 1.5 * n, 0.1);
  },
);
piece(
  'Nature and rock',
  'ground',
  'Butte',
  {
    w: num(9, 3, 24),
    d: num(7, 3, 24),
    h: num(5.6, 2, 10, 0.1),
    straight: choice<Side | 'none' | 'nesw'>('s', 'none', 'n', 'e', 's', 'w', 'nesw'),
  },
  (k, v) => butte(k, -v.w / 2, -v.d / 2, v.w / 2, v.d / 2, v.h, v.straight === 'none' ? '' : v.straight),
);
piece('Nature and rock', 'ground', 'Grassy knoll', { w: num(10, 6, 20), d: num(9, 6, 20) }, (k, v) => {
  ['#8fcf5f', '#78bd4e', '#83c957'].forEach((c, i) => k.box(v.w - i * 2, 1, v.d - i * 2, c, 0, i, 0));
  for (let i = 0; i < 3; i++) k.box(2, 0.5, 0.6, '#78bd4e', 0, i, v.d / 2 - i + 0.3);
});
piece('Landmarks', 'ground', 'Cave knoll', {}, k => {
  const G = ['#8fcf5f', '#78bd4e', '#83c957'];
  // A recess for a ladder down, clear of the path through the cave.
  k.off(10, 3, 4.2, G[0], 0, 0, 3.4);
  k.span(-5, 0, -4.5, 5, 3, -3.2, G[0], { off: true });
  for (const [a, b] of [
    [-5, -3.2],
    [-0.8, 5],
  ])
    k.span(a, 0, -3.2, b, 3, -1.3, G[0], { off: true });
  k.box(10, 1, 10, G[0], 0, 3, 0.5);
  k.box(8, 1, 8, G[1], 0, 4, 0.5);
  k.box(6, 1, 6, G[2], 0, 5, 0.5);
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) k.deco(0.3, 2.6, 0.3, C.dark, s * 5.02, 0, j * 1.15);
    k.deco(0.4, 0.35, 3.1, C.wood, s * 5.02, 2.6, 0);
  }
  // Continue the approach straight up the two terraces to the rope bridge.
  k.stairs(-2, 0, 5.5 + 7.5 * 0.6, 2, 8, 'n', G[1]);
  k.box(2, 0.5, 0.5, G[1], -2, 4, 4.75);
  k.box(2, 0.5, 0.5, G[2], -2, 5, 3.75);
  k.lamp(0, 2.8, 0, 6);
});

export const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/**
 * Ground shaped by hand, a dab at a time. Each is a round bump added to whatever is there, or a
 * hollow taken from it, which can't go below 0: digging is for that.
 */
piece('Landforms', 'ground', 'Sculpt', { dabs: dabs([0, 0, 8, 2]) }, (k, v) => {
  let x0 = Infinity;
  let z0 = Infinity;
  let x1 = -Infinity;
  let z1 = -Infinity;
  for (const [a, b, r] of v.dabs) {
    if (a - r < x0) x0 = a - r;
    if (a + r > x1) x1 = a + r;
    if (b - r < z0) z0 = b - r;
    if (b + r > z1) z1 = b + r;
  }
  k.form(
    0,
    (x, z, h) => {
      for (const [a, b, r, dh] of v.dabs) {
        const q = (x - a) ** 2 + (z - b) ** 2;
        if (q < r * r) h += dh * (1 - smooth(0, 1, Math.sqrt(q) / r));
      }
      return h;
    },
    v.dabs.length ? [x0, z0, x1, z1] : [0, 0, 0, 0],
  );
});
piece('Lights', 'ground', 'Lantern', {}, (k, v) => k.lantern(0, 0, 0), 1);
piece('Lights', 'ground', 'Street lamp', {}, k => {
  k.footing(0.22, 3.2, 0.22, C.ink);
  k.deco(0.5, 0.4, 0.5, '#fff0b0', 0, 3.2, 0, { glow: true });
  k.deco(0.62, 0.14, 0.62, C.ink, 0, 3.6, 0);
  k.lamps.push({ x: 0, y: 3.4, z: 0, i: 6, night: true });
});
