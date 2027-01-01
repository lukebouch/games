// The great lodge at the snow line.
import { C, door, FLOOR, hash, type Kit, type Rect, win } from '../../../../engine/kit.ts';
import { both, outsideStairs } from '../../../../engine/pieces/parts.ts';
import { piece } from '../piece.ts';
import {
  BEAM,
  board,
  chimney,
  DEEP,
  gable,
  hearth,
  LOG,
  logs,
  type Ops,
  PALE,
  PLANK,
  RIDGE,
  RIVER,
  ROOF,
  RUGS,
  SIDES,
  stones,
  table,
} from './logs.ts';

const WIDE = 20;
const HALF_WIDE = WIDE / 2;
const HALF_DEEP = DEEP / 2;
const THICK = 0.4;
const INNER_X = HALF_WIDE - THICK;
const INNER_Z = HALF_DEEP - THICK;
const LOW: Ops = {
  n: [door(-5.5, 2), door(5.5, 2)],
  s: [win(-7), win(-4), door(0, 3, 2.6), win(4), win(7)],
  e: [door(-3.6, 1.8)],
  w: [door(3.2, 1.8)],
};
const HIGH: Ops = {
  n: [win(-6.5, 2), win(-2.2, 2), win(2.2, 2), win(6.5, 2)],
  s: [win(-7, 2), door(-3.6), [0, 2.6, 0.9, 2.6], win(3.6, 2), win(7, 2)],
  e: [win(3)],
  w: [win(-3), win(3)],
};
const WELL: Rect = [-5.4, -2.9, 5.4, 2.9];
const TOWER_X = HALF_WIDE + 3;
const TOWER_Z = -3.6;

function lodgeWalls(k: Kit) {
  k.deco(WIDE - 0.8, 0.04, DEEP - 0.8, C.floor, 0, 0, 0);
  for (const [floor, openings] of [LOW, HIGH].entries()) {
    const y = floor * FLOOR;
    for (const side of both) {
      k.wall('x', 0, side * (HALF_DEEP - 0.2), WIDE, FLOOR, openings[side > 0 ? 's' : 'n'], LOG, y, THICK, PALE);
      k.wall('z', side * (HALF_WIDE - 0.2), 0, DEEP - 0.8, FLOOR, openings[side > 0 ? 'e' : 'w'], LOG, y, THICK, PALE);
      for (const end of both) k.off(0.7, FLOOR, 0.7, BEAM, side * (HALF_WIDE - 0.1), y, end * (HALF_DEEP - 0.1));
    }
    for (const face of SIDES) logs(k, face, WIDE, DEEP, openings[face], y, floor ? 0.4 : 1.3);
  }
  SIDES.forEach((face, i) => stones(k, face, WIDE, DEEP, LOW[face], 1.1, 71 + i * 5));
}

/** The gallery, up a flight at each end, looks down into the hall. */
function gallery(k: Kit) {
  const holes = [
    k.flight('w', [-INNER_X, -4.4, INNER_X, 1.4], 0, PLANK),
    k.flight('e', [-INNER_X, -0.6, INNER_X, 6], 0, PLANK),
  ];
  k.slab([-INNER_X, -INNER_Z, INNER_X, INNER_Z], FLOOR, PLANK, [WELL, ...holes], 0.25);
  k.railing([WELL[0] - 0.16, WELL[1] - 0.16, WELL[2] + 0.16, WELL[3] + 0.16], FLOOR, [], 0.85, BEAM);
  for (const x of [-5.6, 5.6]) {
    for (const z of [-3.1, 3.1]) {
      k.off(0.5, 6, 0.5, BEAM, x, 0, z);
      k.deco(0.7, 0.8, 0.7, RIVER[1], x, 0, z);
      for (const end of both) k.deco(1.5, 0.2, 0.2, BEAM, x + end * 0.6, 5.2, z, { rz: end * 0.75 });
    }
  }
}

