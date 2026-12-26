// The medieval fair: a castle of planks painted to look like stone, a list where two knights ride at each other on
// broomsticks, a catapult, and a sword in a stone that has been sold.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  CREAM,
  DARK,
  GOLD,
  INK,
  IRON,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  STEEL,
  STRAW,
  TEAL,
  TIMBER,
  WHITE,
  ball,
  both,
  disc,
  off,
  pennants,
  rod,
  turned,
  wheel,
  type P3,
  type Visitor,
} from './parts.ts';

const STONE = '#b9b4a8';
const STONE2 = '#a5a093';
const WALK = 2.8;
/** The castle's corners, and its middle. */
const X0 = -9.6;
const X1 = 3.4;
const Z0 = -10;
const Z1 = -2.8;
/** Blocks painted on a wall at z from x0 to x1, standing out to the south, or with `s` -1 to the north. */
function blocks(k: Kit, x0: number, x1: number, z: number, s: number) {
  for (let y = 0.4, j = 0; y < 3.4; y += 0.62, j++) {
    for (let x = x0 + (j % 2) * 0.7 + 0.3; x < x1 - 0.6; x += 1.9) {
      if ((j * 5 + Math.round(x * 3)) % 4) k.deco(0.72, 0.34, 0.05, STONE2, x + 0.36, y, z + s * 0.03);
    }
  }
}
/** The middle of the castle, and how long it is each way. */
const MX = (X0 + X1) / 2;
const MZ = (Z0 + Z1) / 2;
const LONG = X1 - X0;
const DEEP = Z1 - Z0;
/** The top of its walls, and of its keep's. */
const TOP = WALK + 0.9;
const KEEP = 4.5;
/** Merlons along a wall. */
const crown = (k: Kit, ax: 'x' | 'z', x: number, z: number, l: number) =>
  k.merlons(ax, x, z, l, TOP, STONE, [], 0.3, 0.7, 1.4, 0.6);
