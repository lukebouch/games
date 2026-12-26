// The shrine on a raised walk across the north of Lantern Express.
import type { Kit } from '../../../engine/kit.ts';
import { both, glow, link, stone, stoneDark, tassel, white } from '../../../engine/pieces/express.ts';
import {
  disc,
  gold,
  hung,
  ink,
  lacquer,
  pillar,
  plaster,
  roof,
  timber,
  timberDark,
  torii,
  verm,
  vermDark,
} from './express-parts.ts';
import { piece } from './piece.ts';

/** The top of the walk. */
const DECK = 3.5;

/** Its planks and vermilion fascia. */
function deck(k: Kit) {
  k.box(32, 0.35, 6, '#b77a4e', 0, DECK - 0.35, 0);
  for (let x = -15.5; x < 16; x += 1) k.deco(0.5, 0.012, 5.9, '#a96d43', x, DECK, 0);
  for (const s of both) {
    k.deco(32.1, 0.5, 0.14, verm, 0, DECK - 0.55, s * 3.03);
    k.deco(32.1, 0.06, 0.16, gold, 0, DECK - 0.12, s * 3.04);
    k.deco(32, 0.4, 0.3, vermDark, 0, DECK - 0.75, s * 2.4);
  }
}

/** Piers in pairs, none near the middle, so the way beneath is clear. */
function piers(k: Kit) {
  for (const p of [6.5, 11, 15.5]) {
    for (const s of both) {
      for (const z of [-2.4, 2.4]) {
        const bed = k.height(s * p, z);
        if (bed < 0) k.off(0.92, -bed, 0.92, stoneDark, s * p, bed, z);
        pillar(k, s * p, z, DECK - 0.35, 0.5);
      }
      k.off(0.3, 0.3, 5.1, verm, s * p, 2.5, 0);
      k.deco(0.32, 0.06, 5.12, gold, s * p, 2.62, 0);
    }
  }
}

/** Stairs up one end, with sloping handrails and a rail either side of their head. */
function stairs(k: Kit, s: number) {
  k.stairs(s * 19.9, 0, 0, 3.6, 7, s > 0 ? 'w' : 'e', stone, 0.5, 0.6);
  for (const z of both) {
    link(k, [s * 16.1, DECK + 0.9, z * 1.9], [s * 20.3, 0.95, z * 1.9], 0.1, 0.1, verm);
    link(k, [s * 16.1, DECK - 0.05, z * 1.86], [s * 20.3, 0.05, z * 1.86], 0.14, 0.3, vermDark);
    for (const u of [16.2, 18.2, 20.2]) k.deco(0.12, 0.92, 0.12, verm, s * u, DECK - (u - 16) * 0.833, z * 1.9);
    k.deco(0.18, 0.18, 0.18, gold, s * 20.2, 0.9, z * 1.9);
    k.barrier(0.2, 0.9, 1.15, s * 15.95, DECK, z * 2.425);
    k.deco(0.12, 0.1, 1.2, verm, s * 15.95, DECK + 0.85, z * 2.4);
    k.deco(0.12, 0.1, 1.2, verm, s * 15.95, DECK + 0.4, z * 2.4);
  }
}

/** A stone lantern lighting the way beneath. */
function stoneLantern(k: Kit, s: number, end: number) {
  const x = s * 4.6;
  const z = end * 2.2;
  const bed = k.height(x, z);
  if (bed < 0) k.off(0.7, -bed, 0.7, stoneDark, x, bed, z);
  k.off(0.7, 0.35, 0.7, stoneDark, x, 0, z);
  k.off(0.32, 0.8, 0.32, stone, x, 0.35, z);
  k.off(0.66, 0.55, 0.66, stone, x, 1.15, z);
  k.deco(0.68, 0.36, 0.68, '#ffcf7a', x, 1.24, z, glow);
  k.off(0.95, 0.2, 0.95, stoneDark, x, 1.7, z);
  k.deco(0.5, 0.2, 0.5, stoneDark, x, 1.9, z);
  k.lamps.push({ x: s * 4.2, y: 1.4, z, i: 5, night: true });
}

