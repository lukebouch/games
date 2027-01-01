// A fort over the sea.
import { C, door, FLOOR, hash, type Kit, type Opening, type Side, win } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import { colour } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import { bands } from '../supports.ts';
import { IRON, ivy, MOSS, OLD, weathered } from './stone.ts';

const cannon = (k: Kit, x: number, y: number, z: number, s = -1) => {
  k.off(0.9, 0.5, 1.7, '#6b4a30', x, y, z);
  for (const i of both) {
    for (const j of both) k.deco(0.16, 0.5, 0.5, '#4a3222', x + i * 0.5, y, z + j * 0.55);
  }
  k.off(0.46, 0.46, 2.6, IRON, x, y + 0.5, z + s * 0.6);
  k.deco(0.58, 0.58, 0.3, IRON, x, y + 0.44, z + s * 1.8);
  k.deco(0.56, 0.56, 0.4, IRON, x, y + 0.45, z - s * 0.6);
};

const OPPOSITE: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
const HALF_WIDE = 17;
const HALF_DEEP = 14;
const TOWER = 6;
const STONE = OLD[1];
const STONE_DARK = OLD[0];
const CAP = OLD[3];
const TOWER_Z = HALF_DEEP - TOWER / 2;
const TOWER_X = HALF_WIDE - TOWER / 2;
const VAULTS_FROM = -HALF_WIDE + TOWER;
const VAULTS_TO = HALF_WIDE - TOWER;
const VAULTS = VAULTS_TO - VAULTS_FROM;

/** A tower, with a way in from the yard, onto the wall walks and up to its roof. */
function tower(k: Kit, x: number, z: number, down: Side, walk: Side[]) {
  // The walks hug the outside edge of each tower. The vaults span its full width.
  const landing = (side: Side) => (side === 's' || side === 'n' ? Math.sign(x) * 1.25 : z > 0 ? 1.25 : 0);
  const up = Object.fromEntries(
    (['n', 's', 'e', 'w'] as const).map(side => [
      side,
      walk.includes(side) ? [door(landing(side), 1.6, 2.3)] : [[0, 0.7, 0.9, 2.2] as Opening],
    ]),
  );
  // The south tower opens beside the gate wall. The north pair open into the gun vaults.
  const wayIn = (s: Side): Opening[] => (s === down ? [door(z > 0 ? -1.4 : 0, 1.6, 2.3)] : []);
  k.house(x, z, TOWER, TOWER, {
    fl: 2,
    r: 'flat',
    c: STONE,
    floor: C.wood,
    deck: CAP,
    parapet: 0.9,
    inner: false,
    n: wayIn('n'),
    s: wayIn('s'),
    e: wayIn('e'),
    w: wayIn('w'),
    up,
    stair: OPPOSITE[down],
  });
  for (const i of both) {
    for (const j of both) {
      for (let y = 0.4; y < 5.3; y += 0.7)
        k.deco(
          Math.round(y * 10) % 2 ? 0.95 : 0.6,
          0.62,
          Math.round(y * 10) % 2 ? 0.6 : 0.95,
          OLD[Math.round(y * 3) % 4],
          x + i * (TOWER / 2 - 0.22),
          y,
          z + j * (TOWER / 2 - 0.22),
        );
    }
  }
  // Only face the outside. A full slab here hides the floor and cuts through the stairs to the roof.
  for (const side of both) {
    const trim = bands(k, 'z', x + side * (TOWER / 2 + 0.1), 0, z, TOWER - 0.1, wayIn(side > 0 ? 'e' : 'w'));
    trim(-0.1, 0.6, 0.3, STONE_DARK);
    trim(5.4, 0.4, 0.3, STONE_DARK);
    k.deco(TOWER + 0.5, 0.6, 0.3, STONE_DARK, x, -0.1, z + side * (TOWER / 2 + 0.1));
    k.deco(TOWER + 0.5, 0.4, 0.3, STONE_DARK, x, 5.4, z + side * (TOWER / 2 + 0.1));
  }
  for (const side of both) {
    k.merlons('x', x, z + side * (TOWER / 2 - 0.1), TOWER + 0.2, 6.9, STONE_DARK, [], 0.5, 0.9, 1.75, 0.7);
    k.merlons('z', x + side * (TOWER / 2 - 0.1), z, TOWER - 1.2, 6.9, STONE_DARK, [], 0.5, 0.9, 1.75, 0.7);
  }
}

/** A length of wall to walk along, with merlons to the outside. */
function wall(k: Kit, x0: number, z0: number, x1: number, z1: number, out: Side) {
  k.span(x0, 0, z0, x1, FLOOR, z1, STONE);
  const along = out === 'n' || out === 's';
  const middle = along ? (x0 + x1) / 2 : (z0 + z1) / 2;
  const long = along ? x1 - x0 : z1 - z0;
  const edge = { n: z0 + 0.25, s: z1 - 0.25, w: x0 + 0.25, e: x1 - 0.25 }[out];
  if (along) {
    k.off(long, 0.5, 0.5, STONE_DARK, middle, FLOOR, edge);
    k.merlons('x', middle, edge, long - 0.4, FLOOR + 0.5, STONE_DARK, [], 0.5, 1, 1.9, 0.7);
  } else {
    k.off(0.5, 0.5, long, STONE_DARK, edge, FLOOR, middle);
    k.merlons('z', edge, middle, long - 0.4, FLOOR + 0.5, STONE_DARK, [], 0.5, 1, 1.9, 0.7);
  }
}

