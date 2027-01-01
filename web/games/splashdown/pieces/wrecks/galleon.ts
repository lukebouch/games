// A galleon broken in two on the bed off the island, to swim into. It stands at 0 on level sand.
import { cut, hash, type Kit, type Opening, type Rect } from '../../../../engine/kit.ts';
import { barrel, both, chestAt, word } from '../../../../engine/pieces/parts.ts';
import {
  barnacles,
  beam,
  cleared,
  CORAL,
  coral,
  drift,
  hanging,
  jar,
  log,
  PATINA,
  pool,
  round,
  TAU,
  weed,
} from '../growth.ts';
import { piece } from '../piece.ts';
import { boards, GILT, INK, IRON, LAMP, OAK, RIB, SAIL } from './materials.ts';

const DECK = ['#c79a68', '#b5875a', '#d3aa7a'];

const gun = (k: Kit, x: number, y: number, z: number, s: number) => {
  k.off(0.9, 0.44, 1.5, RIB, x, y, z);
  for (const i of both) {
    for (const j of both) k.deco(0.14, 0.42, 0.42, '#4a3222', x + i * 0.5, y - 0.02, z + j * 0.5);
  }
  k.deco(0.44, 0.44, 2.7, IRON, x, y + 0.46, z + s * 0.75);
  k.deco(0.56, 0.56, 0.3, IRON, x, y + 0.4, z + s * 2);
  k.deco(0.56, 0.56, 0.44, '#5d6878', x, y + 0.4, z - s * 0.5);
};

const HOLD = 0.5;
const MAIN_DECK = 3.3;
const HALF_WIDTH = 4.2;
const HOLD_AFT = -13.2;
const BREAK = -1.6;
const HOLD_MIDDLE = (HOLD_AFT + BREAK) / 2;
const HOLD_LENGTH = BREAK - HOLD_AFT;
const ports = (l: number, us: number[]): Opening[] => us.map(u => [u, 1, 0.15, 1.15]);
const CABIN_HATCH: Rect = [-12.6, -1.1, -10.5, 1.1];
const GRATING: Rect = [-9.3, -1.1, -7.2, 1.1];
const CABIN_FRONT = -10.2;
const CABIN_CEILING = 5.7;
const POOP_FLOOR = CABIN_CEILING + 0.3;
const STERN = -16.6;
const TRAP: Rect = [-16, -0.1, -13.7, 2.1];
const POOP_ROOF = 7.95;
const MAINMAST = -5.4;
const BOW_MIDDLE = 0.75;
const BOW: [w: number, up: number][] = [
  [4.1, 0],
  [4.1, 0.16],
  [3.9, 0.34],
  [3.3, 0.54],
  [2.4, 0.76],
  [1.3, 1],
];
const BOW_LENGTH = 1.95;
const bowAt = (i: number) => 3 + BOW_LENGTH * (i + 0.5);
const FOREDECK_HATCH: Rect = [6.9, BOW_MIDDLE - 1.1, 9, BOW_MIDDLE + 1.1];
const FIGUREHEAD = 14.75;

/** The stern half: its floor, the turn of the bilge, and the sides, with a port for each gun and one place stove in. */
function sternHull(k: Kit) {
  k.span(-16.4, -0.8, -3.6, BREAK, HOLD, 3.6, OAK[1]);
  k.span(HOLD_AFT - 0.3, HOLD, -3.8, HOLD_AFT, MAIN_DECK - 0.3, 3.8, RIB);
  k.span(-16.4, HOLD, -3.4, HOLD_AFT - 0.3, MAIN_DECK - 0.3, 3.4, OAK[1]);
  for (const side of both) {
    k.span(-16.4, HOLD - 0.6, side > 0 ? 3.3 : -3.75, BREAK, 0.8, side > 0 ? 3.75 : -3.3, OAK[2]);
    k.deco(14.7, 0.7, 0.12, OAK[0], -9, 0.5, side * 3.98, { rx: side * 0.8 });
    k.wall(
      'x',
      HOLD_MIDDLE,
      side * (HALF_WIDTH - 0.17),
      HOLD_LENGTH,
      MAIN_DECK - 0.8,
      side > 0 ? [...ports(HOLD_LENGTH, [-4.4, -1.4]), [2.6, 2.6, 0, 2.2]] : ports(HOLD_LENGTH, [-4.4, -1.4, 1.6, 4.4]),
      OAK[0],
      0.8,
      0.34,
      RIB,
    );
    k.off(3.4, MAIN_DECK - 0.8, 0.34, OAK[0], -14.8, 0.8, side * (HALF_WIDTH - 0.4));
    for (const [y, c, h] of [
      [2.98, GILT, 0.12],
      [2.4, PATINA[1], 0.5],
      [0.86, RIB, 0.16],
    ] as const) {
      for (const [a, b] of y > 2.5 || side < 0
        ? [[-13.1, BREAK]]
        : [
            [-13.1, -6.2],
            [-3.4, BREAK],
          ])
        k.deco(b - a, h, 0.1, c, (a + b) / 2, y, side * (HALF_WIDTH + 0.02));
    }
    for (const u of side > 0 ? [-11.8, -8.8] : [-11.8, -8.8, -5.8, -3]) {
      gun(k, u, HOLD, side * 2.5, side);
      k.deco(1.1, 0.9, 0.1, PATINA[1], u, 1.96, side * (HALF_WIDTH + 0.32), { rx: -side * 1 });
    }
    boards(k, side > 0 ? 's' : 'n', HALF_WIDTH + 0.02, {
      from: -13,
      to: BREAK,
      bottom: 1.2,
      top: 2.4,
      seed: 3 + side,
      skip: (u, y) =>
        ([-11.8, -8.8, ...(side < 0 ? [-5.8, -3] : [])].some(p => Math.abs(u - p) < 1.7) && y < 2.1) ||
        (side > 0 && u > -7.2 && u < -2.4),
      length: 2,
    });
    // The bulwark, with gaps in it, and its rail.
    for (const [a, b] of side > 0
      ? [
          [-10, -7.6],
          [-4.4, BREAK],
        ]
      : [
          [-10, -4.8],
          [-3.2, BREAK],
        ]) {
      k.span(
        a,
        MAIN_DECK,
        side > 0 ? HALF_WIDTH - 0.3 : -HALF_WIDTH,
        b,
        MAIN_DECK + 0.8,
        side > 0 ? HALF_WIDTH : 0.3 - HALF_WIDTH,
        OAK[1],
        { off: true },
      );
      k.deco(b - a + 0.1, 0.12, 0.44, GILT, (a + b) / 2, MAIN_DECK + 0.78, side * (HALF_WIDTH - 0.15));
    }
  }
}

