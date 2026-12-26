// The shrine in the desert.
import { hash, type Kit } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { FLOOR, plan, TAU } from './shrine.ts';

const SANDSTONE = ['#dcb77e', '#e8c891', '#cda468', '#f0d6a4'];
const RED = '#c8553d';
const BLUE = '#2f7fa8';
const GOLD = '#f2c14a';
const INK = '#6b4326';
const SAND = ['#ecd29a', '#e4c588', '#f3dcab'];
const desertHash = (i: number) => hash(i, 7, 239);
const WALL = -3.28;
/** A daub of paint on the picture at `x`, `u` along it and `v` up. */
const daub = (k: Kit, x: number, u: number, v: number, w: number, h: number, c: string, rz = 0) =>
  k.deco(w, h, 0.04, c, x + u, 0.95 + v, WALL + 0.03, rz ? { rz } : {});

/** The one the story is about, with their arms in the air if `up`. */
function somebody(k: Kit, x: number, u: number, v: number, up = 0) {
  daub(k, x, u, v, 0.09, 0.26, INK);
  daub(k, x, u + 0.12, v, 0.09, 0.26, INK);
  daub(k, x, u + 0.06, v + 0.24, 0.24, 0.28, BLUE);
  daub(k, x, u + 0.06, v + 0.54, 0.18, 0.18, INK);
  for (const side of both)
    daub(k, x, u + 0.06 + side * 0.17, v + (up ? 0.42 : 0.24), 0.07, 0.26, INK, side * (up ? -0.35 : 0.3));
}

function fallsFromTheSky(k: Kit, x: number) {
  daub(k, x, 0, 1.08, 0.86, 0.12, RED);
  daub(k, x, 0, 1.18, 0.62, 0.12, GOLD);
  daub(k, x, -0.3, 0.76, 0.03, 0.36, INK, -0.6);
  daub(k, x, 0.3, 0.76, 0.03, 0.36, INK, 0.6);
  somebody(k, x, -0.06, 0.1, 1);
}

function findsKey(k: Kit, x: number) {
  somebody(k, x, -0.38, 0.06, 0);
  daub(k, x, 0.26, 0.62, 0.3, 0.3, GOLD);
  daub(k, x, 0.26, 0.7, 0.13, 0.13, '#f6e6c4');
  daub(k, x, 0.26, 0.2, 0.09, 0.44, GOLD);
  daub(k, x, 0.36, 0.2, 0.14, 0.07, GOLD);
  daub(k, x, 0.34, 0.34, 0.1, 0.07, GOLD);
  for (let j = 0; j < 3; j++)
    daub(k, x, 0.26 + (j - 1) * 0.3, 1.08 + (j === 1 ? 0.08 : 0), 0.05, 0.16, RED, (1 - j) * 0.6);
}

function opensChest(k: Kit, x: number) {
  somebody(k, x, -0.42, 0.06, 1);
  daub(k, x, 0.24, 0.06, 0.6, 0.3, INK);
  daub(k, x, 0.24, 0.1, 0.5, 0.05, GOLD);
  daub(k, x, 0.24, 0.24, 0.12, 0.14, GOLD);
  daub(k, x, 0.24, 0.56, 0.6, 0.18, INK, 0.45);
  for (let j = 0; j < 4; j++) daub(k, x, 0.05 + j * 0.14, 0.42 + 0.05 * (j % 2), 0.08, 0.1, GOLD);
}

function isCrowned(k: Kit, x: number) {
  somebody(k, x, -0.06, 0.14, 1);
  daub(k, x, 0, 0.06, 0.8, 0.08, RED);
  daub(k, x, 0, 0.88, 0.3, 0.1, GOLD);
  for (let j = 0; j < 3; j++) daub(k, x, (j - 1) * 0.11, 0.96, 0.06, 0.12, GOLD);
  for (const side of both) {
    for (let j = 0; j < 2; j++)
      daub(
        k,
        x,
        side * (0.42 + 0.1 * j),
        0.3 + 0.44 * j,
        0.13,
        0.13,
        [BLUE, RED, GOLD][(j + (side > 0 ? 1 : 0)) % 3],
        0.78,
      );
  }
}

