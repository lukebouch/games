// A big city's streets: cabs, carts, fire escapes, water towers on the roofs and the way down to the subway.
import { C, FLOOR, type Kit } from '../../../engine/kit.ts';
import { colour, num, yes } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';

const BLACK = '#2a2b30';
const STEEL = '#c0c4c8';
const GREEN = '#1d6b3a';
const TILE = '#d9d6cc';
/** A light that only shines at night, though it glows by day too. */
const glow = (k: Kit, w: number, h: number, d: number, c: string, x: number, y: number, z: number, i = 0) => {
  k.deco(w, h, d, c, x, y, z, { glow: true });
  if (i) k.lamps.push({ x, y: y + h / 2, z, i, night: true });
};

/** Its front is to the east. Waist high, and the cabin over it hides someone crouching. */
piece('City', 'ground', 'Taxi', { c: colour('#f2c200') }, (k, v) => {
  k.off(4, 0.3, 1.6, BLACK, 0, 0, 0);
  k.off(4.4, 0.75, 1.9, v.c, 0, 0.3, 0);
  k.off(2.3, 0.62, 1.74, '#3b4250', -0.2, 1.05, 0);
  k.deco(2.1, 0.08, 1.6, v.c, -0.2, 1.67, 0);
  glow(k, 0.62, 0.26, 0.24, C.cream, -0.2, 1.75, 0);
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) k.deco(0.72, 0.62, 0.22, BLACK, i * 1.4, 0, j * 0.88);
  }
  // A checker stripe down each side, and its lights.
  for (const j of [-1, 1]) {
    for (let n = 0; n < 8; n++) k.deco(0.25, 0.12, 0.04, n % 2 ? C.cream : BLACK, -0.9 + n * 0.25, 0.75, j * 0.96);
  }
  for (const j of [-1, 1]) {
    glow(k, 0.06, 0.18, 0.4, '#fff6dc', 2.21, 0.72, j * 0.6);
    k.deco(0.06, 0.18, 0.36, '#d9463a', -2.21, 0.72, j * 0.6);
  }
  k.deco(0.1, 0.2, 1.8, '#8d97a8', 2.2, 0.32, 0);
  k.deco(0.1, 0.2, 1.8, '#8d97a8', -2.2, 0.32, 0);
});

/** For a flat roof, put down with `y` on it. Its tank is solid enough to hide behind, up on legs `legs` high. */
piece('City', 'ground', 'Water tower', { legs: num(2.2, 1, 5), c: colour('#8a5a36') }, (k, v) => {
  const L = v.legs;
  const H = 2.8;
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) k.off(0.22, L, 0.22, BLACK, i * 1.15, 0, j * 1.15);
  }
  for (const i of [-1, 1]) {
    k.deco(2.5, 0.1, 0.1, BLACK, 0, L * 0.45, i * 1.15);
    k.deco(0.1, 0.1, 2.5, BLACK, i * 1.15, L * 0.45, 0);
  }
  k.off(3.2, 0.2, 3.2, BLACK, 0, L, 0);
  // Round enough from a little way off: two boxes crossed.
  k.off(3, H, 2, v.c, 0, L + 0.2, 0);
  k.off(2, H, 3, v.c, 0, L + 0.2, 0);
  k.off(2.6, H, 2.6, v.c, 0, L + 0.2, 0);
  for (const y of [0.5, 1.4, 2.3]) {
    k.deco(3.06, 0.09, 2.06, BLACK, 0, L + 0.2 + y, 0);
    k.deco(2.06, 0.09, 3.06, BLACK, 0, L + 0.2 + y, 0);
  }
  for (let i = 0; i < 4; i++) {
    const s = 3.2 - i * 0.8;
    k.off(s, 0.32, s, '#5b3a22', 0, L + 0.2 + H + i * 0.32, 0);
  }
  k.deco(0.12, 0.5, 0.12, BLACK, 0, L + 0.2 + H + 1.28, 0);
  // Rungs up one leg, only to look at.
  k.deco(0.06, L + H, 0.5, BLACK, 1.6, 0.2, 0);
});

/**
 * Black steel landings, one a storey, against a wall behind it (to the north) whose face is at z 0, joined by ladders
 * from the street.
 * The last ladder climbs the wall onto the roof 0.7 in from its east end, so a flat roof needs a gap in its parapet
 * there.
 */
piece('City', 'ground', 'Fire escape', { storeys: num(3, 1, 4, 1), w: num(4, 3, 8, 0.5) }, (k, v) => {
  const n = v.storeys;
  const w = v.w;
  const D = 2.3;
  const N = 1;
  const rung = '#4a4d55';
  for (let f = 1; f < n; f++) {
    const y = f * FLOOR;
    const west = (n - 1 - f) % 2 === 0;
    const x0 = west ? -w / 2 + N : -w / 2;
    const x1 = west ? w / 2 : w / 2 - N;
    const cx = (x0 + x1) / 2;
    k.box(x1 - x0, 0.12, D, BLACK, cx, y - 0.12, D / 2);
    for (let x = x0 + 0.25; x < x1; x += 0.25) k.deco(0.04, 0.02, D - 0.1, '#45474e', x, y, D / 2);
    k.rail('x', cx, y, D - 0.06, x1 - x0, [], 1.25, BLACK, 0.06);
    k.rail('z', west ? x1 - 0.03 : x0 + 0.03, y, D / 2, D - 0.12, [], 1.25, BLACK, 0.06);
    for (const x of [x0 + 0.2, x1 - 0.2]) k.deco(0.06, 0.06, D + 0.4, BLACK, x, y - 1.1, D / 2 - 0.2, { rx: 0.62 });
    // Up from the one below, through the gap at this landing's end, out by the railing, so there is a way past it along
    // the wall.
    k.ladder(west ? x0 : x1, D - 0.6, y - FLOOR, y, west ? 'w' : 'e', rung);
  }
  // The last ladder, up the wall.
  k.ladder(w / 2 - 0.7, 0, (n - 1) * FLOOR, n * FLOOR, 's', rung);
});