function sternDeck(k: Kit) {
  k.slab([-16.6, -HALF_WIDTH, BREAK, HALF_WIDTH], MAIN_DECK, DECK[0], [CABIN_HATCH, GRATING], 0.3);
  for (let i = 0; i < 10; i++) {
    for (const z of [-3.1, -1.9, 1.9, 3.1]) {
      if (hash(i, z * 10, 274) < 0.6 && i > 6 - 4 * hash(i, 3, 274))
        k.deco(1.3, 0.04, 0.9, DECK[1 + (i % 2)], -10 + i * 0.85, MAIN_DECK, z);
    }
  }
  for (const side of both) {
    k.deco(2.3, 0.16, 0.14, RIB, -8.25, MAIN_DECK, side * 1.15);
    k.deco(0.14, 0.16, 2.3, RIB, -8.25 + side * 1.1, MAIN_DECK, 0);
  }
  beam(k, [-6.9, MAIN_DECK + 0.1, -0.2], [-5.6, MAIN_DECK + 0.5, -2.3], 2, 0.12, RIB);
}

/** Down in the hold: ribs, beams under the deck, and the cargo along its sides. */
function sternHold(k: Kit) {
  for (let x = -12.4; x < BREAK; x += 2.1) {
    for (const side of both) {
      if (x + 1.05 < BREAK && !(side > 0 && x > -7.3 && x < -2.3))
        k.deco(0.26, MAIN_DECK - 1.1, 0.22, RIB, x + 1.05, 0.8, side * (HALF_WIDTH - 0.44));
    }
    if (x < -12.6 || x > -10.4) k.deco(0.24, 0.24, 7.4, RIB, x, MAIN_DECK - 0.54, 0);
  }
  for (const [x, z] of [
    [-10.4, -2.6],
    [-4.4, -2.7],
  ])
    barrel(k, x, z, HOLD);
  k.crate(-7.3, -2.5, 1.1, HOLD);
  k.crate(-2.5, 3.1, 1.2, HOLD);
  barrel(k, -12.4, 2.5, HOLD);
  for (let i = 0; i < 3; i++)
    k.deco(1.3, 0.1, 0.7, SAIL[i % 3], -9.6 + i * 0.05, HOLD + Math.abs(i - 1) * 0.08, 2.9 - i * 0.3, {
      rx: 0.2 * (i - 1),
    });
  k.deco(0.3, 0.4, 0.3, LAMP, -10.4, 2.2, 1.4, { glow: true });
  k.deco(0.05, 0.4, 0.05, INK, -10.4, 2.6, 1.4);
  k.lamps.push({ x: -10.4, y: 2.1, z: 1.2, i: 3.6 });
}

