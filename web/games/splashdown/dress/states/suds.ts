// Somebody has tipped a box of washing powder down a geyser at Geyser Basin. There is foam to walk into and be lost in
// all over the basin, bubbles going up from it that show from right across the island, and a bear in the big pool, who
// was in there already.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  CREAM,
  GOLD,
  INK,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  TEAL,
  TIMBER,
  WHITE,
  both,
  disc,
} from '../../visitors/models/parts.ts';
import { chance, type Ground, type State } from '../state.ts';
import { gurgle, growl, squeak } from '../sounds.ts';

const GROUND = 10.5;
const FOAM = ['#ffffff', '#f4fbff', '#e9f6fd', '#fdf3f8', '#eef6ff'];
/**
 * Banks of it: the middle, how far out, how high and in how many lumps. The three highest are over what it came out of.
 */
const BANKS: readonly (readonly [x: number, z: number, r: number, tall: number, n: number])[] = [
  [-96, 65, 4.6, 3.2, 74],
  [-119, 68, 4, 2.9, 60],
  [-83.4, 48, 3.6, 2.6, 46],
  [-108.5, 61.5, 3.4, 1.9, 40],
  [-91.5, 57.2, 3.2, 1.8, 36],
  [-101, 47.8, 2.8, 1.5, 30],
  [-111.4, 52, 2.4, 1.7, 26],
  [-86.6, 70.4, 2.6, 1.6, 28],
  [-78.6, 63.6, 2.4, 1.5, 24],
  [-104.5, 70.6, 2.8, 1.8, 32],
  [-112.8, 73.8, 2.6, 1.4, 24],
  [-90.6, 50.6, 1.9, 1.2, 16],
];
const DUCK = [-100.8, 10.3, 54.6] as const;
const BEAR = [-107.2, 9.95, 56.4] as const;