function fireAndLamps(k: Kit) {
  hearth(k, 0, -INNER_Z, 0.04, 's', 3.2);
  k.deco(2.6, 4.2, 0.5, RIVER[3], 0, 1.7, -INNER_Z + 0.25);
  for (const x of [-3, 3]) {
    k.deco(0.06, 1.4, 0.06, C.ink, x, 4.6, 0);
    k.deco(1.5, 0.16, 1.5, BEAM, x, 4.45, 0);
    for (const east of both) {
      for (const south of both) k.deco(0.18, 0.28, 0.18, '#ffe3a0', x + east * 0.6, 4.6, south * 0.6, { glow: true });
    }
    k.lamps.push({ x, y: 4.3, z: 0, i: 9 });
  }
  k.deco(3.6, 0.05, 5, '#a63f30', 0, 0.04, 1.2);
  k.deco(2.8, 0.06, 4.2, '#e0b45c', 0, 0.04, 1.2);
  k.deco(2.1, 0.07, 3.4, '#2f6a55', 0, 0.04, 1.2);
  k.deco(WIDE - 0.8, 0.05, DEEP - 0.8, '#c99a63', 0, 5.95, 0);
}

/** Settles about the fire, long tables either side and the desk, all clear of the stairs and doors. */
function lodgeFurniture(k: Kit) {
  for (const side of both) {
    k.off(0.95, 0.5, 2.4, RUGS[1], side * 2.6, 0, -2.6);
    k.off(0.28, 1.15, 2.4, RUGS[1], side * 3.1, 0, -2.6);
    k.off(1.5, 0.5, 0.9, RUGS[0], side * 1.4, 0, 1.4);
    k.off(1.5, 1.1, 0.26, RUGS[0], side * 1.4, 0, 1.95);
  }
  table(k, -5.2, 0, 0.6, 3);
  k.off(3, 1.1, 0.8, BEAM, 5.4, 0, 0.4);
  k.deco(3.2, 0.1, 1, PLANK, 5.4, 1.1, 0.4);
  k.deco(0.5, 0.35, 0.4, C.yellow, 6.2, 1.2, 0.4);
  for (const x of [-7, 7]) {
    k.off(1.3, 0.9, 1.3, PLANK, x, FLOOR, 4.6);
    k.off(1.6, 1.15, 0.3, RUGS[2], x, FLOOR, 3.2);
  }
  for (let x = -8; x <= 8; x += 4) k.deco(0.3, 0.3, DEEP - 0.8, BEAM, x, 5.7, 0);
}

/** A tall roof with a crossing gable over the door and dormers either side. */
function lodgeRoof(k: Kit) {
  gable(k, WIDE + 1.1, DEEP, 6, -0.55, 0, 1.1, 10, 0.7, true, 0);
  for (let i = 0; i < 6; i++) {
    const wide = 7.6 * (1 - i / 6);
    k.off(wide, 0.62, 5, i % 2 ? '#2b624e' : ROOF, 0, 6.05 + i * 0.62, HALF_DEEP - 0.9);
    if (wide > 1.6) k.deco(wide - 1.2, 0.56, 0.16, i % 2 ? LOG : BEAM, 0, 6.05 + i * 0.62, HALF_DEEP + 1.62);
  }
  k.deco(1.5, 1.3, 0.12, '#ffe3a0', 0, 6.5, HALF_DEEP + 1.74, { glow: true });
  for (const x of [-6.4, 6.4]) {
    k.off(2.2, 1.7, 3, LOG, x, 7.4, HALF_DEEP - 1.8);
    k.deco(1.3, 0.9, 0.1, '#ffe3a0', x, 7.8, HALF_DEEP - 0.27, { glow: true });
    k.off(2.9, 0.3, 3.6, ROOF, x, 9.1, HALF_DEEP - 1.8);
    k.off(1.7, 0.3, 3.4, RIDGE, x, 9.4, HALF_DEEP - 1.8);
  }
  chimney(k, 0, -HALF_DEEP - 0.6, 14.6, 2, 1.2);
}