/** The captain's cabin. Its door is to the deck and its middle window has gone. */
function captainsCabin(k: Kit) {
  for (const side of both) {
    k.off(
      CABIN_FRONT - STERN,
      CABIN_CEILING - MAIN_DECK,
      0.34,
      OAK[0],
      (CABIN_FRONT + STERN) / 2,
      MAIN_DECK,
      side * (HALF_WIDTH - 0.17),
    );
    boards(k, side > 0 ? 's' : 'n', HALF_WIDTH + 0.02, {
      from: STERN,
      to: CABIN_FRONT,
      bottom: MAIN_DECK + 0.2,
      top: CABIN_CEILING - 0.2,
      seed: 8 + side,
      length: 1.8,
    });
    k.deco(
      CABIN_FRONT - STERN + 0.2,
      0.16,
      0.12,
      GILT,
      (CABIN_FRONT + STERN) / 2,
      MAIN_DECK + 0.02,
      side * (HALF_WIDTH + 0.04),
    );
    for (const x of [-15, -13.2, -11.6]) {
      k.deco(0.9, 1, 0.12, GILT, x, 4.1, side * (HALF_WIDTH + 0.02));
      k.deco(0.7, 0.8, 0.16, '#28465a', x, 4.2, side * (HALF_WIDTH + 0.02));
      k.deco(0.08, 0.84, 0.18, GILT, x, 4.18, side * (HALF_WIDTH + 0.02));
    }
  }
  k.wall(
    'z',
    CABIN_FRONT,
    0,
    2 * HALF_WIDTH - 0.68,
    CABIN_CEILING - MAIN_DECK,
    [
      [2.3, 1.9, 0, 2.1],
      [-2.2, 0.9, 0.9, 1.7],
    ],
    OAK[0],
    MAIN_DECK,
    0.3,
    GILT,
  );
  k.wall(
    'z',
    STERN + 0.15,
    0,
    2 * HALF_WIDTH - 0.68,
    CABIN_CEILING - MAIN_DECK,
    [
      [0, 2.2, 0.25, 2.2],
      [-2.4, 1.3, 0.7, 1.9],
      [2.4, 1.3, 0.7, 1.9],
    ],
    OAK[2],
    MAIN_DECK,
    0.3,
    GILT,
  );
  for (const side of both) {
    k.off(0.1, 1.2, 1.3, '#28465a', STERN + 0.15, MAIN_DECK + 0.7, side * 2.4, { see: true });
    for (const z of [-0.3, 0.3]) k.deco(0.18, 1.2, 0.07, GILT, STERN + 0.12, MAIN_DECK + 0.7, side * 2.4 + z);
    k.deco(0.18, 0.07, 1.3, GILT, STERN + 0.12, MAIN_DECK + 1.26, side * 2.4);
  }
  k.deco(0.1, 2, 0.94, PATINA[1], CABIN_FRONT - 0.52, MAIN_DECK + 0.02, 1.2, { ry: 0.5 });
  for (const side of both) {
    k.deco(2.3, 0.08, 0.12, GILT, -11.55, MAIN_DECK, side * 1.16);
    k.deco(0.12, 0.08, 2.3, GILT, -11.55 + side * 1.1, MAIN_DECK, 0);
  }
}

/** His table with a globe on it, his bed, and his chest among the gold. */
function cabinFurniture(k: Kit) {
  k.off(1.1, 0.8, 1.7, RIB, -13.5, MAIN_DECK, 2.7);
  k.deco(1.3, 0.1, 1.9, OAK[2], -13.5, MAIN_DECK + 0.8, 2.7);
  k.deco(0.9, 0.03, 1.1, SAIL[2], -13.5, MAIN_DECK + 0.9, 2.6, { ry: 0.2 });
  k.deco(0.42, 0.42, 0.42, '#5fa9c9', -13.4, MAIN_DECK + 1, 3.2, { ry: 0.5, rz: 0.4 });
  k.deco(0.5, 0.06, 0.5, GILT, -13.4, MAIN_DECK + 1.16, 3.2, { rz: 0.4 });
  k.off(0.9, 0.5, 2, RIB, -15.7, MAIN_DECK, -2.7);
  k.deco(0.86, 0.16, 1.9, CORAL[4], -15.7, MAIN_DECK + 0.5, -2.7);
  k.deco(0.8, 0.2, 0.44, SAIL[2], -15.7, MAIN_DECK + 0.64, -3.4);
  for (let i = 0; i < 16; i++)
    k.deco(
      0.3,
      0.1 + 0.16 * hash(i, 1, 275),
      0.3,
      i % 3 ? GILT : '#ffe08a',
      -13.6 + (i % 2 ? 1 : -1) * (i < 8 ? 0.94 + 0.32 * hash(i, 2, 275) : hash(i, 2, 275)),
      MAIN_DECK,
      i < 8 ? -3.2 + 1.2 * hash(i, 3, 275) : -1.65 + 0.45 * hash(i, 3, 275),
      { ry: i },
    );
  k.deco(0.3, 0.44, 0.3, LAMP, -12.7, CABIN_CEILING - 0.75, 1.6, { glow: true });
  k.deco(0.05, 0.32, 0.05, INK, -12.7, CABIN_CEILING - 0.32, 1.6);
  k.lamps.push({ x: -13.2, y: 5, z: 0, i: 5 });
}