function foam(k: Kit, ground: Ground) {
  const rnd = chance(77);
  for (const [X, Z, r, tall, n] of BANKS) {
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996;
      const d = Math.sqrt((i + 0.4) / n);
      const h = tall * Math.max(0.16, 1 - d * d * 0.95);
      const s = (0.75 + 0.8 * rnd()) * (1.12 - 0.5 * d);
      const x = X + Math.cos(a) * d * r;
      const z = Z + Math.sin(a) * d * r;
      const g = Math.max(ground(x, z), 10.2);
      k.veil(s, Math.max(0.5, h * rnd(0.7, 1)), s * rnd(0.85, 1.15), FOAM[i % 5], x, g - 0.1, z, { ry: rnd(0, 1.5) });
      if (i % 2)
        k.deco(
          s * 0.55,
          s * 0.55,
          s * 0.55,
          FOAM[(i + 2) % 5],
          x + rnd(-0.4, 0.4),
          g + h * rnd(0.7, 0.95),
          z + rnd(-0.4, 0.4),
          { ry: rnd(0, 1.5), rx: rnd(0, 0.8), breeze: 0.3 },
        );
    }
    // Loose tufts that have blown off it.
    for (let i = 0; i < 7; i++) {
      const a = rnd(0, 6.28);
      const d = r + rnd(0.3, 2.2);
      const x = X + Math.cos(a) * d;
      const z = Z + Math.sin(a) * d;
      const s = rnd(0.25, 0.6);
      k.deco(s, s * 0.6, s, FOAM[i % 5], x, Math.max(ground(x, z), 10.3), z, { ry: a, breeze: 0.4 });
    }
    // One lump that robots can't see through, however the small ones lie.
    k.veil(r * 1.5, tall * 0.75, r * 1.5, FOAM[0], X, GROUND - 0.3, Z, { hide: true });
  }
}
/** The box, by the geyser it went into. NEW: IT NEVER STOPS. */
function box(k: Kit) {
  k.placed(-91.6, GROUND, 67.6, 3, () => {
    k.off(2.2, 3.3, 1.3, SKY, 0, 0, 0);
    k.deco(2.24, 0.5, 1.34, NAVY, 0, 0, 0);
    k.deco(2.24, 0.12, 1.34, GOLD, 0, 0.5, 0);
    for (const [a, b, c, d] of [
      [1.7, 1, 0, 0],
      [1.3, 1.36, 0, -0.18],
      [1.36, 0.7, 0, 0.15],
    ])
      k.deco(a, b, 0.05, RED, c, 1.72 + d, 0.66);
    word(k, 'SUDS', 0, 2.2, 0.72, 0.11, WHITE);
    word(k, 'NEW', 0.62, 3, 0.68, 0.055, GOLD);
    word(k, 'TOO MUCH', 0, 0.86, 0.68, 0.045, WHITE);
    k.deco(1.1, 0.9, 0.06, SKY, -0.62, 3.2, -0.2, { rx: -0.9 });
    k.deco(1.9, 0.12, 1, WHITE, 0, 3.24, 0);
    for (let i = 0; i < 9; i++)
      k.deco(0.3, 0.16, 0.3, i % 3 ? WHITE : '#bfe0f7', -0.8 + (i % 5) * 0.4, 0, 0.9 + (i % 3) * 0.26, { ry: i });
  });
}
const FUR = '#7a5136';
const DARK_FUR = '#6a4530';
function bear(k: Kit) {
  const [bx, by, bz] = BEAR;
  k.placed(bx, by, bz, 0, () => {
    k.off(1.7, 1.5, 1.3, FUR, 0, 0, 0);
    k.deco(1.1, 1.1, 0.12, '#a87a52', 0, 0.3, 0.64);
    k.off(1.05, 0.92, 0.92, FUR, 0, 1.45, 0.12);
    k.deco(0.58, 0.44, 0.4, '#c9a27c', 0, 1.55, 0.7);
    k.deco(0.26, 0.18, 0.12, INK, 0, 1.84, 0.9);
    k.deco(0.3, 0.06, 0.06, DARK_FUR, 0, 1.62, 0.9);
    for (const s of both) {
      k.deco(0.12, 0.05, 0.04, INK, s * 0.26, 2.02, 0.59);
      k.deco(0.28, 0.28, 0.16, DARK_FUR, s * 0.46, 2.22, 0);
    }
    k.deco(0.48, 0.95, 0.5, FUR, 1.02, 0.25, 0.2, { rz: 0.5 });
    disc(k, 0, 2.3, 0.05, 0.62, 0.12, PINK, { deco: true });
    k.deco(0.96, 0.34, 0.9, PINK, 0, 2.36, 0.05);
    for (let i = 0; i < 7; i++)
      k.deco(0.12, 0.12, 0.04, WHITE, -0.36 + (i % 4) * 0.24, 2.42 + (i > 3 ? 0.14 : 0), 0.52);
    for (let i = 0; i < 12; i++) {
      const a = i * 0.52;
      const q = 0.36 + 0.14 * (i % 3);
      k.deco(q, q, q, FOAM[i % 5], Math.cos(a) * 1.35, 0.24, Math.sin(a) * 1.15, { ry: a });
    }
  });
}
/** What the bear has with it on the side. */
function besideBear(k: Kit) {
  k.off(0.7, 0.5, 0.5, PLANK, -109.6, GROUND, 59.6);
  k.deco(0.2, 0.34, 0.2, TEAL, -109.75, GROUND + 0.5, 59.6);
  k.deco(0.3, 0.12, 0.2, PINK, -109.4, GROUND + 0.5, 59.65);
  for (const s of both) k.deco(0.3, 0.1, 0.5, GOLD, -110.6 + s * 0.22, GROUND, 59.4, { ry: s * 0.2 });
}
/** Towels, on a rail by the wash house, which has given up. */
function towels(k: Kit) {
  k.off(0.1, 1.5, 0.1, TIMBER, -96.6, GROUND, 45.6);
  k.off(0.1, 1.5, 0.1, TIMBER, -92.6, GROUND, 45.6);
  k.deco(4, 0.08, 0.08, TIMBER, -94.6, GROUND + 1.42, 45.6);
  [RED, CREAM, TEAL, PINK].forEach((c, i) => {
    k.deco(0.8, 1.05, 0.12, c, -96 + i * 0.92, GROUND + 0.4, 45.6, { breeze: [0.7, 0] });
    k.deco(0.82, 0.1, 0.13, WHITE, -96 + i * 0.92, GROUND + 0.55, 45.6, { breeze: [0.6, 0.6] });
  });
}
function build(k: Kit, ground: Ground) {
  foam(k, ground);
  box(k);
  bear(k);
  besideBear(k);
  towels(k);
  // The duck floats: hard enough to stand on, and soft enough not to be stood on for long.
  k.box(1.7, 0.94, 1.7, GOLD, DUCK[0], DUCK[1] - 0.3, DUCK[2], { hide: true });
  k.mark('bounce', DUCK[0], DUCK[1] + 0.65, DUCK[2], { n: 7, is: 'duck' });
}
/**
 * Bubbles off every bank, up over the trees and away on the wind. Nearly all of them are over what somebody stands close
 * to, and only the biggest farther off.
 */
