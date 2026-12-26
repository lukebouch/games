// Castle Creek's Duck Fair: the golden duck's ducklings and her nest, the mascot parade, the tourney, the maypole and
// the minstrels.
import type { Axis, Kit } from '../kit.ts';
import { BOARD, DARK, INK, IRON, TIMBER, WHITE, both } from './parts.ts';
import { choice, colour, piece } from './piece.ts';
import type { TrackPoint } from '../world.ts';

type Flags = NonNullable<Parameters<Kit['deco']>[7]>;
/** The castle's livery, and the two villages'. */
export const GREEN = '#2f6b46';
export const GILT = '#ffca29';
export const RED = '#f0503c';
export const BLUE = '#2f7de0';
export const CANVAS = '#f4ecd6';
export const STEEL = '#b9c2cc';
export const STONE = '#c8c1b0';
export const STONE2 = '#a9a296';
export const FLOWERS = ['#ff8fb0', WHITE, '#fff06b', '#8ac4ff', '#ff6f61'];
export const YOLK = '#ffd84a';
export const DOWN = '#ffe58a';
export const WING = '#f2bd2c';
export const BILL = '#f78226';
export const LIP = '#e0651c';
export const BLUSH = '#ff9f9a';
export const STRAW = ['#e3c46a', '#d4ab4e', '#efd68a'];
export const lit = { glow: true };

/** A thin box from a to b, along an axis or leaning in one upright plane, so it still fits when its piece is turned. */
export function rod(
  k: Kit,
  [x0, y0, z0]: TrackPoint,
  [x1, y1, z1]: TrackPoint,
  t: number,
  c: string,
  f: Flags = {},
  w = t,
) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dz = z1 - z0;
  const l = Math.hypot(dx, dy, dz);
  const x = (x0 + x1) / 2;
  const y = (y0 + y1 - t) / 2;
  const z = (z0 + z1) / 2;
  if (Math.abs(dx) < 1e-6) k.deco(w, t, l, c, x, y, z, { rx: Math.atan2(-dy, dz), ...f });
  else k.deco(l, t, w, c, x, y, z, { rz: Math.atan2(dy, dx), ...f });
}

// ---- Ducks

/**
 * Draws a box on a creature that faces along x, or along z (front to the south): `u` forward, `v` to its right, `l`
 * long that way. A tilt nose up is `rz`.
 */
export type Part = (l: number, h: number, w: number, c: string, u: number, y: number, v?: number, f?: Flags) => void;
export function facing(k: Kit, ax: Axis, x: number, y0: number, z: number, s = 1): Part {
  return (l, h, w, c, u, y, v = 0, f = {}) => {
    const { rz, ...rest } = f;
    if (ax === 'x') k.deco(l * s, h * s, w * s, c, x + u * s, y0 + y * s, z + v * s, f);
    else k.deco(w * s, h * s, l * s, c, x - v * s, y0 + y * s, z + u * s, rz ? { ...rest, rx: -rz } : rest);
  };
}
/** A duckling, a third of a metre from tail to bill, in a scarf: all but its body, which is drawn as `body` says. */
export function duckling(
  p: Part,
  scarf: string,
  body: (l: number, h: number, w: number, u: number, y: number) => void = (l, h, w, u, y) => p(l, h, w, YOLK, u, y),
) {
  for (const v of both) {
    p(0.07, 0.02, 0.05, '#f59a3c', 0.12, 0, v * 0.05);
    p(0.15, 0.08, 0.03, WING, -0.03, 0.07, v * 0.12);
  }
  body(0.26, 0.15, 0.22, -0.02, 0.02);
  p(0.2, 0.03, 0.16, YOLK, -0.03, 0.17);
  p(0.05, 0.11, 0.18, YOLK, 0.12, 0.04);
  p(0.08, 0.05, 0.1, YOLK, -0.16, 0.12, 0, { rz: -0.5 });
  p(0.16, 0.05, 0.2, scarf, 0.07, 0.14);
  p(0.03, 0.12, 0.06, scarf, -0.01, 0.06, 0.12, { breeze: 0.6 });
}
/** Its head, on top of the scarf: eyes to the front, rosy cheeks and a bill. */
export function head(p: Part) {
  p(0.15, 0.13, 0.15, DOWN, 0.08, 0.18);
  p(0.11, 0.025, 0.11, DOWN, 0.08, 0.305);
  p(0.08, 0.035, 0.1, BILL, 0.19, 0.195);
  p(0.06, 0.02, 0.08, LIP, 0.18, 0.175);
  for (const v of both) {
    p(0.02, 0.04, 0.03, INK, 0.155, 0.235, v * 0.045);
    p(0.02, 0.025, 0.035, BLUSH, 0.152, 0.195, v * 0.064);
  }
}
/** Hats are drawn for a head 2 cm taller, and go down to fit. */
const hat =
  (p: Part): Part =>
  (l, h, w, c, u, y, v, f) =>
    p(l, h, w, c, u, y - 0.02, v, f);