/** Solid paper screens along the south edge, so the view out is in slices. */
function screens(k: Kit) {
  for (const u of [5, 10.3, 14.5]) {
    for (const s of both) {
      const x = s * u;
      const w = u > 14 ? 4.6 : 3.4;
      k.off(w, 2.1, 0.2, '#f7ecd2', x, DECK, 2.72);
      k.deco(w + 0.4, 0.14, 0.4, ink, x, DECK + 2.1, 2.72);
      k.deco(w + 0.2, 0.06, 0.3, gold, x, DECK + 2.08, 2.72);
      k.deco(w, 0.3, 0.26, timberDark, x, DECK, 2.72);
      for (const a of both) k.deco(0.16, 2.1, 0.3, verm, x + (a * w) / 2, DECK, 2.72);
      for (let n = 1; n < 4; n++) k.deco(0.04, 1.8, 0.24, timberDark, x - w / 2 + (n * w) / 4, DECK + 0.3, 2.72);
      for (let n = 1; n < 4; n++) k.deco(w, 0.04, 0.24, timberDark, x, DECK + 0.3 + n * 0.45, 2.72);
      disc(k, 'z', x, DECK + 1.3, 2.86, 0.32, 0.02, verm, {}, 5);
    }
  }
}

/** The shrine in the middle of the north side, with its bell, its foxes and its own gate. */
function shrine(k: Kit) {
  k.off(2.2, 0.9, 0.9, stone, 0, DECK, -2.4);
  k.off(1.6, 1.3, 0.8, plaster, 0, DECK + 0.9, -2.45);
  for (const a of both) k.deco(0.14, 1.3, 0.14, verm, a * 0.8, DECK + 0.9, -2.02);
  k.deco(1.1, 0.95, 0.05, '#3a2c35', 0, DECK + 1.05, -2.04);
  for (let n = -2; n <= 2; n++) k.deco(0.04, 0.95, 0.07, gold, n * 0.22, DECK + 1.05, -2.02);
  k.deco(0.5, 0.5, 0.06, '#ffd58c', 0, DECK + 1.25, -2.05, glow);
  roof(k, 0, DECK + 2.2, -2.35, 2.6, 1.7, { ribs: false });
  k.off(1.2, 0.6, 0.5, timber, 0, DECK, -1.7);
  for (let n = -2; n <= 2; n++) k.deco(0.06, 0.04, 0.52, timberDark, n * 0.2, DECK + 0.6, -1.7);
  k.deco(1.24, 0.06, 0.54, gold, 0, DECK + 0.42, -1.7);
  k.deco(0.03, 0.25, 0.03, gold, 0, DECK + 2.0, -1.62);
  k.deco(0.32, 0.3, 0.32, gold, 0, DECK + 1.7, -1.62, glow);
  k.deco(0.36, 0.06, 0.36, '#c9932a', 0, DECK + 1.8, -1.62);
  for (const [a, c] of [
    [-0.05, verm],
    [0.05, white],
  ] as const)
    k.deco(0.06, 1.1, 0.06, c, a, DECK + 0.6, -1.6, { breeze: 0.25 });
  for (const s of both) stoneFox(k, s * 1.6, DECK, -2.45, s);
  torii(k, 'x', 0, DECK, -1.2, 3.0, 3.3, true);
}

/** Lanterns on poles along the north rail, prayer plaques on one side and paper fortunes on the other. */
function northRail(k: Kit) {
  for (const x of [-13, -2.6, 2.6, 13]) {
    k.deco(0.12, 2.2, 0.12, lacquer, x, DECK, -2.75);
    k.deco(0.6, 0.08, 0.08, verm, x, DECK + 2.2, -2.75);
    hung(k, x + 0.25, DECK + 2.2, -2.75, 0.12, 0.2, { mon: 2 });
  }
  for (const x of [4, 6.4]) {
    k.deco(0.1, 2.05, 0.1, timberDark, x, DECK, -2.75);
    k.deco(0.1, 1.9, 0.1, timberDark, -x, DECK, -2.75);
  }
  k.deco(2.4, 1.1, 0.12, timber, 5.2, DECK + 0.95, -2.75);
  k.deco(2.6, 0.12, 0.3, ink, 5.2, DECK + 2.05, -2.75);
  for (let n = 0; n < 12; n++) {
    const x = 4.25 + (n % 6) * 0.38;
    const y = DECK + 1.2 + Math.floor(n / 6) * 0.45;
    k.deco(0.3, 0.24, 0.04, '#e6c08a', x, y, -2.68, { rz: k.rnd(-0.12, 0.12) });
    k.deco(0.04, 0.08, 0.045, tassel, x, y + 0.24, -2.68);
  }
  for (const y of [1.3, 1.75]) {
    k.deco(2.4, 0.025, 0.025, lacquer, -5.2, DECK + y, -2.75);
    for (let n = 0; n < 10; n++)
      k.deco(0.08, 0.14, 0.06, white, -6.3 + n * 0.245, DECK + y - 0.14, -2.75, { rz: k.rnd(-0.3, 0.3), breeze: 0.2 });
  }
}