function drawBubbles(r: Rig, t: number, near: boolean) {
  for (let i = 0; i < (near ? 72 : 40); i++) {
    const [x, z, R, tall] = BANKS[i % (i % 3 ? 3 : BANKS.length)];
    const up = 0.055 + 0.03 * ((i * 0.618) % 1);
    const u = (t * up + i * 0.137) % 1;
    const a = i * 2.4;
    const big = 0.24 + 0.62 * ((i * 0.37) % 1);
    const s = big * Math.min(1, u * 9) * (u > 0.96 ? (1 - u) * 25 : 1);
    r.push()
      .move(
        x + Math.cos(a) * R * 0.6 + u * 11 + Math.sin(t * 0.9 + i) * 0.5,
        GROUND + tall * 0.7 + u * 17,
        z + Math.sin(a) * R * 0.6 + u * 4 + Math.cos(t * 0.7 + i) * 0.5,
      )
      .ry(a + t * 0.6)
      .rx(0.6 + t * 0.4)
      .box(s, s, s, ['#dff3ff', '#ffe3f1', '#e6fff2', '#f1e9ff'][i % 4]);
    if (near) r.box(s * 0.24, s * 0.24, s * 1.03, '#ffffff', s * 0.2, s * 0.22, 0);
    r.pop();
  }
}
/** The bear does its back, or stops and looks at whoever did that, `s` seconds ago. */
function drawBear(r: Rig, t: number, s: number) {
  const [bx, by, bz] = BEAR;
  const cross = s < 1.8;
  const scrub = cross ? 0 : Math.sin(t * 5) * 0.28;
  r.push()
    .move(bx - 0.95, by + 1.35, bz)
    .rz(cross ? 1.1 : -0.5 + scrub * 0.4)
    .rx(-0.4 + scrub)
    .box(0.46, 0.5, 0.95, FUR, 0, 0.1, -0.2)
    .box(0.09, 0.09, 1.9, PLANK, 0, 0.5, -0.55)
    .box(0.34, 0.2, 0.5, WHITE, 0, 0.5, -1.5)
    .box(0.36, 0.1, 0.52, SKY, 0, 0.62, -1.5)
    .pop();
}
export const suds: State = {
  id: 'suds',
  on: d => (d.weather === 'storm' ? 0.4 : d.season === 'winter' ? 0.8 : 1),
  at: [-100, 11, 59],
  r: 25,
  build,
  finds: [
    [-96, GROUND, 61.6, ['bubbles', 'bubbles', 'smock']],
    [-115.8, GROUND, 65.4, ['bubbles', 'smoke', 'fins']],
    [-86.4, GROUND, 46.4, ['bubbles', 'grenades', 'hook']],
  ],
  answers: [
    { at: [BEAR[0], BEAR[1] + 1.4, BEAR[2]], r: 1.7, sound: growl, lasts: 1.8 },
    { at: [DUCK[0], DUCK[1] + 1, DUCK[2]], r: 1.6, sound: squeak, lasts: 0.8 },
  ],
  hums: [
    { at: [-96, 11, 65], every: [0.9, 2.4], far: 28, loud: 0.7, sound: gurgle },
    { at: [-119, 11, 68], every: [1.1, 2.8], far: 26, loud: 0.7, sound: gurgle },
    { at: [BEAR[0], 11.5, BEAR[2]], every: [7, 13], far: 22, loud: 0.45, sound: growl },
  ],
  draw(r, t, since, [ex, , ez]) {
    drawBubbles(r, t, Math.hypot(ex + 100, ez - 59) < 70);
    drawBear(r, t, since(0));
  },
};