type Look = 'plain' | 'crown' | 'helmet' | 'miner' | 'baker' | 'garland' | 'sailor';
export const HATS: Record<Look, (p: Part, scarf: string) => void> = {
  // A tuft of down sticking up.
  plain: p => {
    p(0.02, 0.06, 0.02, DOWN, 0.07, 0.35);
    p(0.02, 0.05, 0.02, YOLK, 0.1, 0.35, 0, { rz: -0.5 });
  },
  crown: p => {
    p(0.12, 0.035, 0.12, GILT, 0.08, 0.35);
    for (const a of both) {
      for (const b of both) p(0.025, 0.04, 0.025, GILT, 0.08 + a * 0.048, 0.385, b * 0.048);
    }
    p(0.012, 0.025, 0.025, RED, 0.141, 0.355);
    for (const v of both) p(0.012, 0.02, 0.02, BLUE, 0.141, 0.357, v * 0.035);
  },
  // A tilting helm over the eyes, cheek guards and a plume in its colours.
  helmet: (p, scarf) => {
    p(0.17, 0.075, 0.17, STEEL, 0.08, 0.3);
    p(0.13, 0.03, 0.13, STEEL, 0.07, 0.375);
    p(0.03, 0.018, 0.18, IRON, 0.16, 0.295);
    for (const v of both) p(0.09, 0.08, 0.02, STEEL, 0.06, 0.22, v * 0.085);
    p(0.025, 0.06, 0.025, IRON, 0.06, 0.4);
    p(0.14, 0.035, 0.03, scarf, 0.0, 0.44, 0, { rz: -0.5 });
    p(0.12, 0.03, 0.035, GILT, -0.01, 0.415, 0, { rz: -0.9 });
  },
  // A miner's hat with its lamp lit.
  miner: p => {
    p(0.19, 0.015, 0.19, '#a8682f', 0.09, 0.33);
    p(0.14, 0.06, 0.14, '#c9853a', 0.08, 0.345);
    p(0.03, 0.05, 0.06, INK, 0.155, 0.35);
    p(0.012, 0.035, 0.045, '#fff3b0', 0.172, 0.357, 0, lit);
  },
  // A tall white cap, a floury bill, and the bun it was taking somewhere.
  baker: p => {
    p(0.13, 0.05, 0.13, WHITE, 0.08, 0.33);
    p(0.17, 0.08, 0.17, WHITE, 0.07, 0.38);
    p(0.12, 0.03, 0.12, WHITE, 0.07, 0.46);
    p(0.03, 0.012, 0.04, WHITE, 0.2, 0.25);
  },
  // Daisies and forget-me-nots in a ring of leaves.
  garland: p => {
    p(0.16, 0.02, 0.16, '#5aa84a', 0.08, 0.34);
    [
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [-1, -1],
      [0, -1],
      [1, -1],
    ].forEach(([a, b], i) => p(0.035, 0.035, 0.035, FLOWERS[i % 4], 0.08 + a * 0.07, 0.35, b * 0.07));
  },
  // A sailor's cap with a ribbon down the back.
  sailor: p => {
    p(0.14, 0.035, 0.14, WHITE, 0.08, 0.355);
    p(0.145, 0.015, 0.145, '#2b4f8a', 0.08, 0.34);
    p(0.02, 0.06, 0.03, '#2b4f8a', 0.0, 0.3);
  },
};

/**
 * One of the golden duck's ducklings, wandered off to somewhere on the map, in a hat for where it got to. A sailor
 * floats where it is put and turns about, bobbing.
 */