/** Under the poop: air, and lit windows all round. */
function poop(k: Kit) {
  k.slab(
    [STERN - 0.3, -HALF_WIDTH, CABIN_FRONT + 0.1, HALF_WIDTH],
    POOP_FLOOR,
    DECK[1],
    [TRAP],
    POOP_FLOOR - CABIN_CEILING,
  );
  k.box(0.6, 0.26, 2.2, DECK[2], -14, 5.54, 1);
  k.air(-16.55, CABIN_CEILING + 0.05, -3.85, -11.1, POOP_ROOF + 0.1, 3.85);
  pool(k, -16, -0.1, -14.3, 2.1, CABIN_CEILING + 0.05, 3);
  for (const side of both) {
    k.off(5.5, POOP_ROOF - POOP_FLOOR, 0.3, OAK[2], -13.85, POOP_FLOOR, side * 3.85);
    boards(k, side > 0 ? 's' : 'n', 4.01, {
      from: -16.6,
      to: -11.2,
      bottom: POOP_FLOOR + 0.1,
      top: POOP_ROOF - 0.2,
      seed: 12 + side,
      length: 1.6,
    });
    for (const x of [-15.2, -12.8]) {
      k.deco(0.8, 0.8, 0.1, GILT, x, 6.6, side * 4.02);
      k.deco(0.6, 0.6, 0.14, LAMP, x, 6.7, side * 4.02, { glow: true });
    }
  }
  k.off(0.3, POOP_ROOF - POOP_FLOOR, 7.4, OAK[2], -11.1, POOP_FLOOR, 0);
  k.off(0.3, POOP_ROOF - POOP_FLOOR, 7.4, OAK[2], STERN + 0.05, POOP_FLOOR, 0);
  k.off(6.2, 0.25, 8.4, DECK[1], -13.9, POOP_ROOF, 0);
  for (let i = -2; i <= 2; i++) {
    k.deco(0.14, 1.1, 1.1, GILT, STERN - 0.12, 6.45, i * 1.45);
    k.deco(0.18, 0.9, 0.84, LAMP, STERN - 0.12, 6.55, i * 1.45, { glow: true });
    k.deco(0.22, 0.9, 0.08, RIB, STERN - 0.12, 6.55, i * 1.45);
    k.deco(0.22, 0.08, 0.84, RIB, STERN - 0.12, 6.96, i * 1.45);
  }
}

/** What is left of the captain, a chest, and a lantern still lit over his rug. */
function deadCaptain(k: Kit) {
  k.off(0.8, 0.5, 0.7, RIB, -11.8, POOP_FLOOR, -2.8);
  k.deco(0.5, 0.7, 0.4, INK, -11.8, POOP_FLOOR + 0.5, -2.8);
  k.deco(0.4, 0.38, 0.38, '#f1ead8', -11.8, POOP_FLOOR + 1.2, -2.76);
  for (const side of both) {
    k.deco(0.1, 0.12, 0.06, INK, -11.8 + side * 0.09, POOP_FLOOR + 1.36, -2.56);
    k.deco(0.1, 0.1, 0.7, '#f1ead8', -11.8 + side * 0.28, POOP_FLOOR + 0.7, -2.5, { rx: 0.5 });
  }
  k.deco(0.8, 0.14, 0.5, INK, -11.8, POOP_FLOOR + 1.56, -2.8);
  k.deco(0.44, 0.2, 0.34, INK, -11.8, POOP_FLOOR + 1.66, -2.8);
  k.deco(0.16, 0.12, 0.05, '#fff', -11.8, POOP_FLOOR + 1.64, -2.53);
  k.off(1.2, 0.6, 0.6, RIB, -12.6, POOP_FLOOR, 3.2);
  jar(k, -12.7, POOP_FLOOR + 0.6, 3.2, 4);
  k.deco(0.3, 0.4, 0.3, LAMP, -13, POOP_ROOF - 0.6, 0, { glow: true });
  k.deco(0.05, 0.24, 0.05, INK, -13, POOP_ROOF - 0.24, 0);
  k.lamps.push({ x: -13, y: 7.2, z: 0, i: 5.5 });
  k.deco(1.8, 0.03, 2.4, '#b8433a', -12.8, POOP_FLOOR, 0.2);
  k.deco(1.4, 0.05, 2, GILT, -12.8, POOP_FLOOR - 0.01, 0.2);
}

/** Boards along the walls inside, its name in gilt, and a diamond window in the front of the poop. */
function sternBoards(k: Kit) {
  for (const side of both) {
    boards(k, side > 0 ? 's' : 'n', HALF_WIDTH - 0.22, {
      from: -16.4,
      to: -13.2,
      bottom: 0.9,
      top: 1.9,
      seed: 15 + side,
      length: 1.4,
    });
    boards(k, side > 0 ? 'n' : 's', 3.69, {
      from: -16.3,
      to: -11.4,
      bottom: POOP_FLOOR + 0.1,
      top: POOP_ROOF - 0.3,
      seed: 17 + side,
      length: 1.8,
    });
    boards(k, side > 0 ? 'n' : 's', HALF_WIDTH - 0.35, {
      from: STERN + 0.4,
      to: CABIN_FRONT - 0.3,
      bottom: MAIN_DECK + 0.9,
      top: CABIN_CEILING - 0.2,
      seed: 19 + side,
      length: 2,
    });
    k.deco(3.3, 0.5, 0.12, INK, -14.8, 2.27, side * (HALF_WIDTH - 0.22));
    word(k, 'GOLDEN SNAIL', -14.8, 2.48, side * (HALF_WIDTH - 0.15), 0.066, GILT, side);
  }
  boards(k, 'e', -10.94, {
    from: -3.7,
    to: 3.7,
    bottom: POOP_FLOOR + 0.1,
    top: POOP_ROOF - 0.2,
    seed: 21,
    skip: (u, y) => Math.abs(u) < 1.6,
    length: 1.6,
  });
  k.deco(0.12, 1.5, 1.5, GILT, -10.94, 6.2, 0, { rx: 0.785 });
  k.deco(0.16, 1.2, 1.2, LAMP, -10.94, 6.35, 0, { rx: 0.785, glow: true });
  for (const q of [0, 1.571]) k.deco(0.2, 1.5, 0.09, RIB, -10.94, 6.2, 0, { rx: q });
  boards(k, 'w', 16.42, {
    from: -3.4,
    to: 3.4,
    bottom: 0.2,
    top: 2.1,
    seed: 22,
    skip: u => Math.abs(u) < 0.5,
    length: 1.8,
  });
}