/** The sea side: vaults to fire from, with the guns over them. */
function gunVaults(k: Kit) {
  k.house(0, -TOWER_Z, VAULTS, TOWER, {
    r: 'flat',
    c: STONE,
    deck: CAP,
    parapet: 0.9,
    noHatch: true,
    inner: false,
    gaps: [
      ['e', 0, 1.7],
      ['w', 0, 1.7],
      ['s', 0, 2],
    ],
    n: [-8.4, -4.2, 0, 4.2, 8.4].map(x => [x, 1.4, 1, 2]),
    s: [
      [-6.5, 1.8, 0, 2.3],
      [0, 0.6, 1.2, 2],
      [6.5, 1.8, 0, 2.3],
    ],
    e: [door(0, 1.6, 2.3)],
    w: [door(0, 1.6, 2.3)],
  });
  for (const x of [-3.6, 3.6]) k.wall('z', x, -TOWER_Z - 1.2, 2.4, 2.7, [], STONE_DARK);
  k.merlons('x', 0, -HALF_DEEP + 0.15, VAULTS, 3.9, STONE_DARK, [], 0.5, 1.2, 4.2, 0.8);
  for (const x of [-7.5, -2.5, 2.5, 7.5]) cannon(k, x, 3, -TOWER_Z - 0.8);
  k.stairs(0, 0, -TOWER_Z + TOWER / 2 + 6 * 0.6 - 0.3, 2, 6, 'n', STONE_DARK);
}

/** The wall walks: the west whole, the south as far as the gate and over it, the east broken off short. */
function wallWalks(k: Kit) {
  wall(k, -HALF_WIDE + 0.4, -HALF_DEEP + TOWER, -HALF_WIDE + 3, HALF_DEEP - TOWER, 'w');
  wall(k, HALF_WIDE - 3, -HALF_DEEP + TOWER, HALF_WIDE - 0.4, 2, 'e');
  wall(k, -HALF_WIDE + TOWER, HALF_DEEP - 3, -3.4, HALF_DEEP - 0.4, 's');
  wall(k, 3.4, HALF_DEEP - 3, 9, HALF_DEEP - 0.4, 's');
  for (const side of both) {
    k.off(1.2, 6.2, 1.6, STONE_DARK, side * 2.8, 0, HALF_DEEP - 0.5);
    k.off(1.2, 2.6, 2, STONE_DARK, side * 2.8, 0, HALF_DEEP - 2.3);
    k.deco(1.5, 0.4, 1.9, CAP, side * 2.8, 6.1, HALF_DEEP - 0.5);
    k.deco(0.5, 0.5, 0.5, STONE, side * 2.8, 6.5, HALF_DEEP - 0.5);
  }
  k.box(7, 0.4, 2.6, C.wood, 0, 2.6, HALF_DEEP - 1.7);
  k.off(4.4, 0.9, 0.4, STONE, 0, FLOOR, HALF_DEEP - 0.4);
  for (let i = -3; i <= 3; i++) k.deco(0.12, 1, 0.12, IRON, i * 0.55, 2, HALF_DEEP - 0.5);
  k.deco(4.2, 0.12, 0.14, IRON, 0, 2.3, HALF_DEEP - 0.5);
}

/** Where the southeast tower fell: a way up over the rubble. */
function fallenTower(k: Kit) {
  for (const [x, z, w, h, d] of [
    [10.2, 12.4, 2.4, 2.5, 2.6],
    [12.3, 12.2, 2, 2, 2.4],
    [14, 11, 2.2, 1.5, 2],
    [13.2, 8.8, 2, 1, 1.8],
    [11, 9, 1.6, 0.5, 1.6],
    [15.3, 3, 2.6, 2.5, 2],
    [15.1, 5, 2.2, 2, 2],
    [15.6, 7, 1.8, 1.5, 2],
    [13.6, 6.6, 2, 0.95, 1.6],
    [12.2, 5.4, 1.4, 0.45, 1.4],
  ]) {
    k.box(w, h, d, OLD[Math.abs(Math.round(x * 3 + z)) % 4], x, 0, z);
    k.deco(w * 0.6, 0.12, d * 0.5, MOSS[Math.abs(Math.round(x)) % 3], x - 0.2, h, z + 0.2);
  }
  for (let i = 0; i < 12; i++)
    k.deco(0.7, 0.4, 0.6, OLD[i % 4], 9 + 8 * hash(i, 1, 147), 0, 3 + 10 * hash(i, 2, 147), { ry: i });
}