piece(
  'Landmarks',
  'ground',
  'Duckling',
  {
    look: choice<Look>('plain', 'plain', 'crown', 'helmet', 'miner', 'baker', 'garland', 'sailor'),
    scarf: colour(GREEN),
  },
  (k, { look, scarf }) => {
    // Its body is low enough to step over, and quacks when paint lands on it. Afloat it is unseen, and the duck is
    // drawn turning above it.
    const p = facing(k, 'z', 0, 0, 0);
    const sailor = look === 'sailor';
    k.box(0.22, 0.15, 0.26, YOLK, 0, 0.02, -0.02, { off: true, voice: 'quack', ...(sailor ? { hide: true } : {}) });
    if (sailor) {
      k.moving({ kind: 'carousel', x: 0, y: 0, z: 0, yaw: 0, bob: 0.05 }, () => {
        duckling(p, scarf);
        head(p);
        HATS.sailor(hat(p), scarf);
      });
      for (const [r, c] of [
        [0.24, '#e8fbff'],
        [0.36, '#c9f3f6'],
      ] as const) {
        for (const s of both) {
          k.deco(r * 2, 0.008, 0.025, c, 0, 0.01, s * r);
          k.deco(0.025, 0.008, r * 2, c, s * r, 0.01, 0);
        }
      }
      return;
    }
    duckling(p, scarf, () => {});
    // Its head tilts as it wonders who you are.
    k.moving({ kind: 'rock', x: 0, y: 0.17, z: 0.08, yaw: 0, axis: 'across', swing: 0.2, rate: 1.1 }, () => {
      head(p);
      HATS[look](hat(p), scarf);
    });
    if (look === 'baker') {
      k.deco(0.09, 0.05, 0.11, '#d9954a', 0.16, 0, 0.12, { ry: 0.4 });
      k.deco(0.07, 0.012, 0.02, '#f3d29a', 0.16, 0.05, 0.12, { ry: 0.4 });
    }
  },
);

/**
 * A timber stand for watching the tourney, 12 by 5, its front to the south. Its deck is at 2 with two rows of benches,
 * its front rail 1.1 high is cover to anyone crouching, and stairs come up at each front corner. Under it you crawl
 * among posts. A striped `c` canopy over it on posts.
 */