/** On top, three great lanterns and the wheel. Behind, the carved stern and its rudder. */
function sternCarvings(k: Kit) {
  for (const z of [-2.6, 0, 2.6]) {
    const h = z ? 0 : 0.4;
    k.off(0.2, 0.7 + h, 0.2, GILT, -16.4, POOP_ROOF + 0.25, z);
    k.deco(0.62, 0.8, 0.62, z > 0 ? '#5a6a70' : LAMP, -16.4, POOP_ROOF + 0.95 + h, z, z > 0 ? {} : { glow: true });
    k.deco(0.8, 0.14, 0.8, GILT, -16.4, POOP_ROOF + 0.9 + h, z);
    k.deco(0.8, 0.14, 0.8, GILT, -16.4, POOP_ROOF + 1.75 + h, z);
    k.deco(0.3, 0.24, 0.3, GILT, -16.4, POOP_ROOF + 1.88 + h, z);
  }
  for (const side of both) {
    k.off(3.4, 0.7, 0.24, OAK[1], -13.4, POOP_ROOF + 0.25, side * 4);
    k.deco(3.5, 0.12, 0.36, GILT, -13.4, POOP_ROOF + 0.92, side * 4);
  }
  for (let i = 0; i < 4; i++) k.deco(0.1, 1.5, 0.12, OAK[2], -11.5, POOP_ROOF + 0.35, 0, { rx: (i * TAU) / 8 });
  k.off(0.3, 0.9, 0.3, RIB, -11.8, POOP_ROOF + 0.25, 0);
  k.deco(0.5, 0.17, 0.17, GILT, -11.6, POOP_ROOF + 1, 0);
  k.off(0.5, 4, 0.4, RIB, -16.7, -0.6, 0);
  k.deco(0.12, 0.3, 8.5, GILT, STERN - 0.06, 5.72, 0);
  k.deco(0.16, 0.9, 0.9, GILT, STERN - 0.06, 2.2, 0, { rx: 0.785 });
  for (const side of both) {
    for (let i = 0; i < 3; i++)
      k.deco(0.14, 0.16, 1.1, GILT, STERN - 0.02, 2.8 - i * 0.3, side * (1.4 + i * 0.7), { rx: side * 0.3 });
  }
}

/** The mainmast, its top still aloft, with a yard hanging askew and its sail in rags. */
function mainmast(k: Kit) {
  round(k, MAINMAST, HOLD, 0, 9.6, 0.66, OAK[1], OAK[0]);
  k.deco(0.3, 1.2, 0.3, OAK[2], MAINMAST, 9.9, 0);
  for (const y of [2.2, 5.2, 7.4]) k.deco(0.78, 0.18, 0.78, INK, MAINMAST, y, 0);
  k.off(2, 0.2, 2, OAK[1], MAINMAST, 9, 0);
  for (const side of both) {
    k.deco(2.1, 0.5, 0.12, OAK[2], MAINMAST, 9.2, side);
    k.deco(0.12, 0.5, 2.1, OAK[2], MAINMAST + side, 9.2, 0);
  }
  for (let i = 0; i < 3; i++)
    k.deco(0.7, 0.5 - i * 0.1, 0.05, CORAL[4], MAINMAST + 0.45 + i * 0.66, 10.5 + 0.08 * i, 0, {
      breeze: 0.3 + i * 0.2,
    });
  beam(k, [MAINMAST + 0.45, 7.3, -4.6], [MAINMAST + 0.45, 8.5, 4.6], 0.32, 0.32, RIB, true);
  for (let i = 0; i < 9; i++) {
    const length = [3.2, 2.7, 0.9, 2.2, 3.4, 2.9, 0.5, 1.8, 2.8][i];
    const z = -4 + i;
    const y = 7.9 + z * 0.13;
    k.deco(0.08, length, 0.94, SAIL[i % 3], MAINMAST + 0.6 + 0.04 * (i % 2), y - length, z, { breeze: [0.6, 0] });
  }
  for (const side of both) {
    beam(k, [MAINMAST, 9, side * 0.3], [MAINMAST - 0.6, MAIN_DECK + 0.9, side * 4], 0.07, 0.07, SAIL[1]);
    beam(k, [MAINMAST, 9, side * 0.3], [MAINMAST + 1.4, MAIN_DECK + 0.9, side * 4], 0.07, 0.07, SAIL[1]);
    for (let i = 1; i < 5; i++)
      k.deco(0.5 + i * 0.3, 0.05, 0.05, SAIL[1], MAINMAST + 0.05 * i, 9 - i * 1.02, side * (0.3 + i * 0.78));
  }
}

