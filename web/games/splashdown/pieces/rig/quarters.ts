// Where the rig's crew live.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { beam, disc } from '../thrills/timber.ts';
import { boom, CREAM, INK, ORANGE, RED, RUST, STEEL, STEEL2, TEAL, YEL } from './steel.ts';

const HOUSE_X = -9;
const HOUSE_Z = -4.5;
const HOUSE_WIDE = 9;
const HOUSE_LONG = 12;
const HOUSE_EAST = HOUSE_X + HOUSE_WIDE / 2;
const HOUSE_SOUTH = HOUSE_Z + HOUSE_LONG / 2;

/** Corrugated, with a red band round it, and rust running down from every corner. */
function corrugated(k: Kit) {
  for (const y0 of [0.02, 3]) {
    k.deco(HOUSE_WIDE + 0.1, 0.3, 0.1, RED, HOUSE_X, y0 + 2.6, HOUSE_SOUTH + 0.02);
    k.deco(0.1, 0.3, HOUSE_LONG + 0.1, RED, HOUSE_EAST + 0.02, y0 + 2.6, HOUSE_Z);
    k.deco(HOUSE_WIDE + 0.1, 0.3, 0.1, RED, HOUSE_X, y0 + 2.6, HOUSE_Z - HOUSE_LONG / 2 - 0.02);
    k.deco(0.1, 0.3, HOUSE_LONG + 0.1, RED, HOUSE_X - HOUSE_WIDE / 2 - 0.02, y0 + 2.6, HOUSE_Z);
  }
  for (let i = 0; i < 16; i++) {
    const e = i % 4;
    const u = hash(i, 1, 63) - 0.5;
    const t = 0.3 + 0.7 * hash(i, 2, 63);
    const w = 0.12 + 0.3 * hash(i, 3, 63);
    const Y = (i % 3 ? 3 : 0) + 2.55 - t;
    if (e < 2) k.deco(w, t, 0.03, RUST, HOUSE_X + u * 8.4, Y, e ? HOUSE_SOUTH + 0.01 : HOUSE_Z - HOUSE_LONG / 2 - 0.01);
    else k.deco(0.03, t, w, RUST, e > 2 ? HOUSE_EAST + 0.01 : HOUSE_X - HOUSE_WIDE / 2 - 0.01, Y, HOUSE_Z + u * 11.4);
  }
}

/** Downstairs: the mess, and lockers through at the back. */
function mess(k: Kit) {
  k.wall('x', HOUSE_X, -7.4, HOUSE_WIDE - 0.8, 2.8, [[1.5, 1.5, 0, 2.3]], '#d8cdb4', 0, 0.2, INK);
  for (const q of [0, 1]) {
    const T = -10.4 + q * 3;
    k.off(1.5, 0.12, 0.9, '#b98148', T, 0.72, -0.6);
    k.off(0.3, 0.72, 0.3, STEEL2, T, 0, -0.6);
    for (const side of both) k.box(1.5, 0.42, 0.36, RED, T, 0, -0.6 + side * 0.8);
    k.deco(0.2, 0.22, 0.2, [CREAM, YEL][q], T + 0.3, 0.84, -0.5);
    k.deco(0.34, 0.05, 0.34, CREAM, T - 0.3, 0.84, -0.7);
  }
  k.off(0.7, 1, 2.6, STEEL, HOUSE_EAST - 0.8, 0, -4);
  k.deco(0.72, 0.06, 2.62, CREAM, HOUSE_EAST - 0.8, 1, -4);
  k.deco(0.4, 0.3, 0.5, INK, HOUSE_EAST - 0.75, 1.06, -4.6);
  k.deco(0.24, 0.34, 0.24, RED, HOUSE_EAST - 0.8, 1.06, -3.4);
  k.deco(0.08, 0.9, 1.5, INK, HOUSE_X + 0.4, 1.6, 1.08, { ry: Math.PI / 2 });
  for (let i = 0; i < 6; i++) {
    const L = HOUSE_X - 3.6 + i * 0.75;
    k.off(0.7, 2, 0.6, i % 2 ? TEAL : '#247d80', L, 0, -9.7);
    k.deco(0.06, 0.2, 0.05, YEL, L + 0.2, 1, -9.38);
    for (let j = 0; j < 3; j++) k.deco(0.4, 0.05, 0.03, INK, L, 1.55 + j * 0.12, -9.39);
  }
  for (let i = 0; i < 3; i++) {
    const Y = HOUSE_X + 1.6 + i * 0.75;
    k.deco(0.5, 1.1, 0.16, ORANGE, Y, 0.75, -10);
    k.deco(0.52, 0.1, 0.18, CREAM, Y, 1.1, -10);
    k.deco(0.34, 0.3, 0.2, ORANGE, Y, 1.85, -10);
  }
  k.off(2, 0.9, 0.7, '#8a5b36', HOUSE_X + 2.9, 0, -8);
  k.deco(0.5, 0.2, 0.3, RED, HOUSE_X + 2.6, 0.9, -8);
  k.mark('loot', HOUSE_X - 1, 0, -8.6);
  k.mark('loot', HOUSE_X + 0.6, 0, 0.7);
  k.lamp(HOUSE_X, 2.6, -1.5);
  k.lamp(HOUSE_X, 2.6, -9);
  k.lamp(HOUSE_X, 5.5, -9);
  k.lamp(HOUSE_X, 5.5, 0);
}