piece('Landmarks', 'ground', 'Grandstand', { c: colour(RED) }, (k, { c }) => {
  const Y = 2;
  const FRONT = 2.1;
  const BACK = -2.5;
  const END = 4.7;
  // The deck: full width behind, between the stairs in front. Its timbers come down to 1.6, so underneath is for
  // crouching.
  k.box(12.32, 0.4, 2.6, BOARD, 0, Y - 0.4, -1.2);
  k.box(END * 2, 0.4, FRONT - 0.1, BOARD, 0, Y - 0.4, (FRONT + 0.1) / 2);
  for (let x = -5.5; x <= 5.6; x += 0.5) {
    const edge = Math.abs(x) < END ? FRONT : 0.1;
    k.deco(0.04, 0.012, edge - BACK, DARK, x, Y, (edge + BACK) / 2);
  }
  for (const s of both) k.stairs(s * 5.35, 0, 2.2, 1.3, 4, 'n', BOARD);
  const posts = [-5.85, -4, -2, 0, 2, 4, 5.85];
  for (const x of posts) {
    for (const z of [BACK + 0.15, -0.1, FRONT - 0.15]) {
      if (Math.abs(x) < 4.7 || z < 0) k.off(0.24, Y - 0.4, 0.24, TIMBER, x, 0, z);
    }
  }
  // Braces between the posts front and back, leaning alternately.
  for (const z of [BACK + 0.15, FRONT - 0.15]) {
    for (let i = 0; i < 6; i++) {
      const a = posts[i] + 0.12;
      const b = posts[i + 1] - 0.12;
      if (z > 0 && (i === 0 || i === 5)) continue;
      rod(k, [i % 2 ? b : a, 0.3, z], [i % 2 ? a : b, 1.45, z], 0.1, DARK);
    }
  }
  // Rails: boarded, green with a gold cap in front, plain at the back and sides. Gaps only where the stairs come up.
  k.off(END * 2, 1.1, 0.16, GREEN, 0, Y, FRONT - 0.08);
  k.off(12.32, 1.1, 0.16, TIMBER, 0, Y, BACK + 0.08);
  for (const s of both) {
    k.off(0.16, 1.1, 2.2, TIMBER, s * 6.08, Y, -1.3);
    k.off(0.16, 1.1, 1.3, TIMBER, s * (END - 0.08), Y, 1.4);
  }
  k.deco(END * 2 + 0.1, 0.1, 0.28, GILT, 0, Y + 1.1, FRONT - 0.08);
  for (let x = -4.2; x < 4.3; x += 0.7) {
    if (Math.abs(x) > 0.9) k.deco(0.06, 0.9, 0.04, '#24573a', x, Y + 0.1, FRONT + 0.01);
  }
  k.deco(END * 2, 0.08, 0.04, GILT, 0, Y + 0.18, FRONT + 0.01);
  // The gold duck in the middle of the front, in profile.
  const duck = facing(k, 'x', 0, Y + 0.25, FRONT + 0.05, 1.4);
  duck(0.5, 0.26, 0.02, GILT, -0.02, 0);
  duck(0.12, 0.1, 0.02, GILT, -0.3, 0.18, 0, { rz: -0.5 });
  duck(0.16, 0.2, 0.02, GILT, 0.17, 0.22);
  duck(0.22, 0.18, 0.02, GILT, 0.2, 0.36);
  duck(0.14, 0.06, 0.02, BILL, 0.37, 0.42);
  duck(0.04, 0.04, 0.02, INK, 0.26, 0.46, 0.012);
  duck(0.28, 0.1, 0.02, '#e3a92f', -0.05, 0.1, 0.012);
  // Swags along the deck's edge below, green and gold by turns.
  for (let x = -4.2, i = 0; x < 4.3; x += 1.2, i++) {
    k.deco(1.1, 0.24, 0.04, i % 2 ? GILT : GREEN, x, Y - 0.36, FRONT + 0.02);
    k.deco(0.6, 0.12, 0.04, i % 2 ? GILT : GREEN, x, Y - 0.48, FRONT + 0.02);
  }
  // Benches in two rows, the back one higher up the stand's back.
  for (const [z, l] of [
    [-0.6, 8.4],
    [-1.85, 10.6],
  ] as const) {
    k.off(l, 0.45, 0.4, BOARD, 0, Y, z);
    k.deco(l, 0.06, 0.46, TIMBER, 0, Y + 0.45, z);
    for (let x = -l / 2 + 0.5; x < l / 2 - 0.3; x += 1.6) k.deco(0.42, 0.04, 0.38, c, x, Y + 0.51, z);
  }
  // The canopy: posts, and stripes sloping down from the back to the front, with a scalloped edge and pennants.
  for (const [x, z] of [
    [-5.85, BACK + 0.15],
    [0, BACK + 0.15],
    [5.85, BACK + 0.15],
    [-4.55, FRONT - 0.16],
    [4.55, FRONT - 0.16],
  ])
    k.off(0.18, z < 0 ? 3 : 2.5, 0.18, TIMBER, x, Y, z);
  const slope = 0.5 / 5.1;
  for (let x = -5.7, i = 0; x < 6; x += 0.6, i++)
    k.deco(0.6, 0.05, 5.15, i % 2 ? CANVAS : c, x, Y + 2.75, -0.15, { rx: slope });
  for (let x = -5.7, i = 0; x < 6; x += 0.6, i++) {
    k.deco(0.6, 0.18, 0.04, i % 2 ? CANVAS : c, x, Y + 2.33, 2.42);
    k.deco(0.3, 0.08, 0.04, i % 2 ? CANVAS : c, x, Y + 2.25, 2.42);
  }
  k.deco(12.1, 0.1, 0.12, GILT, 0, Y + 2.52, 2.44);
  k.deco(12.1, 0.16, 0.2, TIMBER, 0, Y + 2.98, BACK);
  for (const s of both) {
    k.deco(0.05, 0.8, 0.05, DARK, s * 4.55, Y + 2.5, FRONT - 0.16);
    k.deco(0.5, 0.24, 0.03, GREEN, s * 4.55 + 0.27, Y + 2.95, FRONT - 0.16, { breeze: 0.7 });
    k.deco(0.3, 0.1, 0.03, GILT, s * 4.55 + 0.65, Y + 3.02, FRONT - 0.16, { breeze: 1 });
  }
});