/** Boards broken off along the break, and ribs that stand bare in the gap. */
function brokenEdge(k: Kit) {
  for (let i = 0; i < 22; i++) {
    const s = i % 2 ? 1 : -1;
    const length = 0.4 + 1.3 * hash(i, 1, 276);
    const onSide = i < 12;
    k.deco(
      length,
      onSide ? 0.32 : 0.1,
      onSide ? 0.1 : 0.5,
      OAK[i % 3],
      BREAK + length / 2 - 0.1,
      onSide ? 0.9 + Math.floor(i / 2) * 0.4 : i < 17 ? MAIN_DECK - 0.2 : HOLD - 0.16,
      onSide ? s * (HALF_WIDTH - 0.12) : -3.4 + 6.8 * hash(i, 2, 276),
      onSide ? { ry: -s * 0.06 } : { rz: -0.12 * hash(i, 3, 276) },
    );
  }
  for (const [x, h] of [
    [-0.5, 3],
    [1, 2.2],
  ]) {
    for (const side of both) {
      if (side > 0 && x > 0) continue;
      beam(k, [x, -0.2, side * 2.7], [x, 1.2, side * 3.9], 0.34, 0.34, RIB, true);
      beam(k, [x, 1.1, side * 3.9], [x + 0.1, h, side * 4.25], 0.3, 0.3, RIB, true);
    }
  }
}

/** One length of the bow, `i` along it: its sides, its deck and what closes it to the next. */
function bowSection(k: Kit, i: number, up: number, half: number) {
  const x = bowAt(i);
  const floor = 0.2 + up;
  const deck = floor + 2.9;
  const open = i === 1;
  k.box(BOW_LENGTH, floor + 0.8, 2 * half - 1, OAK[1], x, -0.8, BOW_MIDDLE);
  for (const side of both) {
    k.off(BOW_LENGTH, 1.1, 0.64, OAK[2], x, floor - 0.7, BOW_MIDDLE + side * (half - 0.58));
    if (open && side < 0) {
      k.off(BOW_LENGTH, 0.4, 0.34, OAK[0], x, deck - 0.7, BOW_MIDDLE + side * (half - 0.17));
    } else {
      k.off(BOW_LENGTH, deck - floor - 0.7, 0.34, OAK[0], x, floor + 0.4, BOW_MIDDLE + side * (half - 0.17));
      for (let j = 0; j < 4; j++) {
        if (hash(i * 4 + j, side + 2, 277) < 0.62)
          k.deco(
            BOW_LENGTH * 0.86,
            0.34,
            0.07,
            OAK[(i + j) % 3],
            x,
            floor + 0.55 + j * 0.44,
            BOW_MIDDLE + side * (half + 0.02),
          );
      }
    }
    k.deco(BOW_LENGTH + 0.02, 0.12, 0.12, GILT, x, deck - 0.32, BOW_MIDDLE + side * (half + 0.02));
    if (i > 1) {
      k.off(BOW_LENGTH, 0.7, 0.26, OAK[1], x, deck, BOW_MIDDLE + side * (half - 0.13));
      k.deco(BOW_LENGTH + 0.02, 0.12, 0.4, GILT, x, deck + 0.68, BOW_MIDDLE + side * (half - 0.13));
    }
    k.deco(0.24, 2.3, 0.2, RIB, x - 0.8, floor + 0.3, BOW_MIDDLE + side * (half - 0.42));
  }
  for (const [a, b, c, e] of cut(
    [x - BOW_LENGTH / 2, BOW_MIDDLE - half, x + BOW_LENGTH / 2, BOW_MIDDLE + half],
    [FOREDECK_HATCH],
  ))
    k.span(a, deck - 0.3, b, c, deck, e, DECK[i % 2]);
  if (i > 3) k.off(BOW_LENGTH, deck - floor - 0.3, 2 * half - 0.6, OAK[1], x, floor, BOW_MIDDLE);
  if (i < 5) {
    const nextHalf = BOW[i + 1][0];
    if (half - nextHalf > 0.3) {
      for (const side of both)
        k.off(
          0.3,
          deck - floor - 0.3,
          half - nextHalf + 0.1,
          OAK[2],
          x + BOW_LENGTH / 2 - 0.14,
          floor,
          BOW_MIDDLE + side * ((half + nextHalf) / 2 - 0.1),
        );
    }
  }
}

/** The bow half, slewed round to the south a little and lying nose up. */
function bowHull(k: Kit) {
  BOW.forEach(([half, up], i) => {
    bowSection(k, i, up, half);
  });
  for (const side of both) {
    k.deco(2.3, 0.14, 0.14, RIB, 7.95, 3.6, BOW_MIDDLE + side * 1.15);
    k.deco(0.14, 0.14, 2.3, RIB, 7.95 + side * 1.1, 3.6, BOW_MIDDLE);
  }
}