function walls(k: Kit) {
  // The front with its gate, the sides and the back.
  k.wall('x', MX, Z1, LONG, TOP, [[0, 2.4, 0, 2.6]], STONE, 0, 0.3, DARK);
  k.wall('x', MX, Z0, LONG, TOP, [[-4, 1.2, 0, 2.2]], STONE, 0, 0.3, DARK);
  for (const x of [X0, X1]) k.wall('z', x, MZ, DEEP - 0.3, TOP, [], STONE, 0, 0.3, DARK);
  blocks(k, X0 + 1.6, MX - 1.6, Z1 + 0.15, 1);
  blocks(k, MX + 1.6, X1 - 1.6, Z1 + 0.15, 1);
  blocks(k, X0 + 3, X1 - 0.6, Z0 - 0.15, -1);
  crown(k, 'x', MX, Z1, LONG - 3);
  crown(k, 'x', MX, Z0, LONG - 1);
  for (const x of [X0, X1]) crown(k, 'z', x, MZ, DEEP - 2);
}
/** A walk along the inside of the top, held up on posts, and a stair to it. */
function walk(k: Kit) {
  k.span(X0 + 0.15, WALK - 0.2, Z1 - 1.45, X1 - 0.15, WALK, Z1 - 0.15, PLANK);
  k.span(X1 - 1.45, WALK - 0.2, Z0 + 0.15, X1 - 0.15, WALK, Z1 - 1.45, PLANK);
  for (let i = 0; i < 15; i++) k.deco(0.05, 0.02, 1.3, DARK, X0 + 0.5 + i * 0.87, WALK, Z1 - 0.8);
  k.rail('x', MX - 0.65, WALK, Z1 - 1.4, LONG - 1.7, [], 0.7, TIMBER, 0.1);
  k.rail('z', X1 - 1.4, WALK, MZ - 0.4, DEEP - 2.9, [[-2.05, 1.1]], 0.7, TIMBER, 0.1);
  for (let i = 0; i < 6; i++) {
    const x = X0 + 0.9 + i * 2.2;
    if (Math.abs(x - MX) > 1.3) {
      k.off(0.18, WALK - 0.2, 0.18, TIMBER, x, 0, Z1 - 1.3);
      rod(k, [x, 1.9, Z1 - 1.3], [x + 0.7, WALK - 0.2, Z1 - 1.3], 0.1, TIMBER);
    }
  }
  for (const z of [Z0 + 0.6, Z0 + 3]) k.off(0.18, WALK - 0.2, 0.18, TIMBER, X1 - 1.3, 0, z);
  // Up to it, inside, by a stair along the back.
  k.stairs(X1 - 4.7, 0, Z0 + 0.95, 1.2, 6, 'e', PLANK, WALK / 6, 0.6);
}
/** The gatehouse: a heraldic board, a drawbridge on chains, and a portcullis stuck half way. */
function gatehouse(k: Kit) {
  k.off(4, 1.3, 0.34, RED, MX, WALK + 0.95, Z1 + 0.1);
  k.deco(4.2, 0.16, 0.5, GOLD, MX, WALK + 2.2, Z1 + 0.1);
  word(k, 'YE FAIR', MX, WALK + 1.6, Z1 + 0.3, 0.13, CREAM);
  k.box(2.5, 0.14, 2, TIMBER, MX, 0, Z1 + 1.2);
  for (let i = 0; i < 4; i++) k.deco(2.52, 0.16, 0.06, DARK, MX, 0, Z1 + 0.45 + i * 0.5);
  for (const s of both) rod(k, [MX + s * 1.2, 0.14, Z1 + 2.1], [MX + s * 1.2, 2.7, Z1 + 0.2], 0.06, IRON);
  for (let i = 0; i < 6; i++) k.deco(0.1, 0.8, 0.1, IRON, MX - 1 + i * 0.4, 2, Z1);
  for (const y of [2.15, 2.5]) k.deco(2.4, 0.09, 0.09, IRON, MX, y, Z1);
}
/** Two round towers with hats on at the front. */
function towers(k: Kit) {
  for (const [x, c] of [
    [X0 + 0.2, RED],
    [X1 - 0.2, NAVY],
  ] as const) {
    turned(
      k,
      x,
      0,
      Z1 + 0.35,
      [
        [1.05, 0.5, STONE2],
        [0.92, 4.4],
        [1.15, 0.3, STONE2],
        [1.15, 0.5],
      ],
      STONE,
    );
    let y = 5.7;
    for (let i = 0; i < 7; i++) {
      disc(k, x, y, Z1 + 0.35, 1.3 - i * 0.18, 0.42, c);
      y += 0.42;
    }
    k.deco(0.1, 0.7, 0.1, GOLD, x, y, Z1 + 0.35);
    for (const s of [-0.35, 0.35]) k.deco(0.2, 0.7, 0.06, INK, x + s, 2.9, Z1 + 1.28);
    k.flag(x, y + 0.2, Z1 + 0.35, c === RED ? GOLD : RED);
  }
}
/** Where the keep is, behind. */
const KX = X0 + 2.3;
const KZ = Z0 + 2.2;
/** Merlons round the roof of the keep. */
const keepCrown = (k: Kit, ax: 'x' | 'z', x: number, z: number, l: number, gaps: [at: number, wide: number][] = []) =>
  k.merlons(ax, x, z, l, KEEP, STONE2, gaps, 0.3, 0.8, 1.2, 0.7);