/** Deck railings along x at z between a and b, with gaps from and to. */
function rails(k: Kit, a: number, b: number, z: number, y: number, gaps: [number, number][]) {
  let u = a;
  for (const [p, q] of [...gaps, [b, b] as [number, number]]) {
    if (p - u > 0.1) {
      const l = p - u;
      const m = (u + p) / 2;
      k.barrier(l, 1, 0.2, m, y, z);
      for (const [h, t] of [
        [0.88, 0.12],
        [0.45, 0.08],
        [0.1, 0.08],
      ])
        k.deco(l, t, 0.1, verm, m, y + h, z);
      for (let x = u + 0.06; x < p; x += Math.max(0.5, l / Math.ceil(l / 2))) {
        k.deco(0.16, 1.05, 0.16, verm, x, y, z);
        k.deco(0.14, 0.14, 0.14, gold, x, y + 1.05, z);
        k.deco(0.06, 0.08, 0.06, gold, x, y + 1.19, z);
      }
      k.deco(0.16, 1.05, 0.16, verm, p - 0.06, y, z);
      k.deco(0.14, 0.14, 0.14, gold, p - 0.06, y + 1.05, z);
    }
    u = q;
  }
}

/** A small stone fox on a plinth beside the shrine, in a red bib, looking out across the walk. */
function stoneFox(k: Kit, x: number, y: number, z: number, s: number) {
  const g = '#d2cbbd';
  const g2 = '#b9b1a1';
  k.off(0.5, 0.5, 0.6, g2, x, y, z);
  k.deco(0.32, 0.36, 0.36, g, x, y + 0.5, z - 0.05);
  k.deco(0.22, 0.3, 0.2, g, x, y + 0.75, z + 0.06);
  k.deco(0.24, 0.2, 0.22, g, x, y + 1.02, z + 0.08);
  k.deco(0.12, 0.1, 0.16, g, x, y + 1.04, z + 0.24);
  for (const a of both) k.deco(0.06, 0.16, 0.06, g, x + a * 0.08, y + 1.2, z + 0.06);
  k.deco(0.26, 0.2, 0.06, tassel, x, y + 0.72, z + 0.16);
  link(k, [x - s * 0.1, y + 0.55, z - 0.2], [x - s * 0.18, y + 1.0, z - 0.3], 0.16, 0.18, g);
  k.deco(0.1, 0.1, 0.1, white, x - s * 0.2, y + 1.02, z - 0.32);
}

piece('Landmarks', 'ground', 'Shrine walk', {}, k => {
  deck(k);
  piers(k);
  for (const s of both) {
    stairs(k, s);
    torii(k, 'z', s * 21, 0, 0, 4.6, 4.3);
    torii(k, 'z', s * 8.6, DECK, 0, 4.9, 3.4);
    for (const z of both) hung(k, s * 8.6, DECK + 2.45, z * 1.75, 0.2, 0.24, { mon: 0 });
    for (const z of both) stoneLantern(k, s, z);
  }
  // Open railings: rails to see between, and an unseen barrier. The south side opens in the middle onto a drop towards
  // the hill.
  rails(k, -16, 16, -2.91, DECK, []);
  rails(k, -16, 16, 2.91, DECK, [[-3.2, 3.2]]);
  screens(k);
  shrine(k);
  northRail(k);
});