/** The figurehead, a mermaid under the bowsprit, holding up a star. */
function figurehead(k: Kit) {
  beam(k, [12.1, 4, BOW_MIDDLE], [17.1, 6.7, BOW_MIDDLE], 0.4, 0.4, RIB, true);
  k.deco(0.5, 0.24, 0.5, GILT, 16.2, 6.1, BOW_MIDDLE, { rz: 0.5 });
  k.deco(0.62, 1.1, 0.74, '#e8b48a', FIGUREHEAD + 0.4, 2.5, BOW_MIDDLE, { rz: -0.24 });
  k.deco(0.5, 0.56, 0.52, '#f0c49c', FIGUREHEAD + 0.78, 3.62, BOW_MIDDLE);
  k.deco(0.3, 0.26, 0.76, PATINA[2], FIGUREHEAD + 0.72, 3, BOW_MIDDLE, { rz: -0.24 });
  for (const side of both) {
    k.deco(0.06, 0.13, 0.1, INK, FIGUREHEAD + 1.03, 3.86, BOW_MIDDLE + side * 0.13);
    k.deco(0.44, 1.1, 0.16, GILT, FIGUREHEAD + 0.56, 3, BOW_MIDDLE + side * 0.34, { rz: -0.16 });
  }
  k.deco(0.06, 0.06, 0.2, '#c8584a', FIGUREHEAD + 1.03, 3.72, BOW_MIDDLE);
  k.deco(0.62, 0.2, 0.64, GILT, FIGUREHEAD + 0.76, 4.1, BOW_MIDDLE);
  k.deco(0.3, 0.6, 0.6, GILT, FIGUREHEAD + 0.46, 3.6, BOW_MIDDLE);
  for (let i = 0; i < 4; i++)
    k.deco(
      0.8 - i * 0.12,
      0.74,
      0.86 - i * 0.14,
      PATINA[i % 3],
      FIGUREHEAD + 0.18 - i * 0.18,
      1.95 - i * 0.5,
      BOW_MIDDLE,
      { rz: -0.3 },
    );
  k.deco(0.5, 0.2, 1.7, PATINA[2], FIGUREHEAD - 0.5, 0.3, BOW_MIDDLE, { rz: -0.5 });
  beam(k, [FIGUREHEAD + 0.6, 3.3, BOW_MIDDLE + 0.36], [FIGUREHEAD + 1.5, 4.3, BOW_MIDDLE + 0.5], 0.2, 0.2, '#e8b48a');
  beam(k, [FIGUREHEAD + 0.6, 3.2, BOW_MIDDLE - 0.36], [FIGUREHEAD + 0.1, 2.5, BOW_MIDDLE - 0.7], 0.2, 0.2, '#e8b48a');
  for (const q of [0, 0.785]) k.deco(0.44, 0.44, 0.14, GILT, FIGUREHEAD + 1.6, 4.3, BOW_MIDDLE + 0.52, { rz: q });
}

/** In the hold of that half: a lantern, stores, and a net slung from the beams. */
function bowHold(k: Kit) {
  for (const x of [4.9, 6.7, 9.3]) k.deco(0.22, 0.22, 6.6, RIB, x, x > 9 ? 3.2 : 2.86, BOW_MIDDLE);
  k.crate(4.2, BOW_MIDDLE + 2.8, 1.1, 0.2);
  k.crate(4.4, BOW_MIDDLE - 2.7, 0.9, 0.2);
  barrel(k, 8.1, BOW_MIDDLE + 2.4, 0.54);
  barrel(k, 9, BOW_MIDDLE + 2.2, 0.74);
  jar(k, 8.4, 0.54, BOW_MIDDLE - 2.4, 3);
  k.off(1.2, 0.5, 0.9, SAIL[1], 10.4, 0.74, BOW_MIDDLE - 1.9);
  k.deco(1, 0.3, 0.7, SAIL[0], 10.3, 1.2, BOW_MIDDLE - 1.9, { ry: 0.3 });
  for (let i = 0; i < 3; i++)
    k.deco(0.9 - i * 0.2, 0.12, 0.9 - i * 0.2, SAIL[i], 10.5, 0.74 + i * 0.12, BOW_MIDDLE + 1.6, { ry: i * 0.5 });
  k.deco(0.3, 0.4, 0.3, LAMP, 6.7, 2.36, BOW_MIDDLE + 1.7, { glow: true });
  k.deco(0.05, 0.2, 0.05, INK, 6.7, 2.72, BOW_MIDDLE + 1.7);
  k.lamps.push({ x: 6.9, y: 2.1, z: BOW_MIDDLE + 1.4, i: 3.6 });
}

/** The foremast went over the side into the gap, sail and all. */
function foremast(k: Kit) {
  round(k, 10.6, 3.2, BOW_MIDDLE, 2.2, 0.6, OAK[1], OAK[0]);
  k.deco(0.5, 0.6, 0.4, OAK[2], 10.7, 5.2, BOW_MIDDLE, { rz: 0.3 });
  log(k, [4.4, 3.55, 2.6], [-0.6, 0.35, 4.7], 0.56, OAK[1], true, OAK[0]);
  beam(k, [2.4, 1, 1.9], [0.8, 2.2, 5], 0.24, 0.24, RIB);
  for (let i = 0; i < 4; i++)
    k.deco(0.9, 0.08, 1.5 - 0.2 * i, SAIL[i % 3], 1.9 + i * 0.5, 0.06 + i * 0.06, 3.7 + 0.2 * (i % 2), {
      ry: 0.4 * i,
      rz: 0.1,
    });
}