/** The keep: a room, and a roof to hold. */
function keep(k: Kit) {
  k.wall(
    'x',
    KX,
    KZ + 1.85,
    4,
    4.3,
    [
      [0.4, 1.3, 0, 2.2],
      [-1.1, 0.5, 1.2, 2],
    ],
    STONE2,
    0,
    0.3,
    DARK,
  );
  k.wall('x', KX, KZ - 1.85, 4, 4.3, [[0.4, 1.2, 0, 2.2]], STONE2, 0, 0.3, DARK);
  for (const s of both) k.wall('z', KX + s * 1.85, KZ, 3.4, 4.3, [[0, 0.5, 1.2, 2]], STONE2, 0, 0.3, DARK);
  k.slab([KX - 2.2, KZ - 2.2, KX + 2.2, KZ + 2.2], KEEP, PLANK);
  k.deco(4.6, 0.2, 4.6, DARK, KX, 4.14, KZ);
  keepCrown(k, 'x', KX, KZ - 2.05, 4.4);
  keepCrown(k, 'x', KX, KZ + 2.05, 4.4);
  keepCrown(k, 'z', KX - 2.05, KZ, 3.4);
  keepCrown(k, 'z', KX + 2.05, KZ, 3.4, [[0, 1.4]]);
  k.ladder(KX + 2, KZ, 0, KEEP, 'e', GOLD);
  k.deco(3.4, 0.03, 3.4, '#9c8f78', KX, 0, KZ);
}
/** A throne, with a cushion on it that goes off when sat on. */
function throne(k: Kit) {
  k.box(0.9, 0.5, 0.8, GOLD, KX - 1, 0, KZ - 0.9);
  k.off(0.9, 1.7, 0.16, GOLD, KX - 1, 0, KZ - 1.38);
  k.deco(0.7, 0.12, 0.6, PINK, KX - 1, 0.5, KZ - 0.85);
  for (const s of both) k.deco(0.12, 0.3, 0.7, GOLD, KX - 1 + s * 0.42, 0.5, KZ - 0.9);
}
/** The castle, from its walls in to its throne. */
function castle(k: Kit) {
  walls(k);
  walk(k);
  gatehouse(k);
  towers(k);
  keep(k);
  throne(k);
}
/** The list the knights ride along: its middle, and how far they go. */
const LZ = 3.6;
const RIDE = 8.6;
/** The share of each go they spend riding. */
const CHARGE = 0.62;
function list(k: Kit) {
  k.deco(20.4, 0.03, 4, '#c9a468', 0, 0, LZ);
  for (let i = 0; i < 9; i++) k.off(0.16, 1, 0.16, WHITE, -7.2 + i * 1.8, 0, LZ);
  for (let i = 0; i < 16; i++) k.off(0.9, 0.22, 0.1, i % 2 ? RED : CREAM, -6.75 + i * 0.9, 0.7, LZ);
  // Where the quality sits, and the straw for when it goes wrong.
  k.box(5, 0.5, 1.1, PLANK, 0.4, 0, 8.3);
  k.box(5, 1, 1, PLANK, 0.4, 0, 9.3);
  for (const i of both) {
    for (const z of [7.9, 9.7]) k.off(0.12, 3.1, 0.12, GOLD, 0.4 + i * 2.4, 0, z);
  }
  for (let i = 0; i < 10; i++) {
    k.off(0.52, 0.12, 2.3, i % 2 ? CREAM : TEAL, -1.94 + i * 0.52, 3.1, 8.8);
    k.deco(0.5, 0.34, 0.06, i % 2 ? CREAM : TEAL, -1.94 + i * 0.52, 2.8, 7.66);
  }
  for (const [x, z] of [
    [-9.8, 6.6],
    [9.8, 6.6],
    [-9.8, 0.8],
  ]) {
    k.off(1.4, 0.8, 1, STRAW, x, 0, z);
    k.deco(0.1, 0.82, 1.04, DARK, x, 0, z);
  }
}
/** A pavilion, round, striped, and open to the south. */
function pavilion(k: Kit, x: number, z: number, c: string, way: number) {
  k.placed(x, 0, z, way, () => {
    for (const [a, b, ax] of [
      [0, -1.5, 'x'],
      [-1.5, 0, 'z'],
      [1.5, 0, 'z'],
    ] as const) {
      for (let i = 0; i < 4; i++) {
        const u = -0.9 + i * 0.6;
        const stripe = i % 2 ? CREAM : c;
        if (ax === 'x') k.off(0.6, 2.1, 0.14, stripe, a + u, 0, b);
        else k.off(0.14, 2.1, 0.6, stripe, a, 0, b + u);
      }
    }
    for (const s of both) {
      for (const e of both) k.off(0.5, 2.1, 0.5, c, s * 1.28, 0, e * 1.28);
    }
    let y = 2.1;
    for (let i = 0; i < 6; i++) {
      disc(k, 0, y, 0, 1.95 - i * 0.32, 0.34, i % 2 ? CREAM : c, off);
      y += 0.34;
    }
    k.deco(0.1, 0.8, 0.1, GOLD, 0, y, 0);
    k.deco(0.6, 0.3, 0.05, c, 0.32, y + 0.46, 0, { breeze: [0.6, 0.2] });
    for (let i = 0; i < 6; i++) k.deco(0.5, 0.3, 0.06, i % 2 ? c : CREAM, -1.3 + i * 0.52, 1.85, 1.78);
  });
}
/** The catapult, its arm drawn as it goes. */
const CX = 7.4;
const CZ = -6.6;
function catapult(k: Kit) {
  for (const s of both) {
    k.off(3.6, 0.35, 0.3, TIMBER, CX, 0.5, CZ + s * 0.8);
    k.off(0.3, 2.2, 0.3, TIMBER, CX - 0.2, 0.5, CZ + s * 0.8);
    rod(k, [CX - 1.5, 0.8, CZ + s * 0.8], [CX - 0.2, 2.5, CZ + s * 0.8], 0.2, PLANK);
    rod(k, [CX + 1.2, 0.8, CZ + s * 0.8], [CX - 0.2, 2.5, CZ + s * 0.8], 0.2, PLANK);
    for (const e of both) wheel(k, CX + e * 1.3, 0, CZ + s * 1.1, 0.5, DARK, PLANK, 'z', 0.2);
  }
  for (const x of [-1.5, 1.5]) k.off(0.3, 0.3, 1.8, TIMBER, CX + x, 0.55, CZ);
  k.off(0.34, 0.34, 2.1, IRON, CX - 0.2, 2.55, CZ);
  k.deco(0.5, 0.3, 2, RED, CX - 0.5, 2.85, CZ);
  // What it throws, in a heap: cheeses.
  for (const [x, z, y] of [
    [2.6, 0.6, 0],
    [2.6, -0.5, 0],
    [2.6, 0.05, 0.42],
  ])
    disc(k, CX + x, y, CZ + z, 0.46, 0.4, y ? '#ffd23f' : GOLD, off);
}
/** One of two knights, on a horse that is a broom with a sock on. */
function knight(r: Rig, c: string, d: string, bob: number) {
  r.push().move(0, bob, 0);
  for (const s of both) r.up(0.22, 0.75, 0.26, STEEL, s * 0.17, 0, s * 0.12);
  r.box(0.62, 0.72, 0.4, c, 0, 1.08).box(0.64, 0.14, 0.42, GOLD, 0, 0.78).box(0.2, 0.3, 0.03, d, 0, 1.12, -0.21);
  r.box(0.46, 0.46, 0.46, STEEL, 0, 1.7).box(0.48, 0.09, 0.1, INK, 0, 1.72, -0.21).box(0.12, 0.5, 0.3, d, 0, 2.1, 0.08);
  r.box(0.2, 0.55, 0.22, STEEL, -0.42, 1.12, -0.05).box(0.2, 0.22, 0.5, STEEL, 0.42, 1.2, -0.2);
  // His lance is a very long feather duster, his shield a tray.
  r.limb(0.45, 1.15, 0.5, 0.1, 1.35, -2.6, 0.08, PLANK);
  r.box(0.34, 0.34, 0.5, PINK, 0.1, 1.36, -2.7);
  r.box(0.06, 0.7, 0.56, d, -0.56, 1.1, -0.2).box(0.08, 0.3, 0.22, GOLD, -0.57, 1.1, -0.2);
  r.limb(0, 0.7, 1, 0, 0.95, -0.9, 0.08, PLANK);
  r.box(0.26, 0.5, 0.3, d, 0, 1.12, -0.95)
    .box(0.22, 0.24, 0.42, d, 0, 1.22, -1.2)
    .box(0.06, 0.1, 0.1, WHITE, 0.13, 1.3, -1.02)
    .box(0.06, 0.1, 0.1, WHITE, -0.13, 1.3, -1.02)
    .box(0.1, 0.5, 0.1, INK, 0, 1.15, -0.78);
  r.box(0.3, 0.3, 0.5, STRAW, 0, 0.66, 1.2);
  r.pop();
}
const SWORD: P3 = [8.6, 0, -1.2];
/** The sword in the stone. */
function swordInStone(k: Kit) {
  const [x, , z] = SWORD;
  k.off(1.5, 0.7, 1.3, '#8f8a80', x, 0, z);
  k.deco(1.1, 0.4, 0.9, '#a5a093', x, 0.7, z);
  k.deco(0.14, 1.1, 0.05, WHITE, x, 1.05, z);
  k.deco(0.56, 0.12, 0.14, GOLD, x, 2, z);
  k.deco(0.1, 0.36, 0.1, RED, x, 2.1, z);
  k.deco(0.18, 0.16, 0.18, GOLD, x, 2.45, z);
  k.deco(0.9, 0.44, 0.05, CREAM, x, 0.3, z + 0.7, { rz: 0.12 });
  word(k, 'SOLD', x, 0.52, z + 0.75, 0.045, RED);
}
/** The stocks. A bear is in them. */
function stocks(k: Kit) {
  k.off(0.18, 1.8, 0.18, TIMBER, 5.2, 0, -0.2);
  k.off(0.18, 1.8, 0.18, TIMBER, 6.8, 0, -0.2);
  k.off(1.8, 0.6, 0.16, PLANK, 6, 0.9, -0.2);
  ball(k, 6, 1.35, 0.05, 0.36, 0.18, () => '#a8703f', { deco: true });
  for (const s of both) {
    k.deco(0.2, 0.2, 0.12, '#a8703f', 6 + s * 0.3, 1.6, 0.05);
    k.deco(0.06, 0.08, 0.05, INK, 6 + s * 0.13, 1.4, 0.42);
    k.deco(0.2, 0.2, 0.2, '#a8703f', 6 + s * 0.58, 1.1, 0.02);
  }
  k.deco(0.2, 0.14, 0.12, CREAM, 6, 1.22, 0.4);
  k.deco(0.5, 0.7, 0.4, '#8f5c30', 6, 0.2, -0.5);
}
/** The two of them come together in the middle, and one or other comes off worse. */
function drawKnights(r: Rig, t: number) {
  const round = (t * 0.16) % 2;
  const back = round > 1;
  const u = round % 1;
  const riding = u < CHARGE;
  const go = riding ? (u / CHARGE) ** 1.5 : 1;
  const x = RIDE * (1 - 2 * go) * (back ? -1 : 1);
  const bob = riding ? Math.abs(Math.sin(t * 9)) * 0.16 : 0;
  r.push()
    .move(-x, 0, LZ - 0.95)
    .ry(back ? Math.PI / 2 : -Math.PI / 2);
  knight(r, RED, GOLD, bob);
  r.pop();
  r.push()
    .move(x, 0, LZ + 0.95)
    .ry(back ? -Math.PI / 2 : Math.PI / 2);
  knight(r, NAVY, CREAM, riding ? Math.abs(Math.cos(t * 9)) * 0.16 : 0);
  r.pop();
}
/** How far up the arm of the catapult is, `s` seconds after it went off. */
function armUp(s: number) {
  if (s < 0.16) return s / 0.16;
  if (s < 1) return 1;
  return s < 3 ? 1 - (s - 1) / 2 : 0;
}
/** Up goes the arm, and away goes a cheese. */
function drawCatapult(r: Rig, s: number) {
  const up = armUp(s);
  r.push()
    .move(CX - 0.2, 2.72, CZ)
    .rz(-0.42 + up * 1.7);
  r.box(4.2, 0.24, 0.26, PLANK, 0.9).box(0.8, 0.2, 0.9, IRON, 2.9, 0.1).box(0.7, 0.8, 0.8, STEEL, -1.1, -0.2);
  if (s > 3) r.box(0.6, 0.34, 0.6, '#ffd23f', 2.9, 0.36);
  r.pop();
  if (s > 0.12 && s < 3) {
    const v = s - 0.12;
    r.push()
      .move(CX - 1.5 - v * 15, 6.4 + v * 9 - 5 * v * v, CZ)
      .rz(v * 9)
      .box(0.84, 0.36, 0.84, '#ffd23f')
      .pop();
  }
}