/**
 * Its bottom is at 0, 0 and opens into whatever is dug to the north; it comes up to the street to the south, two metres
 * for each one of depth.
 */
piece(
  'Connectors',
  'both',
  'Subway entrance',
  { w: num(4, 2, 6, 2), depth: num(3, 3, 6, 0.5), floor: colour('#b9b6ae'), lining: colour(TILE), lamps: yes() },
  (k, v) => {
    const L = v.depth * 2;
    const h = v.w / 2;
    for (let z = 0; z < L; z++) {
      const down = Math.min(v.depth, (L - z) * 0.5);
      k.sink(-h, z, h, z + 1, -down, v.floor);
      if (down < v.depth) k.unroof(-h, z, h, z + 1);
      else k.roof(-h, z, h, z + 1, undefined, v.lining);
      // A light edge on each step.
      if (down < v.depth) k.deco(v.w, 0.04, 0.12, '#e8d9a0', 0, -down, z + 0.06);
    }
    // Tiles down the sides.
    for (const s of [-1, 1]) {
      for (let z = 1; z < L; z++) {
        const top = -Math.min(v.depth, (L - z) * 0.5);
        k.deco(0.04, -top, 1, z % 2 ? v.lining : '#e9e6dd', s * (h - 0.02), top, z + 0.5);
      }
    }
    // Green railings round three sides, open to the street.
    for (const s of [-1, 1]) {
      k.rail('z', s * (h + 0.08), 0, L / 2 + 0.5, L - 1, [], 1, GREEN, 0.1);
      k.deco(0.14, 1.08, 0.14, GREEN, s * (h + 0.08), 0, L - 0.05);
    }
    k.rail('x', 0, 0, 0.92, v.w + 0.26, [], 1, GREEN, 0.1);
    k.deco(v.w * 0.6, 0.5, 0.06, GREEN, 0, 1.15, 0.92);
    k.deco(v.w * 0.24, 0.24, 0.07, C.cream, 0, 1.28, 0.95);
    // Two globe lamps at the top of the steps.
    for (const s of [-1, 1]) {
      k.off(0.14, 2.1, 0.14, GREEN, s * (h + 0.08), 0, L + 0.1);
      glow(k, 0.38, 0.38, 0.38, '#bff0b0', s * (h + 0.08), 2.1, L + 0.1, v.lamps ? 5 : 0);
      k.deco(0.2, 0.1, 0.2, GREEN, s * (h + 0.08), 2.48, L + 0.1);
    }
  },
);

/** A lit panel up on posts, its front to the south and its bottom edge `h` up. */
piece(
  'City',
  'ground',
  'Billboard',
  { w: num(6, 2, 16), h: num(5, 0, 14), c: colour('#ff3d7f'), lit: yes() },
  (k, v) => {
    const H = 3;
    const top = v.h + H;
    if (v.h > 0) {
      for (const i of [-1, 1]) k.off(0.3, v.h, 0.3, BLACK, (i * v.w) / 3, 0, 0);
    }
    k.off(v.w, H, 0.3, v.c, 0, v.h, 0);
    for (const y of [v.h - 0.1, top - 0.1]) k.deco(v.w + 0.2, 0.2, 0.36, BLACK, 0, y, 0);
    // Something written on it, big, both sides.
    for (const s of [-1, 1]) {
      k.deco(v.w * 0.62, 0.5, 0.04, C.cream, -v.w * 0.1 * s, v.h + 1.7, s * 0.17);
      k.deco(v.w * 0.4, 0.34, 0.04, BLACK, -v.w * 0.2 * s, v.h + 0.9, s * 0.17);
      k.deco(0.7, 0.7, 0.04, C.yellow, v.w * 0.36 * s, v.h + 0.8, s * 0.17);
    }
    if (v.h > 1) k.deco(v.w, 0.08, 0.8, BLACK, 0, v.h - 0.3, 0.45);
    if (v.lit) {
      for (const i of [-1, 1]) {
        k.deco(0.06, 0.06, 0.7, BLACK, (i * v.w) / 4, top + 0.1, 0.4);
        glow(k, 0.34, 0.16, 0.22, '#fff0b0', (i * v.w) / 4, top + 0.02, 0.8, 5);
      }
    }
  },
);

/** Low cover, with a striped umbrella over it. */
piece('City', 'ground', 'Food cart', { c: colour('#e9573f') }, (k, v) => {
  k.off(1.8, 0.3, 1, BLACK, 0, 0, 0);
  k.off(2, 0.85, 1.2, STEEL, 0, 0.3, 0);
  k.deco(2.04, 0.12, 1.24, v.c, 0, 0.85, 0);
  k.deco(1.2, 0.42, 0.04, '#41556b', 0.2, 0.42, 0.61);
  for (const i of [-1, 1]) k.deco(0.6, 0.6, 0.16, BLACK, i * 0.6, 0, 0.62);
  k.deco(0.9, 0.08, 0.08, BLACK, -1.4, 0.95, 0);
  k.deco(0.08, 1.5, 0.08, '#d0d0d0', 0.3, 1.15, 0);
  k.deco(2.4, 0.12, 2.4, v.c, 0.3, 2.6, 0);
  for (const i of [-1, 1]) k.deco(0.5, 0.13, 2.42, C.cream, 0.3 + i * 0.6, 2.6, 0);
  k.deco(1.4, 0.12, 1.4, v.c, 0.3, 2.72, 0);
});