/** The terrace, and a balcony over the door with its own stairs. */
function terrace(k: Kit) {
  k.deco(WIDE, 0.06, 4.6, RIVER[3], 0, 0, HALF_DEEP + 2.3);
  k.box(11, 0.3, 2.8, PLANK, -0.6, FLOOR - 0.3, HALF_DEEP + 1.4);
  k.railing(
    [-6.1, HALF_DEEP, 4.9, HALF_DEEP + 2.8],
    FLOOR,
    [
      ['n', 0, 11],
      ['w', 0, 2],
    ],
    0.9,
    BEAM,
  );
  for (const x of [-5.7, -2.4, 2.4, 4.6]) {
    k.off(0.36, FLOOR - 0.3, 0.36, BEAM, x, 0, HALF_DEEP + 2.5);
    k.off(0.8, 0.9, 0.8, RIVER[Math.abs(Math.round(x)) % 5], x, 0, HALF_DEEP + 2.5);
  }
  outsideStairs(k, -7, HALF_DEEP + 1.4, FLOOR, 1.8, 'n', PLANK);
  board(k, 'LODGE', 0, 3.1, HALF_DEEP + 2.85, 0.2);
}

/** The stone tower at the east end, four storeys to a lookout. */
function lookoutTower(k: Kit) {
  const top = k.house(TOWER_X, TOWER_Z, 6, 6, {
    fl: 4,
    r: 'flat',
    c: RIVER[1],
    floor: PLANK,
    deck: '#8c6a45',
    n: [door(0)],
    s: [win(0)],
    e: [win(0)],
    w: [door(0, 1.8)],
    up: { w: [], n: [win(0)], s: [win(0)], e: [win(0)] },
    inner: false,
    parapet: 1,
    stair: 'e',
  });
  for (let floor = 0; floor < 4; floor++) {
    k.lamp(TOWER_X, floor * 3 + (floor === 3 ? 2.5 : 2.6), TOWER_Z, 5);
    for (let i = 0; i < 9; i++) {
      for (const side of both) {
        const u = -2.6 + 5.2 * hash(i, floor, 81 + side);
        const y = floor * 3 + 2.4 * hash(i, floor, 83 + side);
        if (Math.abs(u) < 1.5 && y > 0.3 && y < 2.4) continue;
        k.deco(0.9, 0.45, 0.1, RIVER[i % 5], TOWER_X + u, y, TOWER_Z + side * 3.03);
        k.deco(0.1, 0.45, 0.9, RIVER[(i + 2) % 5], TOWER_X + 3.03, y + 0.1, TOWER_Z + u * side);
      }
    }
  }
  for (const east of both) {
    for (const south of both) k.off(0.36, 2.6, 0.36, BEAM, TOWER_X + east * 2.7, top, TOWER_Z + south * 2.7);
  }
  for (let i = 0; i < 5; i++)
    k.off(7.4 * (1 - i / 5), 0.6, 7.4 * (1 - i / 5), i % 2 ? '#2b624e' : ROOF, TOWER_X, top + 2.6 + i * 0.6, TOWER_Z);
  k.flag(TOWER_X, top + 5.4, TOWER_Z, '#f2c14a');
}

/**
 * The great lodge at the snow line: a hall two storeys high with a gallery round it and a fire at each end, a stone
 * tower with stairs to a lookout, and a terrace. Its front is to the south.
 */
piece(
  'Landmarks',
  'ground',
  'Great lodge',
  {},
  k => {
    lodgeWalls(k);
    gallery(k);
    fireAndLamps(k);
    lodgeFurniture(k);
    lodgeRoof(k);
    terrace(k);
    lookoutTower(k);
  },
  0,
);