/** Upstairs: bunks at the back, and at the front the room it is all run from. */
function controlRoom(k: Kit) {
  k.wall('x', HOUSE_X, -7.4, HOUSE_WIDE - 0.8, 2.7, [[0, 1.5, 0, 2.3]], '#d8cdb4', 3, 0.2, INK);
  k.wall('x', HOUSE_X, -1.9, HOUSE_WIDE - 0.8, 2.7, [[0, 1.6, 0, 2.3]], '#d8cdb4', 3, 0.2, INK);
  for (const side of both) {
    for (const h of [3.3, 4.6]) {
      k.off(1, 0.16, 2, '#8a5b36', HOUSE_X + side * 3.3, h, -9);
      k.deco(0.9, 0.18, 1.9, h < 4 ? '#3f86c9' : RED, HOUSE_X + side * 3.3, h + 0.16, -9);
      k.deco(0.7, 0.16, 0.4, CREAM, HOUSE_X + side * 3.3, h + 0.32, -9.7);
    }
  }
  for (const side of both) {
    for (const e of both) k.off(0.12, 2.3, 0.12, '#74482b', HOUSE_X + side * 2.84, 3, -9 + e * 0.95);
  }
  k.mark('loot', HOUSE_X, 3, -9.2);
  k.off(6, 0.85, 0.8, STEEL2, HOUSE_X, 3, 0.55);
  k.deco(6.1, 0.08, 0.9, INK, HOUSE_X, 3.85, 0.55);
  for (let i = 0; i < 6; i++) {
    k.deco(0.8, 0.5, 0.08, INK, HOUSE_X - 2.5 + i, 3.95, 0.8, { rx: -0.25 });
    k.deco(0.68, 0.38, 0.06, ['#3ad0a0', '#ffb648', '#58b8ff'][i % 3], HOUSE_X - 2.5 + i, 4.01, 0.75, {
      rx: -0.25,
      glow: true,
    });
    for (let j = 0; j < 3; j++)
      k.deco(0.1, 0.06, 0.1, [RED, YEL, '#55e08a'][(i + j) % 3], HOUSE_X - 2.7 + i + j * 0.2, 3.93, 0.35, {
        glow: true,
      });
  }
  for (const side of both) {
    k.off(0.5, 0.5, 0.5, INK, HOUSE_X + side * 1.6, 3, -0.5);
    k.deco(0.5, 0.6, 0.1, INK, HOUSE_X + side * 1.6, 3.5, -0.72);
  }
  k.mark('loot', HOUSE_X + 3.3, 3, -1);
}

/** On top, somewhere to come down on. */
function landingPad(k: Kit, top: number) {
  const PAD_X = HOUSE_X - 0.75;
  for (const [r, c, t] of [
    [3.5, YEL, 0.02],
    [3.2, '#5f7f77', 0.03],
  ] as const)
    disc(k, 'deco', r, t, c, PAD_X, top, HOUSE_Z);
  for (const side of both) k.deco(0.55, 0.045, 3.2, CREAM, PAD_X + side * 0.95, top, HOUSE_Z);
  k.deco(1.5, 0.045, 0.55, CREAM, PAD_X, top, HOUSE_Z);
  for (const side of both) {
    for (const q of both)
      k.deco(
        0.2,
        0.14,
        0.2,
        '#55e08a',
        HOUSE_X + side * (HOUSE_WIDE / 2 - 0.5),
        top,
        HOUSE_Z + q * (HOUSE_LONG / 2 - 0.5),
        { glow: true },
      );
  }
}

