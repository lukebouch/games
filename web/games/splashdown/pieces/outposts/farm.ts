// A farm's barn and silo.
import { C, door, type Kit, type Opening, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { colour, num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { IRON } from './stone.ts';

const RUST = '#a5562f';

const BARN_WIDE = 12;
const BARN_LONG = 16;
const EAVES = 5.3; // Two metres of headroom over the loft and its ladder.
const BARN_X = BARN_WIDE / 2;
const BARN_Z = BARN_LONG / 2;
const TRIM = '#f7f1e3';
const GREAT_DOOR: Opening[] = [[0, 3.6, 0, 3.1]];

/** A bale of hay. */
function hay(k: Kit, x: number, y: number, z: number, w = 1.6, d = 1.1) {
  k.box(w, 0.8, d, '#e0bd55', x, y, z);
  for (const side of both) k.deco(0.08, 0.82, d + 0.04, '#b98d35', x + side * w * 0.28, y, z);
  k.deco(w * 0.9, 0.05, d * 0.9, '#efd27a', x, y + 0.8, z);
}

function barnWalls(k: Kit, walls: string) {
  for (const side of both) {
    k.wall('x', 0, side * (BARN_Z - 0.2), BARN_WIDE, EAVES, GREAT_DOOR, walls, 0, 0.4, TRIM);
    k.wall(
      'z',
      side * (BARN_X - 0.2),
      0,
      BARN_LONG - 0.8,
      EAVES,
      side < 0 ? [win(-5), door(0), win(5)] : [win(-5), win(0), win(5)],
      walls,
      0,
      0.4,
      TRIM,
    );
  }
  for (const i of both) {
    for (const j of both) k.deco(0.5, EAVES, 0.5, TRIM, i * (BARN_X - 0.18), 0, j * (BARN_Z - 0.18));
  }
}

/** Gambrel ends and roof. */
function gambrelRoof(k: Kit, walls: string) {
  for (const [i, [w, h]] of (
    [
      [BARN_WIDE + 1.4, 5.6 - EAVES],
      [BARN_WIDE - 0.2, 0.7],
      [BARN_WIDE - 1.6, 0.7],
      [BARN_WIDE - 3.2, 0.6],
      [BARN_WIDE - 5.6, 0.5],
      [BARN_WIDE - 8.6, 0.4],
    ] as const
  ).entries()) {
    const y = [EAVES, 5.6, 6.3, 7, 7.6, 8.1][i];
    k.off(w, h, BARN_LONG + 1, i % 2 ? '#565f70' : '#626c7e', 0, y, 0);
    if (w > 5) {
      for (const side of both) k.deco(w - 1.6, h, 0.1, walls, 0, y, side * (BARN_Z + 0.5));
    }
  }
}

function barnDoors(k: Kit, walls: string) {
  for (const side of both) {
    k.deco(2.2, 1.9, 0.12, TRIM, 0, 5.5, side * (BARN_Z + 0.56));
    k.deco(1.8, 1.5, 0.14, '#5c2a22', 0, 5.7, side * (BARN_Z + 0.57));
    for (const e of both) {
      k.off(2, 3, 0.18, walls, e * 2.9, 0, side * (BARN_Z + 0.12));
      k.deco(1.9, 0.18, 0.06, TRIM, e * 2.9, 0.1, side * (BARN_Z + 0.24));
      k.deco(1.9, 0.18, 0.06, TRIM, e * 2.9, 2.7, side * (BARN_Z + 0.24));
      k.deco(0.18, 3.2, 0.05, TRIM, e * 2.9, -0.1, side * (BARN_Z + 0.24), { rz: 0.58 });
      k.deco(0.18, 3.2, 0.05, TRIM, e * 2.9, -0.1, side * (BARN_Z + 0.245), { rz: -0.58 });
    }
  }
}

/** Lofts down both sides with a gangway over between them, a ladder up and bales to climb. */
function lofts(k: Kit) {
  for (const side of both) {
    k.slab(
      [side < 0 ? -BARN_X + 0.4 : BARN_X - 3.6, -BARN_Z + 0.4, side < 0 ? -BARN_X + 3.6 : BARN_X - 0.4, BARN_Z - 0.4],
      3.25,
      C.wood,
      side < 0 ? [] : [[BARN_X - 2.5, 0, BARN_X - 0.4, 3.6]],
      0.25,
    );
    k.rail(
      'z',
      side * (BARN_X - 3.55),
      3.25,
      0,
      BARN_LONG - 0.8,
      side < 0
        ? [
            [-4.5, 1.8],
            [5.5, 1.4],
          ]
        : [[-4.5, 1.8]],
      0.7,
      C.dark,
    );
    for (const z of [-6.6, -1.2, 3.9]) k.off(0.3, 3, 0.3, C.dark, side * (BARN_X - 3.5), 0, z);
  }
  k.box(5, 0.25, 1.8, C.wood, 0, 3, -4.5);
  for (const side of both) k.rail('x', 0, 3.25, -4.5 + side * 0.85, 5, [], 0.7, C.dark);
  k.ladder(-(BARN_X - 3.6), 5.5, 0, 3.25, 'e');
}

function bales(k: Kit) {
  hay(k, 4.4, 0, 2.6);
  hay(k, 4.6, 0, 1.4);
  hay(k, 2.9, 0, 2, 1.1, 1.6);
  hay(k, 4.6, 0.8, 1.8);
  hay(k, 4.8, 1.6, 0.6, 1.4, 1.2);
  hay(k, 4.6, 0, 0.3);
  hay(k, 4.6, 0.8, 0.4);
  hay(k, 4.3, 3.25, -2);
  hay(k, 4.3, 3.25, -3.2);
  hay(k, 4.4, 4.05, -2.6);
  hay(k, -4.4, 3.25, 0.5, 1.6, 1.2);
  hay(k, -4.4, 3.25, 6.6);
  hay(k, -4.4, 0, 6.6);
  hay(k, 4.4, 3.25, 6.4);
}

/** Stalls, and tools on the wall. */
function stalls(k: Kit) {
  for (const z of [-6, -3]) k.off(3, 1.1, 0.16, C.dark, -4, 0, z);
  k.off(0.16, 1.1, 1.6, C.dark, -2.5, 0, -6.8);
  k.off(0.7, 0.5, 1.8, C.wood, -5.2, 0, -4.5);
  k.deco(0.5, 0.05, 1.6, '#e0bd55', -5.2, 0.48, -4.5);
  for (const [z, c] of [
    [3, IRON],
    [3.8, RUST],
  ] as const) {
    k.deco(0.07, 2.45, 0.07, C.wood, -5.5, 0.2, z, { rx: 0.1 });
    k.deco(0.09, 0.4, 0.4, c, -5.5, 0, z - 0.12);
  }
}

/** A red barn with hay lofts either side, its great doors open north and south, 16 m by 12. */
piece('Buildings', 'ground', 'Red barn', { walls: colour('#b5382c') }, (k, { walls }) => {
  // Packed earth, worn lighter between the two great doors.
  k.tint(-BARN_X, -BARN_Z, BARN_X, BARN_Z, '#a87d52');
  k.tint(-2, -BARN_Z, 2, BARN_Z, '#c29867');
  barnWalls(k, walls);
  gambrelRoof(k, walls);
  barnDoors(k, walls);
  lofts(k);
  bales(k);
  stalls(k);
  k.deco(0.5, 0.9, 0.5, TRIM, 0, 8.4, 0);
  k.deco(0.9, 0.3, 0.9, '#565f70', 0, 9.3, 0);
  k.deco(0.07, 1.3, 0.07, IRON, 0, 9.5, 0);
  k.deco(0.06, 0.4, 0.9, '#f2c14a', 0, 10.4, 0);
  for (const side of both) k.hang(0, EAVES, side * 2, 1.2);
});

/** A steel silo to climb, with a door at its foot. */
piece('Buildings', 'ground', 'Silo', { h: num(9, 6, 13, 0.5) }, (k, { h }) => {
  k.tint(-2, -2, 2, 2, '#a08c72');
  const c = '#c3ccd6';
  const r = 2.3;
  const e = 0.7;
  for (const side of both) {
    k.off(0.3, h, 2 * (r - e), c, side * (r - 0.15), 0, 0);
    k.off(2 * (r - e), h - (side > 0 ? 2.3 : 0), 0.3, c, 0, side > 0 ? 2.3 : 0, side * (r - 0.15));
    for (const j of both) k.off(0.75, h, 0.75, '#b3bdc9', side * (r - e + 0.05), 0, j * (r - e + 0.05));
  }
  k.off(0.25, 2.3, 0.3, c, -1.45, 0, r - 0.15);
  k.off(0.25, 2.3, 0.3, c, 1.45, 0, r - 0.15);
  for (let y = 1; y < h; y += 1.2) {
    for (const side of both) {
      k.deco(0.1, 0.12, 2 * (r - e), '#98a4b3', side * r, y, 0);
      if (side < 0 || y > 2.4) k.deco(2 * (r - e), 0.12, 0.1, '#98a4b3', 0, y, side * r);
    }
  }
  k.box(4.6, 0.3, 4.6, '#98a4b3', 0, h, 0);
  k.railing([-2.3, -2.3, 2.3, 2.3], h + 0.3, [['e', 0, 1.4]], 0.8, IRON);
  k.ladder(2.3, 0, 0, h + 0.3, 'e', IRON);
  for (const i of both) {
    for (const j of both) k.off(0.14, 2.3, 0.14, IRON, i * 2.1, h + 0.3, j * 2.1);
  }
  k.off(4.8, 0.4, 4.8, '#b5382c', 0, h + 2.6, 0);
  k.off(3, 0.5, 3, '#c9473a', 0, h + 3, 0);
  k.off(1.4, 0.5, 1.4, '#b5382c', 0, h + 3.5, 0);
  k.box(2, 0.5, 2, '#e0bd55', -0.5, 0, -0.6);
  k.box(1.2, 0.95, 1.2, '#efd27a', -0.8, 0, -0.9);
});