function paintedColumns(k: Kit) {
  plan(k, [SANDSTONE[1], SANDSTONE[3]], SANDSTONE[2], (x, z, i) => {
    // One has come down, and lies where it fell.
    const h = i === 1 ? 1.1 : 2.72;
    k.off(0.96, 0.24, 0.96, SANDSTONE[2], x, FLOOR, z);
    k.off(0.66, h - 0.24, 0.66, SANDSTONE[1], x, FLOOR + 0.24, z);
    k.deco(0.6, h - 0.26, 0.6, SANDSTONE[0], x, FLOOR + 0.24, z, { ry: 0.78 });
    for (let j = 0; j < (i === 1 ? 1 : 4); j++)
      k.deco(0.72, 0.12, 0.72, [RED, BLUE, GOLD, RED][j], x, FLOOR + 0.5 + j * 0.16 + (j > 1 ? 1.1 : 0), z);
    if (i === 1) {
      k.deco(0.5, 0.14, 0.5, SANDSTONE[3], x + 0.05, FLOOR + 1.08, z, { rz: 0.2, ry: 0.3 });
      return;
    }
    k.off(1, 0.36, 1, BLUE, x, 2.66, z);
    for (let j = 0; j < 4; j++) {
      const angle = (j * TAU) / 4;
      k.deco(0.3, 0.34, 0.06, GOLD, x + 0.5 * Math.sin(angle), 2.66, z + 0.5 * Math.cos(angle), { ry: angle });
    }
  });
  k.off(1.9, 0.6, 0.62, SANDSTONE[1], 3.2, 0, 4.9 - 0.75, {});
  k.deco(0.14, 0.64, 0.66, RED, 2.7, -0.01, 4.15);
  k.deco(0.14, 0.64, 0.66, BLUE, 3.6, -0.01, 4.15);
  k.off(0.8, 0.42, 0.7, BLUE, 1.85, 0, 4.15);
}

/** The roof, with its corner gone where the column was, under a cornice with a winged sun over the way in. */
function corniceAndRoof(k: Kit) {
  k.off(5.8, 0.36, 8.2, SANDSTONE[1], -1.2, 3.02, 0);
  k.off(2.4, 0.36, 5.9, SANDSTONE[1], 2.9, 3.02, -1.15);
  k.deco(1.1, 0.34, 1, SANDSTONE[2], 2, 3.03, 2.2, { ry: 0.3 });
  k.off(5.9, 0.36, 0.5, SANDSTONE[3], -1.25, 3.38, 3.95);
  k.off(0.5, 0.36, 8.2, SANDSTONE[3], -4, 3.38, 0);
  k.off(8.2, 0.36, 0.5, SANDSTONE[3], 0, 3.38, -3.95);
  k.deco(5.92, 0.1, 0.56, BLUE, -1.25, 3.44, 3.95);
  k.deco(8.22, 0.1, 0.56, RED, 0, 3.44, -3.95);
  k.deco(0.56, 0.56, 0.14, RED, -0.6, 3.1, 4.14);
  k.deco(0.56, 0.56, 0.13, RED, -0.6, 3.1, 4.14, { rz: 0.78 });
  for (const side of both) {
    for (let j = 0; j < 4; j++)
      k.deco(
        0.42,
        0.34 - j * 0.06,
        0.1,
        [GOLD, BLUE, GOLD, RED][j],
        -0.6 + side * (0.52 + j * 0.4),
        3.24 - j * 0.02,
        4.14,
        { rz: side * 0.1 },
      );
  }
}

const STORY = [fallsFromTheSky, findsKey, opensChest, isCrowned];

/** The story, in four pictures along the back, each a red frame round pale plaster. */
function story(k: Kit) {
  k.off(6.2, 2.72, 0.5, SANDSTONE[1], 0, FLOOR, -3.6);
  k.deco(6.2, 0.14, 0.06, BLUE, 0, 2.62, -3.33);
  k.deco(6.2, 0.14, 0.06, RED, 0, 0.62, -3.33);
  for (let i = 0; i < 4; i++) {
    const x = -2.28 + i * 1.52;
    k.deco(1.36, 1.56, 0.05, RED, x, 0.9, WALL - 0.03);
    k.deco(1.22, 1.42, 0.06, '#f6e6c4', x, 0.97, WALL - 0.03);
    STORY[i](k, x);
  }
}

