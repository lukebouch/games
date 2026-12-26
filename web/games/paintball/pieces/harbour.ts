// What only Paintball's maps have, besides what engine/pieces/harbour.ts has for any.
import { C, RUN, cut, type Rect } from '../../../engine/kit.ts';
import { BED, CLOTH, QUAY, TERRACOTTA, TIMBER, lifeRing } from '../../../engine/pieces/harbour.ts';
import { IRON, both, word } from '../../../engine/pieces/parts.ts';
import { colour, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

/** Harbour Town's dry raised ground inside its basin, in the basin's own coordinates. */
const ISLANDS: Rect[] = [
  [-53, -5, -41, 5],
  [-14, -9, 14, 9],
];

/**
 * Water to wade through, as deep as a jetty or a boat stands on: under a quay that drops straight into it, with steps
 * up
 * at every `every` metres along its north and south sides, and at both ends.
 */
piece(
  'Terrain and water',
  'ground',
  'Harbour basin',
  {
    w: num(60, 12, 240, 2),
    d: num(30, 8, 80, 2),
    depth: num(1.3, 0.8, 1.3, 0.1),
    every: num(24, 8, 60, 2),
    quay: colour(QUAY),
    islands: yes(false),
  },
  (k, v) => {
    const x0 = -v.w / 2;
    const z0 = -v.d / 2;
    const x1 = v.w / 2;
    const z1 = v.d / 2;
    const n = 3;
    const rise = v.depth / n;
    k.dig(x0, z0, x1, z1, -v.depth, BED);
    // Islands: leave Harbour Town's raised ground dry, clipped to the basin whatever its size.
    for (const r of cut([x0, z0, x1, z1], v.islands ? ISLANDS : [])) k.water(...r, -0.6);
    // The quay's edge, a metre of stone all round.
    k.tint(x0 - 1, z0 - 1, x1 + 1, z0, v.quay);
    k.tint(x0 - 1, z1, x1 + 1, z1 + 1, v.quay);
    k.tint(x0 - 1, z0, x0, z1, v.quay);
    k.tint(x1, z0, x1 + 1, z1, v.quay);
    // Kit.stairs starts at the lowest tread. The last tread ends at the quay wall.
    const inset = (n - 0.5) * RUN;
    const along = Math.max(1, Math.floor((v.w - 8) / v.every));
    const first = (-(along - 1) * v.every) / 2;
    for (let i = 0; i < along; i++) {
      const x = first + i * v.every;
      k.stairs(x, -v.depth, z0 + inset, 2, n, 'n', v.quay, rise);
      k.stairs(x, -v.depth, z1 - inset, 2, n, 's', v.quay, rise);
    }
    k.stairs(x0 + inset, -v.depth, 0, 2, n, 'w', v.quay, rise);
    k.stairs(x1 - inset, -v.depth, 0, 2, n, 'e', v.quay, rise);
  },
);

piece('Cover and props', 'ground', 'Bollard', {}, k => {
  k.off(0.45, 0.6, 0.45, C.ink, 0, 0, 0);
  k.deco(0.6, 0.12, 0.6, C.ink, 0, 0.6, 0);
});

/**
 * The ferry's ticket office: a little booth with its window to the south, and a waiting bench either side under one
 * open canopy with a clock. `c` is its paint.
 */
piece('Buildings', 'ground', 'Packet office', { c: colour('#2f6f8f') }, (k, { c }) => {
  const W = 10;
  const D = 6;
  const h = 3;
  const f = 0.36;
  k.deco(W, 0.04, D, '#d8cbb0', 0, 0, 0);
  for (const x of [-4.85, 4.85]) {
    for (const i of both) k.off(0.2, h, 0.2, c, x, 0, i * 2.85);
  }
  for (const i of both) k.deco(0.2, 0.2, D, c, i * 4.85, h - 0.2, 0);
  // The canopy: a shallow hip of painted boards, white fascia lettered, and a striped valance.
  k.deco(W + 0.6, f, D + 0.6, CLOTH, 0, h, 0);
  k.deco(W, 0.3, D, c, 0, h + f, 0);
  k.deco(W - 2, 0.25, D - 2, c, 0, h + f + 0.3, 0);
  for (let x = -W / 2; x < W / 2 - 0.1; x += 0.5) {
    for (const i of both)
      k.deco(0.5, 0.26, 0.04, Math.round(x * 2) % 2 ? CLOTH : c, x + 0.25, h - 0.26, i * (D / 2 + 0.31));
  }
  for (const i of both) word(k, 'FERRY', -2.4 * i, h + f / 2, i * (D / 2 + 0.32), 0.05, c, i);
  // The booth: solid, with its window, counter, clock above and a life ring by the door.
  k.off(3.2, h, 2.4, CLOTH, 0, 0, -1.6);
  k.deco(3.3, 0.3, 2.5, c, 0, 0, -1.6);
  k.deco(3.3, 0.14, 2.5, c, 0, h - 0.14, -1.6);
  k.deco(1.8, 0.9, 0.06, '#8fc6e0', 0, 1.15, -0.38);
  k.deco(0.06, 0.94, 0.08, c, 0, 1.13, -0.35);
  k.deco(2.2, 0.08, 0.4, TIMBER, 0, 1.05, -0.2);
  word(k, 'TICKETS', 0, 2.3, -0.37, 0.045, c);
  for (const [r, cc, dz] of [
    [0.42, c, 0],
    [0.36, CLOTH, 0.02],
  ] as const) {
    for (let j = 0; j < 2; j++)
      k.deco(1.66 * r, 1.66 * r, 0.06, cc, 0, h + f + 0.55 - 0.83 * r, D / 2 + 0.3 + dz, { rz: (j * Math.PI) / 4 });
  }
  k.deco(0.04, 0.3, 0.03, C.ink, 0, h + f + 0.55, D / 2 + 0.36);
  k.deco(0.22, 0.04, 0.03, C.ink, 0.1, h + f + 0.55, D / 2 + 0.36);
  k.deco(0.1, 0.1, 0.1, c, 0, h + f, D / 2 + 0.3);
  lifeRing(k, 'x', 1.64, 1.5, -1.6);
  lifeRing(k, 'x', -1.64, 1.5, -1.6);
  // Benches either side, facing the water, and luggage left by one.
  for (const i of both) {
    const x = i * 3.3;
    k.off(2.6, 0.45, 0.5, TIMBER, x, 0, 0.4);
    k.deco(2.6, 0.5, 0.08, TIMBER, x, 0.5, 0.15);
    for (const e of both) k.deco(0.08, 0.95, 0.5, IRON, x + e * 1.2, 0, 0.4);
  }
  k.off(0.7, 0.5, 0.4, '#9c5b34', 4.2, 0, 1.6);
  k.off(0.5, 0.35, 0.35, '#3d6b52', 4.2, 0.5, 1.6);
  for (const i of both) k.lamp(i * 2.5, h - 0.2, -1.6, 6);
});

/** A small orange tree in a round terracotta planter, under two metres across. */
piece('Nature and rock', 'ground', 'Orange tree', {}, k => {
  // The two squares in each layer share a centre. Recess the turned one on both visible faces.
  for (const ry of [0, Math.PI / 4]) {
    const inset = ry ? 0.012 : 0;
    k.off(1.1, 0.7 - inset, 1.1, TERRACOTTA, 0, 0, 0, { ry });
    k.deco(1.24, 0.12 - 2 * inset, 1.24, '#d98a5e', 0, 0.62 + inset, 0, { ry });
    for (const [w, h, y, c] of [
      [1.5, 0.7, 1.5, C.leaf],
      [1.25, 0.5, 2.15, C.leaf2],
      [0.7, 0.3, 2.6, C.leaf3],
    ] as const)
      k.off(w, h - 2 * inset, w, c, 0, y + inset, 0, { ry, breeze: 0.2 });
  }
  k.deco(0.98, 0.05, 0.98, '#6b4a33', 0, 0.705, 0);
  k.off(0.16, 1.0, 0.16, C.trunk, 0, 0.7, 0);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.62 + (i % 3) * 0.06;
    k.deco(0.16, 0.16, 0.16, '#f39a1f', Math.cos(a) * r, 1.55 + (i % 4) * 0.25, Math.sin(a) * r);
  }
});