export const fair: Visitor = {
  id: 'fair',
  name: 'Medieval Fair',
  c: '#b9b4a8',
  build(k) {
    castle(k);
    list(k);
    catapult(k);
    pavilion(k, -7, 9, RED, 2);
    pavilion(k, 7.6, 9, SKY, 2);
    swordInStone(k);
    stocks(k);
    pennants(k, [X0 + 1, 3.9, Z1 + 1.6], [-7, 4.4, 9], 1.4);
    pennants(k, [X1 - 0.6, 3.9, Z1 + 1.6], [7.6, 4.4, 9], 1.4);
  },
  finds: [
    [X0 + 2.6, KEEP, Z0 + 2.4, ['goldSniper', 'goldRifle', 'goldMachine']],
    [X0 + 2.7, 0.03, Z0 + 2.4, ['smock', 'radar']],
    [-7, 0, 9, ['boots', 'sentry']],
    [X1 - 2.6, 0, Z0 + 4, ['paint', 'grenades']],
  ],
  answers: [
    { at: [CX, 1.8, CZ], r: 2.2, sound: 'boom' },
    { at: [0, 1, LZ], r: 1.6, sound: 'horn' },
  ],
  draw(r, t, since) {
    drawKnights(r, t);
    drawCatapult(r, since(0));
  },
};