/** The cats. One of them has seen you. */
function cats(k: Kit) {
  for (const side of both) {
    const x = side * 2.75;
    const z = 1.5;
    const FUR = '#c99a5c';
    const FUR_DARK = '#b78748';
    const seat = FLOOR + 0.45;
    k.off(0.9, 0.45, 1.5, SANDSTONE[2], x, FLOOR, z);
    k.deco(0.96, 0.1, 1.56, BLUE, x, FLOOR + 0.3, z);
    k.off(0.5, 0.62, 0.72, FUR, x, seat, z - 0.22);
    k.off(0.42, 0.86, 0.4, FUR, x, seat, z + 0.2);
    k.off(0.44, 0.38, 0.42, FUR, x, seat + 0.84, z + 0.26);
    for (const e of both) {
      k.deco(0.12, 0.2, 0.12, FUR_DARK, x + e * 0.14, seat + 1.2, z + 0.2);
      k.deco(0.14, 0.12, 0.34, FUR, x + e * 0.12, seat, z + 0.52);
      k.deco(0.1, 0.4, 0.3, FUR_DARK, x + e * 0.26, seat, z - 0.3);
    }
    k.deco(0.47, 0.13, 0.45, GOLD, x, seat + 0.72, z + 0.24);
    k.deco(0.12, 0.12, 0.06, BLUE, x, seat + 0.7, z + 0.48);
    k.deco(0.18, 0.12, 0.1, '#dbb077', x, seat + 0.88, z + 0.49);
    k.deco(0.07, 0.05, 0.04, INK, x, seat + 0.98, z + 0.55);
    k.deco(0.1, 0.1, 0.7, FUR_DARK, x, seat + 0.04, z - 0.75, { rx: 0.5 });
    // This one looks the way you come from, and that one straight at the chest, but for its eyes.
    for (const e of both) {
      k.deco(
        0.12,
        0.09,
        0.03,
        side > 0 ? '#8affa8' : INK,
        x + e * 0.11,
        seat + 1.05,
        z + 0.475,
        side > 0 ? { glow: true } : {},
      );
      if (side > 0) k.deco(0.04, 0.09, 0.035, INK, x + e * 0.11 - 0.03, seat + 1.05, z + 0.48);
    }
  }
}

/** The desert is coming in from the west. */
function driftedSand(k: Kit) {
  for (const [i, [x, z, w, d, h]] of [
    [-3.9, 0.6, 1.7, 4.6, 0.95],
    [-3.5, 1.2, 1.7, 3.4, 0.62],
    [-2.9, 0.2, 1.6, 3.8, 0.42],
    [-3.7, -1.6, 1.8, 2.6, 0.7],
    [-4, 3.4, 1.4, 2, 0.5],
  ].entries())
    k.off(w, h, d, SAND[i % 3], x + 0.1, 0, z);
  for (let i = 0; i < 12; i++)
    k.deco(
      0.7 + 0.8 * desertHash(i),
      0.02 + 0.012 * (i % 3),
      0.5 + 0.6 * desertHash(i + 20),
      SAND[i % 3],
      -2.6 + 4.6 * desertHash(i + 40),
      FLOOR,
      -2.4 + 5.8 * desertHash(i + 60),
      { ry: desertHash(i + 80) * 3 },
    );
}

/**
 * Half under the sand, its paint still bright, between two stone cats. The pictures on its wall are very old, and tell
 * of someone who falls from the sky, finds a key, opens a chest and is crowned.
 */
export function desert(k: Kit) {
  paintedColumns(k);
  corniceAndRoof(k);
  story(k);
  cats(k);
  for (const side of both) {
    k.off(0.3, 0.8, 0.3, SANDSTONE[2], side * 3.3, FLOOR, -1.9);
    k.off(0.62, 0.2, 0.62, INK, side * 3.3, FLOOR + 0.8, -1.9);
    k.deco(0.4, 0.16, 0.4, '#ff8a3c', side * 3.3, FLOOR + 0.96, -1.9, { glow: true, emit: 'embers' });
    k.lamps.push({ x: side * 2.9, y: FLOOR + 1.5, z: -2, i: 6 });
  }
  driftedSand(k);
}
