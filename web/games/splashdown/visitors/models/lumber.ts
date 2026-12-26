// The lumberjack contest: two tall poles with a bell each, a heap of logs to climb, a hollow one to run through, a
// cabin, and a beaver who has won everything.
import type { Kit } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  CREAM,
  GOLD,
  INK,
  NAVY,
  PLANK,
  RED,
  SKY,
  STEEL,
  STRAW,
  TEAL,
  TIMBER,
  WHITE,
  both,
  columns,
  disc,
  off,
  pennants,
  rod,
  turned,
  type Flags,
  type P3,
  type Visitor,
} from './parts.ts';

const BARK = '#8a5a34';
const BARK2 = '#774c2a';
const WOOD = '#d9ab6c';
const RING = '#c4924f';
/** A log lying east and west, `l` long and `r` thick, its middle at x, z and resting at y, with rings at its ends. */
function log(k: Kit, [x, y, z]: P3, l: number, r: number, f: Flags = off) {
  const bar = (a: number, h: number, w: number, c: string, up: number, g: Flags) => k.box(a, h, w, c, x, y + up, z, g);
  bar(l, r * 2, r * 1.3, BARK, 0, f);
  bar(l, r * 1.3, r * 2, BARK2, r * 0.35, f);
  bar(l + 0.05, r * 1.7, r * 1.1, WOOD, r * 0.15, { deco: true });
  bar(l + 0.05, r * 1.1, r * 1.7, WOOD, r * 0.45, { deco: true });
  bar(l + 0.08, r * 1.1, r * 1.1, RING, r * 0.45, { deco: true });
  bar(l + 0.1, r * 0.6, r * 0.6, WOOD, r * 0.7, { deco: true });
}
/** The poles they race up. */
const POLES = [
  [-9.2, -7.4],
  [-5.4, -8.8],
] as const;
const HIGH = 12;
function poles(k: Kit) {
  POLES.forEach(([x, z], i) => {
    const c = i ? SKY : RED;
    turned(
      k,
      x,
      0,
      z,
      [
        [0.62, 1.2, BARK],
        [0.5, 3.6, BARK2],
        [0.44, 3.4, BARK],
        [0.38, HIGH - 8.2, BARK2],
      ],
      BARK,
    );
    for (const [y, r] of [
      [2, 0.54],
      [5, 0.48],
      [8.4, 0.42],
      [11.2, 0.42],
    ])
      disc(k, x, y, z, r, 0.4, y > 11 ? GOLD : c, { deco: true });
    for (let j = 0; j < 9; j++)
      k.deco(0.34, 0.1, 0.06, WOOD, x + ((j % 3) - 1) * 0.14, 1.6 + j * 1.05, z + 0.5 - j * 0.013, { rz: 0.4 });
    // A frame at the top for its bell.
    for (const s of both) k.deco(0.1, 0.9, 0.1, TIMBER, x + s * 0.42, HIGH, z);
    k.deco(1.1, 0.14, 0.3, TIMBER, x, HIGH + 0.9, z);
    k.off(0.5, 0.5, 0.5, GOLD, x, HIGH + 0.2, z, { hide: true });
    for (const [a, b] of [
      [1.6, 1.1],
      [-1.4, 1.3],
      [0.2, -1.7],
    ]) {
      rod(k, [x, 7.6, z], [x + a, 0.1, z + b], 0.05, CREAM);
      k.deco(0.2, 0.3, 0.2, c, x + a, 0, z + b);
    }
    k.deco(2.6, 0.1, 2.6, STRAW, x, 0, z);
    word(k, String(i + 1), x, 1.05, z + 0.68, 0.16, WHITE);
  });
}
/** A stepped heap to climb, and somewhere to sit on top of it. */
function heap(k: Kit) {
  const x = 6.6;
  const z = -7.6;
  const r = 0.46;
  for (const [n, y] of [
    [5, 0],
    [4, 0.8],
    [3, 1.6],
    [2, 2.4],
  ]) {
    for (let i = 0; i < n; i++) log(k, [x + (i % 2) * 0.16, y, z + (i - (n - 1) / 2) * 0.96], 7 - (i % 3) * 0.3, r, {});
  }
  for (const s of both) {
    for (const e of both) rod(k, [x + s * 2.4, 0, z + e * 3.1], [x + s * 2.4, 1.3, z + e * 2.3], 0.18, TIMBER);
  }
  k.deco(1, 0.06, 0.7, RED, x - 0.4, 3.32, z);
  for (const s of both) k.deco(1.02, 0.07, 0.1, INK, x - 0.4, 3.32, z + s * 0.2);
}
/** Hollow, mossy, and long enough to be lost in. */
function hollow(k: Kit) {
  const x = 3.2;
  const z = 6.6;
  const l = 9;
  const w = 2.6;
  for (const s of both) {
    k.off(l, 1.8, 0.34, BARK, x, 0.1, z + s * (w / 2));
    k.off(l - 0.3, 0.44, 0.4, BARK2, x, 1.84, z + s * (w / 2 - 0.28));
    k.deco(l + 0.3, 0.7, 0.2, BARK2, x, 0.5, z + s * (w / 2 + 0.24));
  }
  k.box(l, 0.34, w - 0.7, BARK, x, 2.2, z);
  k.deco(l - 0.4, 0.06, 1.5, '#6fae4a', x - 0.3, 2.54, z);
  k.deco(l, 0.04, w - 0.3, WOOD, x, 0, z);
  for (const s of both) {
    const q = x + (s * l) / 2;
    for (const [h, y, d] of [
      [1.7, 0.1, w / 2 - 0.02],
      [0.36, 1.82, w / 2 - 0.34],
    ]) {
      for (const e of both) k.deco(0.08, h, 0.28, WOOD, q, y, z + e * d);
    }
    k.deco(0.08, 0.26, w - 0.8, WOOD, q, 2.24, z);
  }
  for (const [a, b, h] of [
    [-2.6, 1.3, 1.5],
    [1.9, -1.3, 1.2],
    [3.2, 1.2, 0.9],
  ]) {
    k.off(0.4, h, 0.4, BARK2, x + a, 2.3, z + b * 0.5, { deco: true });
    k.deco(0.32, 0.06, 0.32, WOOD, x + a, 2.3 + h, z + b * 0.5);
  }
  k.stairs(x - l / 2 - 0.2, 0, z - 2.1, 1.1, 5, 'e', BARK, 0.5, 0.62);
  k.box(1, 0.2, 1.4, BARK, x - l / 2 + 3, 2.3, z - 1.6);
  // Toadstools, and a door far too small for anyone you have met.
  for (const [a, b, q] of [
    [-4, 1.9, 0.5],
    [-3.4, 2.1, 0.34],
    [2.6, 1.9, 0.44],
  ]) {
    k.deco(q * 0.36, q, q * 0.36, CREAM, x + a, 0, z + b);
    disc(k, x + a, q, z + b, q * 0.62, q * 0.36, RED, { deco: true });
    disc(k, x + a, q * 1.36, z + b, q * 0.4, q * 0.2, RED, { deco: true });
    k.deco(q * 0.2, 0.03, q * 0.2, WHITE, x + a + q * 0.15, q * 1.56, z + b);
  }
  k.deco(0.44, 0.7, 0.08, TEAL, x + 0.6, 0.1, z + 1.55);
  k.deco(0.08, 0.08, 0.06, GOLD, x + 0.74, 0.4, z + 1.61);
  k.deco(0.6, 0.1, 0.24, CREAM, x + 0.6, 0.82, z + 1.6);
}
/** The cabin: its middle, how wide and deep it is, and how high its walls are. */
const CX = -7.8;
const CZ = 0.6;
const WIDE = 5;
const DEEP = 4.6;
const WALLS = 2.5;
/** Its walls, a log at a time, with a door in the front and back and a window at each end. */
function cabinWalls(k: Kit) {
  for (let y = 0; y < WALLS - 0.1; y += 0.5) {
    const c = Math.round(y * 2) % 2 ? BARK : BARK2;
    for (const s of both) {
      for (const e of both) k.off(1.7, 0.5, 0.36, c, CX + e * 1.65, y, CZ + s * (DEEP / 2 - 0.18));
      if (y >= 2) k.off(1.6, 0.5, 0.36, c, CX, y, CZ + s * (DEEP / 2 - 0.18));
      if (y < 0.9 || y > 1.8) {
        k.off(0.36, 0.5, DEEP - 0.7, c, CX + s * (WIDE / 2 - 0.18), y, CZ);
      } else {
        for (const e of both) k.off(0.36, 0.5, 1.2, c, CX + s * (WIDE / 2 - 0.18), y, CZ + e * 1.3);
      }
      for (const e of both) {
        k.deco(0.5, 0.4, 0.4, WOOD, CX + e * (WIDE / 2 + 0.12), y + 0.05, CZ + s * (DEEP / 2 - 0.18));
      }
    }
  }
}
/** A roof of shingles, cut low enough to jump up to from the woodpile. */
function cabinRoof(k: Kit) {
  for (let i = 0; i < 6; i++) {
    for (const s of both) {
      k.box(
        WIDE + 0.9,
        0.26,
        0.62,
        i % 2 ? '#4d7a4a' : '#5b8c56',
        CX,
        WALLS + i * 0.34,
        CZ + s * (DEEP / 2 + 0.24 - i * 0.46),
      );
    }
  }
  k.box(WIDE + 1, 0.24, 0.6, '#3f6a3e', CX, WALLS + 1.96, CZ);
  for (const s of both) {
    for (let i = 0; i < 4; i++)
      k.off(0.3, 0.44, DEEP - 0.8 - i * 1.05, i % 2 ? BARK : BARK2, CX + s * (WIDE / 2 - 0.2), WALLS + i * 0.44, CZ);
  }
  k.off(0.8, 2.4, 0.8, '#8f8a80', CX - 1.5, WALLS + 0.6, CZ - 0.9);
  k.deco(1, 0.2, 1, '#a5a093', CX - 1.5, WALLS + 3, CZ - 0.9);
}
/** Where the rules are kept, and the pancakes. */
function cabinInside(k: Kit) {
  k.deco(4.2, 0.03, 3.8, WOOD, CX, 0, CZ);
  k.off(1.5, 0.8, 0.8, PLANK, CX - 1.3, 0, CZ + 1.2);
  for (let i = 0; i < 9; i++)
    disc(k, CX - 1.3, 0.8 + i * 0.07, CZ + 1.2, 0.27 - (i % 3) * 0.01, 0.06, i % 2 ? '#e0a85a' : '#c98d3f', {
      deco: true,
    });
  k.deco(0.2, 0.06, 0.2, '#ffe08a', CX - 1.3, 1.44, CZ + 1.2);
  k.deco(0.7, 0.6, 1.6, RED, CX - 1.7, 0, CZ - 1);
  k.deco(0.72, 0.12, 0.5, WHITE, CX - 1.7, 0.6, CZ - 1.5);
}
function woodpile(k: Kit) {
  k.off(1.4, 0.8, 0.9, BARK, CX + 2, 0, CZ + DEEP / 2 + 0.6);
  k.off(1.2, 1.5, 0.7, BARK2, CX + 1.9, 0, CZ + DEEP / 2 + 0.5);
  for (let i = 0; i < 9; i++)
    k.deco(
      0.3,
      0.3,
      0.04,
      i % 2 ? WOOD : RING,
      CX + 1.5 + (i % 3) * 0.42,
      0.1 + Math.floor(i / 3) * 0.44,
      CZ + DEEP / 2 + 0.9 + (i < 6 ? 0.17 : 0.0),
    );
}
/** Carved with a saw out of one tree: a bear, waving. */
const BX = 8.7;
const BZ = 0.8;
const FUR = '#b5793f';
const PAWS = '#9a6230';
function bear(k: Kit) {
  turned(
    k,
    BX,
    0,
    BZ,
    [
      [1.05, 0.5, BARK],
      [0.95, 0.1, WOOD],
    ],
    BARK,
  );
  for (const s of both) {
    k.off(0.6, 0.7, 0.8, PAWS, BX + s * 0.38, 0.6, BZ + 0.06);
    k.deco(0.5, 0.24, 0.34, PAWS, BX + s * 0.4, 0.6, BZ + 0.55);
  }
  k.off(1.4, 1.5, 1.05, FUR, BX, 1.2, BZ);
  k.deco(0.95, 1.2, 0.1, WOOD, BX, 1.3, BZ + 0.52);
  k.off(1.05, 0.85, 0.9, FUR, BX, 2.7, BZ + 0.04);
  k.deco(0.5, 0.36, 0.3, WOOD, BX, 2.8, BZ + 0.55);
  k.deco(0.2, 0.14, 0.1, INK, BX, 3.02, BZ + 0.7);
  for (const s of both) {
    k.deco(0.3, 0.3, 0.2, PAWS, BX + s * 0.42, 3.48, BZ);
    k.deco(0.1, 0.13, 0.06, INK, BX + s * 0.24, 3.2, BZ + 0.49);
  }
  rod(k, [BX - 0.75, 2.4, BZ + 0.1], [BX - 1.35, 3.5, BZ + 0.2], 0.4, FUR);
  k.deco(0.46, 0.4, 0.4, PAWS, BX - 1.4, 3.4, BZ + 0.2);
  rod(k, [BX + 0.75, 2.4, BZ + 0.1], [BX + 1, 1.5, BZ + 0.4], 0.4, FUR);
  for (let i = 0; i < 10; i++)
    k.deco(0.18, 0.05, 0.1, WOOD, BX - 1.3 + ((i * 7) % 26) / 10, 0, BZ + 1 + ((i * 3) % 10) / 10, { ry: i });
}
/** An axe in a stump, for scale. */
function axe(k: Kit) {
  disc(k, 0.2, 0, -4.4, 1.15, 0.95, BARK, off);
  disc(k, 0.2, 0.95, -4.4, 1.05, 0.05, WOOD, { deco: true });
  disc(k, 0.2, 1, -4.4, 0.6, 0.02, RING, { deco: true });
  rod(k, [0.1, 1.9, -4.4], [3.1, 4.7, -4.4], 0.28, PLANK);
  k.deco(1.5, 0.95, 0.34, STEEL, -0.35, 1.02, -4.4, { rz: 0.72 });
  k.deco(0.4, 1.35, 0.2, WHITE, -0.82, 0.75, -4.4, { rz: 0.72 });
  k.off(0.5, 1, 0.4, STEEL, 0, 1, -4.4, { hide: true });
}
/** First, second and third, and the sign. */
function prizes(k: Kit) {
  const x = -4.8;
  const z = 8;
  for (const [dx, h, c, n] of [
    [0, 1.05, GOLD, '1'],
    [-1.4, 0.7, '#c3cad3', '2'],
    [1.4, 0.45, '#c98d4d', '3'],
  ] as const) {
    k.box(1.36, h, 1.3, c, x + dx, 0, z);
    word(k, n, x + dx, h / 2, z + 0.68, Math.min(0.14, h * 0.14), INK);
  }
  axe(k);
  k.off(3.4, 1.2, 0.14, TIMBER, 0.6, 1.1, 10.3);
  for (const s of both) k.off(0.2, 2.5, 0.2, BARK, 0.6 + s * 1.5, 0, 10.28);
  word(k, 'TIMBER', 0.6, 1.74, 10.4, 0.125, CREAM);
}
/** A beaver in a checked shirt, her feet at 0, 0, 0. */
function beaver(r: Rig, c: string, arms: number) {
  for (const s of both) r.up(0.18, 0.2, 0.3, INK, s * 0.15, 0, -0.04);
  r.up(0.62, 0.62, 0.5, c, 0, 0.18)
    .up(0.64, 0.07, 0.52, INK, 0, 0.36)
    .up(0.64, 0.07, 0.52, INK, 0, 0.6)
    .up(0.1, 0.62, 0.52, INK, 0, 0.181);
  r.up(0.54, 0.46, 0.48, BARK, 0, 0.8)
    .box(0.34, 0.2, 0.16, '#c99a66', 0, 0.95, -0.28)
    .box(0.12, 0.08, 0.06, INK, 0, 1.05, -0.36)
    .box(0.16, 0.14, 0.04, WHITE, 0, 0.82, -0.34);
  for (const s of both)
    r.box(0.07, 0.09, 0.04, INK, s * 0.15, 1.1, -0.25).box(0.12, 0.12, 0.1, BARK, s * 0.24, 1.28, 0.04);
  for (const s of both)
    r.push()
      .move(s * 0.36, 0.7, 0)
      .rx(arms)
      .box(0.16, 0.42, 0.18, c, 0, -0.16)
      .box(0.16, 0.14, 0.18, BARK, 0, -0.4)
      .pop();
  r.push().move(0, 0.2, 0.34).rx(1.1).box(0.44, 0.75, 0.1, '#5a3a26', 0, 0.3).pop();
}
/** The trough the log they run on turns in. */
function trough(k: Kit) {
  for (const s of both) {
    rod(k, [1 + s * 1.9, 0, 0.6], [1 + s * 1.9, 1.05, 1.5], 0.2, TIMBER);
    rod(k, [1 + s * 1.9, 0, 2.4], [1 + s * 1.9, 1.05, 1.5], 0.2, TIMBER);
  }
  k.off(3.6, 0.9, 0.9, BARK, 1, 0.7, 1.5, { hide: true });
}
/** A log half sawn, on its horse. */
function sawnLog(k: Kit) {
  log(k, [4.9, 0.7, -1.7], 3, 0.4);
  for (const s of both) {
    for (const e of both) rod(k, [4.9 + s * 1, 0, -1.7 + e * 0.6], [4.9 + s * 1, 1.3, -1.7 - e * 0.4], 0.14, PLANK);
  }
  columns(k, 0.8, 0.4, (x, z) => (Math.hypot(x, z) < 0.7 ? [WOOD, 0, 0.12] : null), { deco: true }, 4.9, -1.7);
}
/** Pennants, and the poles they need. */
function lines(k: Kit) {
  pennants(k, [-9.2, 6.4, -7], [-7.8, 4.7, 0.6], 0.6);
  pennants(k, [-5.4, 6.4, -8.4], [0.2, 4.6, -7.6], 0.8, 0.9, [RED, WHITE]);
  pennants(k, [-1, 2.4, 10.28], [-6.6, 2.6, 9.6], 0.3);
  k.off(0.16, 2.7, 0.16, BARK, -6.6, 0, 9.6);
  k.off(0.16, 4.7, 0.16, BARK, 0.2, 0, -7.6);
}
/** The bells at the top of the poles, which swing when they are splatted. */
function drawBells(r: Rig, since: (n: number) => number) {
  for (const i of [0, 1]) {
    const s = since(i);
    const a = s < 3 ? Math.sin(s * 12) * 0.7 * (1 - s / 3) : 0;
    r.push()
      .move(POLES[i][0], HIGH + 0.9, POLES[i][1])
      .rz(a)
      .box(0.3, 0.16, 0.3, GOLD, 0, -0.14)
      .box(0.46, 0.3, 0.46, GOLD, 0, -0.34)
      .box(0.6, 0.1, 0.6, GOLD, 0, -0.52)
      .box(0.12, 0.14, 0.12, INK, 0, -0.62)
      .pop();
  }
}
/** The log goes round, and she goes nowhere, very fast. */
function drawRunners(r: Rig, t: number) {
  const a = t * 3.2;
  r.push().move(1, 1.15, 1.5).rx(a);
  r.box(3.7, 0.9, 0.6, BARK).box(3.7, 0.6, 0.9, BARK2).box(3.76, 0.6, 0.6, WOOD).box(3.8, 0.24, 0.24, RING);
  r.pop();
  r.push()
    .move(1.5, 1.6 + Math.abs(Math.sin(t * 9)) * 0.08, 1.5)
    .ry(Math.PI);
  beaver(r, RED, 1.2 + Math.sin(t * 9) * 0.3);
  r.pop();
  r.push()
    .move(0.2, 1.6 + Math.abs(Math.cos(t * 9)) * 0.08, 1.5)
    .ry(Math.PI + 0.2);
  beaver(r, NAVY, -1.2 + Math.sin(t * 7) * 0.5);
  r.pop();
}
/** Two on the saw. */
function drawSawyers(r: Rig, t: number) {
  const s = Math.sin(t * 3.4) * 0.3;
  r.push()
    .move(4.9, 1.24, -1.7 + s)
    .box(0.05, 0.34, 2.9, STEEL)
    .box(0.12, 0.4, 0.12, PLANK, 0, 0.25, 1.4)
    .box(0.12, 0.4, 0.12, PLANK, 0, 0.25, -1.4)
    .pop();
  r.push()
    .move(4.9, 0, 0.15 + s * 0.4)
    .rx(s * -0.5);
  beaver(r, TEAL, 1.4);
  r.pop();
  r.push()
    .move(4.9, 0, -3.55 + s * 0.4)
    .ry(Math.PI)
    .rx(s * 0.5);
  beaver(r, GOLD, 1.4);
  r.pop();
}
/** The winner, who is also second and third, with her cup. */
function drawWinner(r: Rig, t: number) {
  r.push()
    .move(-4.8, 1.05, 8)
    .ry(Math.PI + Math.sin(t * 0.7) * 0.4);
  beaver(r, RED, 2.7 + Math.sin(t * 5) * 0.2);
  r.box(0.4, 0.34, 0.24, GOLD, 0, 1.86, 0).box(0.6, 0.1, 0.1, GOLD, 0, 1.94, 0).box(0.14, 0.2, 0.14, GOLD, 0, 1.62, 0);
  r.pop();
}

export const lumber: Visitor = {
  id: 'lumber',
  name: 'Lumberjacks',
  c: '#8a5a34',
  on: 'grass',
  build(k) {
    poles(k);
    heap(k);
    hollow(k);
    cabinWalls(k);
    cabinRoof(k);
    cabinInside(k);
    woodpile(k);
    bear(k);
    prizes(k);
    trough(k);
    sawnLog(k);
    lines(k);
  },
  finds: [
    [7.8, 3.32, -7.6, ['goldRifle', 'goldSniper', 'goldMachine']],
    [3.4, 0.04, 6.6, ['smock', 'boots']],
    [-7, 0.03, 0, ['hook', 'radar']],
    [2.6, 0, -3.2, ['paint', 'machine']],
  ],
  answers: [
    { at: [POLES[0][0], HIGH + 0.4, POLES[0][1]], r: 1.6, sound: 'bell' },
    { at: [POLES[1][0], HIGH + 0.4, POLES[1][1]], r: 1.6, sound: 'bell' },
    { at: [BX, 2.4, BZ], r: 1.7, sound: 'roar' },
  ],
  draw(r, t, since) {
    drawBells(r, since);
    drawRunners(r, t);
    drawSawyers(r, t);
    drawWinner(r, t);
  },
};