/** Nets round it, for hats. */
function nets(k: Kit, top: number) {
  for (const q of both) {
    const zz = HOUSE_Z + q * (HOUSE_LONG / 2 + 0.55);
    k.deco(HOUSE_WIDE, 0.05, 0.05, YEL, HOUSE_X, top - 0.05, zz + q * 0.5);
    for (let i = -4; i <= 4; i++)
      beam(k, [HOUSE_X + i, top - 0.3, zz - q * 0.5], [HOUSE_X + i, top - 0.03, zz + q * 0.5], 0.04, 0.04, CREAM);
  }
  k.deco(0.05, 0.05, HOUSE_LONG, YEL, HOUSE_X - HOUSE_WIDE / 2 - 1.05, top - 0.05, HOUSE_Z);
  for (let i = -5; i <= 5; i++)
    beam(
      k,
      [HOUSE_X - HOUSE_WIDE / 2, top - 0.3, HOUSE_Z + i],
      [HOUSE_X - HOUSE_WIDE / 2 - 1.05, top - 0.03, HOUSE_Z + i],
      0.04,
      0.04,
      CREAM,
    );
}

/** A wind sock, the mast and its dish. */
function windSockAndMast(k: Kit, top: number) {
  k.off(0.14, 3, 0.14, CREAM, HOUSE_X - HOUSE_WIDE / 2 + 0.3, top, HOUSE_SOUTH - 0.3);
  for (let i = 0; i < 4; i++)
    k.deco(
      0.5,
      0.5 - i * 0.08,
      0.5 - i * 0.08,
      i % 2 ? CREAM : ORANGE,
      HOUSE_X - HOUSE_WIDE / 2 + 0.65 + i * 0.5,
      top + 2.5 - i * 0.06,
      HOUSE_SOUTH - 0.3,
      { breeze: 0.3 + i * 0.2 },
    );
  const mastX = HOUSE_EAST - 0.6;
  const mastZ = HOUSE_Z - HOUSE_LONG / 2 + 0.7;
  k.off(0.6, 0.9, 0.6, STEEL2, mastX, top, mastZ);
  boom(k, [mastX, top + 0.8, mastZ], [mastX + 0.01, top + 7.5, mastZ], 0.28, 0.12, 6, RED, CREAM);
  k.deco(0.3, 0.3, 0.3, '#ff4636', mastX, top + 7.5, mastZ, { glow: true });
  for (let i = 0; i < 4; i++)
    k.deco(1.3 - i * 0.3, 0.1, 1.3 - i * 0.3, CREAM, mastX - 0.55 - i * 0.02, top + 2.4 - i * 0.1, mastZ + 0.4, {
      rx: 1.1,
      rz: 0.5,
    });
  k.deco(0.6, 0.3, 0.6, '#fff', mastX, top + 6, mastZ, { hide: true, emit: 'gulls' });
}

export function quarters(k: Kit) {
  const top = k.house(HOUSE_X, HOUSE_Z, HOUSE_WIDE, HOUSE_LONG, {
    fl: 2,
    r: 'flat',
    c: CREAM,
    deck: '#5f7f77',
    floor: '#8a7a66',
    parapet: 0.3,
    stair: 'w',
    inner: false,
    s: [
      [1.8, 1.7, 0, 2.3],
      [-2, 2.2, 1.1, 2.2],
    ],
    n: [[0, 1.8, 1.1, 2.2]],
    e: [
      [4.4, 1.7, 0, 2.3],
      [0, 1.6, 1.1, 2.2],
      [-4.4, 1.6, 1.1, 2.2],
    ],
    w: [
      [4.4, 1.5, 1.1, 2.2],
      [-4.4, 1.5, 1.1, 2.2],
    ],
    up: {
      s: [[0, 6.4, 0.9, 2.3]],
      n: [
        [-2.4, 1.4, 1.1, 2.2],
        [2.4, 1.4, 1.1, 2.2],
      ],
      e: [
        [4.2, 2.6, 0.9, 2.3],
        [-4.4, 1.4, 1.1, 2.2],
      ],
      w: [
        [4.4, 1.4, 1.1, 2.2],
        [-4.4, 1.4, 1.1, 2.2],
      ],
    },
  });
  corrugated(k);
  mess(k);
  controlRoom(k);
  landingPad(k, top);
  nets(k, top);
  windSockAndMast(k, top);
}