/** What spilled out between the two halves. */
function spilledCargo(k: Kit) {
  k.crate(2.2, -3.2, 1.2, 0);
  k.crate(0.2, 1.75, 0.9, 0);
  barrel(k, 1.3, -1.7, 0);
  k.deco(0.86, 0.8, 1.1, '#b07a44', 0.2, 0, -3.6, { ry: 0.6 });
  jar(k, 1.9, 0, 0.9, 1, true);
  jar(k, 2.6, 0, -1.2, 2);
  jar(k, -0.9, 0, 2.2, 5, true);
  for (let i = 0; i < 14; i++)
    k.deco(
      0.26,
      0.08,
      0.26,
      i % 3 ? GILT : '#ffe08a',
      0.9 + 2.4 * (hash(i, 1, 278) - 0.5),
      0,
      -0.3 + 2.2 * (hash(i, 2, 278) - 0.5),
      { ry: i },
    );
  beam(k, [2.5, 0.1, -4.4], [0.2, 0.5, -4.9], 0.44, 0.44, IRON);
}

/** Its anchor, out ahead. */
function anchor(k: Kit) {
  beam(k, [13.6, 0.1, 3.3], [15.6, 0.9, 4.2], 0.24, 0.24, IRON);
  beam(k, [13.2, 0.2, 4], [14, 0.2, 2.6], 0.3, 0.3, IRON);
  k.deco(0.5, 0.5, 0.12, IRON, 15.7, 0.7, 4.2, { ry: 0.5 });
}

/** Sand and growth. */
function galleonGrowth(k: Kit) {
  drift(k, -9.5, 4.8, 6, 2, 0.8, 1);
  drift(k, -7, -4.7, 9, 2, 0.7, 2);
  drift(k, 6, -4.2, 5, 1.8, 0.8, 3);
  for (const [x, z, h] of [
    [-13, 4.8, 2.4],
    [-3.4, 4.7, 1.6],
    [-14.6, -4.7, 2.8],
    [-4, -4.8, 2],
    [3.4, 4.9, 1.5],
    [9, 5, 2.6],
    [10.6, -3.4, 2.4],
    [12.6, 3.1, 1.6],
    [2.6, -4.6, 1.8],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 70));
  for (const [x, y, z] of [
    [-9.8, MAIN_DECK, -3.2],
    [-3.2, MAIN_DECK, 2.8],
    [-12, POOP_ROOF + 0.25, 2.4],
    [bowAt(1), 3.1 + BOW[1][1], 2.6],
    [bowAt(4), 3.1 + BOW[4][1], BOW_MIDDLE],
  ])
    weed(k, x, y, z, 1.3, Math.round(x + 40), 3);
  for (const [x, y, z, s] of [
    [-2.4, MAIN_DECK, -3, 0.8],
    [-6.6, MAIN_DECK, 3.1, 0.7],
    [-15, POOP_ROOF + 0.25, -2.2, 0.9],
    [4.2, 3.1, -1.6, 0.8],
    [11, 0, 4.4, 1],
    [-1.2, 0, -4.4, 0.9],
    [-16.2, 0, 3.8, 1],
    [8.6, 0, -3.8, 0.9],
    [3, 0.2, 0.4, 0.6],
  ])
    coral(k, x, y, z, s, Math.round(x * 5 + z * 3 + 120));
  for (const [s, v, u, y] of [
    ['s', HALF_WIDTH, -12, 1.2],
    ['n', HALF_WIDTH, -9.2, 1.4],
    ['s', BOW[0][0] + BOW_MIDDLE, bowAt(0), 1.5],
    ['n', BOW[0][0] - BOW_MIDDLE, bowAt(0), 1.6],
    ['n', HALF_WIDTH, -4.2, 1.8],
  ] as const)
    barnacles(k, s, v, u, y, 0.8, 8, Math.round(u + 30));
  hanging(k, 's', HALF_WIDTH, -9, 2.6, MAIN_DECK + 0.2, 1.1, 41);
  hanging(k, 'n', HALF_WIDTH, -13.4, 3, POOP_FLOOR, 1.3, 42);
  hanging(k, 's', 4, -14, 2.4, POOP_ROOF + 0.2, 1, 43);
  hanging(k, 'n', 0, MAINMAST + 0.4, 0.8, 7.7, 1.2, 44);
}

/**
 * A galleon broken in two, 34 m by 10, its stern to the west. The hold is open at the break. Swim along it, past the
 * guns, and up through a hatch into the captain's cabin, which has a door on deck and a stern window gone. A trap in
 * the cabin's ceiling comes up under the poop, where there is still air. The mainmast stands to 11 m. In the other half
 * the hold leads to a hatch in the foredeck.
 */
piece('Landmarks', 'ground', 'Sunken galleon', {}, k => {
  cleared(k, [-16, -3, 14, 3]);
  cleared(k, [-6, 3, -3, 7]);
  sternHull(k);
  sternDeck(k);
  sternHold(k);
  captainsCabin(k);
  cabinFurniture(k);
  poop(k);
  deadCaptain(k);
  sternBoards(k);
  sternCarvings(k);
  mainmast(k);
  brokenEdge(k);
  bowHull(k);
  figurehead(k);
  bowHold(k);
  foremast(k);
  spilledCargo(k);
  anchor(k);
  galleonGrowth(k);
  chestAt(k, -13.6, MAIN_DECK, -2.4, 'wood');
  k.mark('loot', -12.4, POOP_FLOOR, 1.6);
  k.mark('loot', -8.2, HOLD, 0.3);
  k.mark('loot', 9.6, 0.74, BOW_MIDDLE);
  k.mark('loot', -0.8, 0, -0.4);
});
