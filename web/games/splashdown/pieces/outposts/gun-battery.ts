// A gun battery on the coast.
import { C, door, type Kit, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { colour } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { IRON, MOSS, weathered } from './stone.ts';

const CONCRETE = '#b4b3ab';
const CONCRETE_DARK = '#a3a29a';
const CONCRETE_PALE = '#c4c3ba';

function casemate(k: Kit) {
  k.house(0, 5, 14, 8, {
    r: 'flat',
    c: CONCRETE,
    deck: CONCRETE_DARK,
    parapet: 0.5,
    noHatch: true,
    inner: false,
    gaps: [
      ['w', 2.4, 2],
      ['n', 0, 6],
    ],
    n: [
      [-3.6, 4.2, 1.1, 1.75],
      [0, 1.7, 0, 2.3],
      [3.6, 4.2, 1.1, 1.75],
    ],
    s: [door(-4.5), door(4.5)],
    e: [win(1)],
    w: [door(-1.6)],
  });
  k.wall('z', 0.01, 6.4, 4.4, 2.7, [door(0)], CONCRETE_DARK, 0, 0.3, CONCRETE_PALE);

  for (const side of both) k.deco(14.6, 0.5, 0.5, CONCRETE_PALE, 0, 2.6, 5 + side * 4.1);
  for (const side of both) k.deco(0.5, 0.5, 8.6, CONCRETE_PALE, side * 7.1, 2.6, 5);
  k.stairs(-8.05, 0, 7.4 + 6 * 0.6 - 0.3, 1.9, 6, 'n', CONCRETE_DARK);
  k.box(1.9, 0.3, 2.2, CONCRETE_DARK, -8.05, 2.7, 6.3);
  k.off(0.3, 2.7, 0.3, CONCRETE_DARK, -8.8, 0, 5.4);
  for (const i of both) {
    for (const j of both) k.deco(0.62, 2.7, 0.62, CONCRETE_DARK, i * 6.8, 0, 5 + j * 3.8);
  }
}

/** Turf on the roof, and a periscope. */
function turf(k: Kit) {
  for (const [x, z, w, d] of [
    [-3.5, 6.8, 5, 3],
    [3.6, 5.5, 5.4, 5],
    [-3.6, 2.6, 4.6, 2],
  ]) {
    k.deco(w, 0.14, d, MOSS[1], x, 3, z);
    k.deco(w * 0.6, 0.2, d * 0.5, MOSS[0], x + 0.3, 3, z - 0.2);
  }
  k.off(0.4, 1.6, 0.4, IRON, 5.6, 3, 7.6);
  k.deco(0.5, 0.4, 0.7, IRON, 5.6, 4.5, 7.5);
}

/** The pit, sandbagged, and the gun. */
function gunPit(k: Kit, paint: string) {
  for (const [x, z, w, d] of [
    [0, -9.2, 7, 1],
    [-5.2, -5.2, 1, 5],
    [5.2, -5.2, 1, 5],
    [-4, -8.3, 1.7, 1.7],
    [4, -8.3, 1.7, 1.7],
  ]) {
    k.off(w, 1.05, d, CONCRETE_DARK, x, 0, z);
    k.deco(w + 0.2, 0.2, d + 0.2, CONCRETE_PALE, x, 0.95, z);
  }
  for (const side of both) {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3 - i; j++)
        k.off(1, 0.36, 0.6, (i + j) & 1 ? '#c8b28a' : '#b8a178', side * (7.2 + (j - (2 - i) / 2) * 1.02), i * 0.34, -3);
    }
  }
  k.box(4.2, 0.3, 4.2, CONCRETE_PALE, 0, 0, -5);
  k.off(2.2, 1, 2.2, IRON, 0, 0.3, -5);
  k.off(2.8, 1.5, 0.5, paint, 0, 1.2, -6.2);
  k.off(1.4, 1.1, 2.6, paint, 0, 1.3, -4.7);
  k.off(0.8, 0.8, 7, IRON, 0, 1.6, -9.2);
  k.deco(1, 1, 0.8, '#555d6d', 0, 1.5, -12.2);
  k.deco(1, 1, 1.6, '#555d6d', 0, 1.5, -7);
  for (const side of both) {
    k.off(0.2, 1.5, 1.8, paint, side * 1.4, 1.2, -5.3);
    k.deco(0.12, 0.8, 0.8, '#d8452b', side * 0.74, 1.4, -4, { rx: 0.4 });
  }
  for (const [x, z, y] of [
    [-3.8, -4, 0],
    [-3.4, -3.4, 0],
    [-3.6, -3.7, 0.3],
  ])
    k.deco(0.3, 0.3, 0.9, '#d9a441', x, y, z);
}

/** Bunks and shells inside, and a stair down that has been filled in. */
function quarters(k: Kit, paint: string) {
  // Between the entrance and the partition, with an aisle to the doorway.
  k.off(2.2, 0.5, 0.9, paint, -2, 0, 7.9);
  k.deco(2.1, 0.12, 0.8, '#d9cdb0', -2, 0.5, 7.9);
  for (const x of [-3, -1]) {
    for (const z of [7.52, 8.28]) k.deco(0.12, 1, 0.12, paint, x, 0.45, z);
  }
  k.off(2.2, 0.12, 0.9, paint, -2, 1.4, 7.9);
  k.deco(2.1, 0.12, 0.8, '#d9cdb0', -2, 1.52, 7.9);
  k.off(1.6, 0.9, 0.8, C.wood, 2.5, 0, 8);
  k.off(1, 1, 1, '#6f7a55', 5.9, 0, 7.9);
  k.off(0.9, 0.9, 0.9, '#7d8a6a', 5.8, 0, 2);
  k.deco(1.2, 0.8, 0.05, '#e9e0c4', 3, 1.4, 8.57);
  k.deco(0.6, 0.4, 0.03, '#3f86c9', 3.1, 1.6, 8.53);
}

/**
 * An old coast battery: a concrete casemate with a slit looking north to sea, steps to its roof, and a great gun in a
 * pit before it. 18 m by 20.
 */
piece('Landmarks', 'ground', 'Gun battery', { paint: colour('#7d8a6a') }, (k, { paint }) => {
  casemate(k);
  turf(k);
  gunPit(k, paint);
  quarters(k, paint);
  weathered(
    k,
    'n',
    -0.98,
    -7,
    7,
    0.2,
    2.6,
    5,
    [CONCRETE_DARK, CONCRETE_PALE],
    0.35,
    (u, y) => Math.abs(u) < 1.4 || (y > 0.6 && y < 2),
  );
  weathered(
    k,
    's',
    9.02,
    -7,
    7,
    0.2,
    2.6,
    6,
    [CONCRETE_DARK, CONCRETE_PALE],
    0.35,
    u => Math.abs(Math.abs(u) - 4.5) < 1.5,
  );
  weathered(k, 'e', 7.02, 1.4, 8.6, 0.2, 2.6, 7, [CONCRETE_DARK, CONCRETE_PALE], 0.35, u => Math.abs(u - 6) < 1.2);
  k.lamps.push({ x: -3.5, y: 2.3, z: 4, i: 4 }, { x: 3.5, y: 2.3, z: 4, i: 4 });
});