function oldWalls(k: Kit) {
  // The walkways are inset 40 cm from the tower faces.
  const end = HALF_DEEP - TOWER;
  weathered(k, 's', HALF_DEEP + 0.02, -HALF_WIDE, VAULTS_FROM, 0.3, 2.9, 1);
  weathered(k, 's', HALF_DEEP - 0.38, VAULTS_FROM, -3.6, 0.3, 2.9, 6);
  weathered(k, 's', HALF_DEEP - 0.38, 3.6, 8.8, 0.3, 2.9, 2);
  weathered(k, 'w', HALF_WIDE + 0.02, -HALF_DEEP, -end, 0.4, 2.9, 3);
  weathered(k, 'w', HALF_WIDE - 0.38, -end, end, 0.4, 2.9, 7);
  weathered(k, 'w', HALF_WIDE + 0.02, end, HALF_DEEP, 0.4, 2.9, 8);
  weathered(
    k,
    'n',
    HALF_DEEP + 0.02,
    -HALF_WIDE,
    HALF_WIDE,
    0.3,
    2.8,
    4,
    OLD,
    0.3,
    (u, y) => (Math.abs((Math.abs(u) % 4.2) - (Math.abs(u) > 10.5 ? 9 : 0)) < 1.3 && y > 0.5) || y > 2.3,
  );
  weathered(k, 'e', HALF_WIDE + 0.02, -HALF_DEEP, -end, 0.4, 2.9, 5);
  weathered(k, 'e', HALF_WIDE - 0.38, -end, 1.8, 0.4, 2.9, 9);
  ivy(k, 'w', HALF_WIDE - 0.4, -2, 7, 3.4, 2.8, 1);
  ivy(k, 's', HALF_DEEP - 0.4, -7, 4, 3.4, 2.6, 2);
  ivy(k, 'n', HALF_DEEP, 12.5, 3, 5.5, 4, 3);
}

/** The yard: a well house, the powder store and what the garrison left. */
function fortYard(k: Kit) {
  k.house(7.5, 4.5, 6, 5, { c: '#c9bfa8', rc: '#8a4a35', n: [door(0.8)], s: [win(0)], e: [], w: [door(0.6)] });
  ivy(k, 's', 7, 9, 2, 2.9, 2, 4);
  k.off(2.2, 0.9, 2.2, STONE_DARK, -4, 0, 3);
  k.deco(1.5, 0.04, 1.5, '#28465a', -4, 0.89, 3);
  for (const side of both) k.off(0.2, 2.3, 0.2, '#6b4a30', -4 + side * 0.95, 0.9, 3);
  k.off(2.6, 0.25, 1.9, '#8a4a35', -4, 3.2, 3);
  k.deco(1.9, 0.18, 0.18, '#6b4a30', -4, 2.7, 3);
  k.deco(0.055, 0.85, 0.055, '#ddbf8f', -4, 1.88, 3);
  k.deco(0.4, 0.4, 0.4, '#a5733f', -4, 1.5, 3);
  k.crate(-10, 6.5);
  k.crate(-9.4, 8.2, 1.1);
  k.off(1, 1.2, 1, '#b07a44', -8, 0, 7);
  for (const [x, z] of [
    [-1.5, 6.6],
    [1.8, -3.6],
    [-11.6, -1.5],
  ]) {
    for (const [i, j, up] of [
      [0, 0, 0],
      [0.42, 0, 0],
      [0.21, 0.36, 0],
      [0.21, 0.12, 0.34],
    ])
      k.deco(0.38, 0.38, 0.38, IRON, x + i, up, z + j);
  }
  cannon(k, -9, 0, 0.5, 1);
  k.off(3, 1.1, 0.8, '#c8b28a', 1.8, 0, 1.2);
  k.off(0.8, 1.1, 2.6, '#c8b28a', 3.2, 0, 0.2);
}

/**
 * An old fort, 34 m by 28, its back to the sea. The gate looks south. Every wall can be walked, through its towers, but
 * for a corner that has fallen in.
 */
piece('Landmarks', 'ground', 'Sea fort', { flag: colour('#d8432e') }, (k, { flag }) => {
  tower(k, -TOWER_X, -TOWER_Z, 'e', ['e', 's']);
  tower(k, TOWER_X, -TOWER_Z, 'w', ['w', 's']);
  tower(k, -TOWER_X, TOWER_Z, 'e', ['n', 'e']);
  gunVaults(k);
  wallWalks(k);
  fallenTower(k);
  oldWalls(k);
  fortYard(k);
  k.deco(0.2, 5, 0.2, C.dark, -TOWER_X, 6, -TOWER_Z);
  for (let i = 0; i < 4; i++)
    k.deco(0.62, 1.2 - i * 0.16, 0.06, flag, -TOWER_X + 0.37 + i * 0.6, 9.6 + i * 0.08, -TOWER_Z, {
      breeze: 0.2 + i * 0.25,
    });
  k.lamps.push(
    { x: 0, y: 2.2, z: -TOWER_Z, i: 4, night: true },
    { x: 0, y: 2.4, z: HALF_DEEP - 3.6, i: 4, night: true },
  );
});
