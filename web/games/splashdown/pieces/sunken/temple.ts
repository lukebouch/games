// A drowned temple off Splashdown's island, to swim round, into and through. It stands on the sea bed, at 0.
import { cut, hash, type Kit, type Opening, type Rect } from '../../../../engine/kit.ts';
import { both, chestAt } from '../../../../engine/pieces/parts.ts';
import {
  barnacles,
  beam,
  cleared,
  column,
  coral,
  CORAL,
  courses,
  crystals,
  drift,
  fallen,
  hanging,
  jar,
  PATINA,
  pool,
  round,
  STONE,
  weed,
  WORN,
} from '../growth.ts';
import { piece } from '../piece.ts';
import { DARK, GILT, statue } from './stone.ts';

const TILE = ['#cf8f6c', '#c08060', '#d99f7c'];

/** Waves painted along a wall that faces a side, `v` out from the middle, from `a` to `b`, with gold under them. */
function waves(k: Kit, side: 'n' | 's' | 'e' | 'w', v: number, a: number, b: number, y: number) {
  const along = side === 'n' || side === 's';
  const s = side === 's' || side === 'e' ? 1 : -1;
  const l = b - a;
  const put = (n: number, h: number, t: number, c: string, u: number, up: number, turn = 0) =>
    k.deco(
      along ? n : t,
      h,
      along ? t : n,
      c,
      along ? u : s * v,
      y + up,
      along ? s * v : u,
      turn ? (along ? { rz: turn } : { rx: turn }) : {},
    );
  put(l, 0.3, 0.06, '#4f97bd', (a + b) / 2, 0);
  put(l, 0.07, 0.1, GILT, (a + b) / 2, -0.09);
  for (let i = 0, n = Math.floor(l / 0.62); i < n; i++)
    put(0.34, 0.34, 0.08, '#8fd3e3', a + ((i + 0.5) * l) / n, 0.14, 0.785);
}

/** What is left of a beast on guard by the steps, lying with its paws to the south. */
function guardian(k: Kit, x: number, y: number, z: number, whole: boolean) {
  const c = STONE[3];
  const c2 = STONE[1];
  k.off(1.3, 1, 2.6, c, x, y, z - 0.3);
  k.deco(1.4, 0.9, 0.9, c2, x, y + 0.05, z - 1.2);
  for (const side of both) {
    k.deco(0.42, 0.4, 1.5, c, x + side * 0.44, y, z + 1.4);
    k.deco(0.46, 0.2, 0.3, c2, x + side * 0.44, y, z + 2.1);
  }
  // A fish's tail where there should be hind legs.
  for (let i = 0; i < 3; i++)
    k.deco(0.9 - i * 0.2, 0.5, 0.6, PATINA[i], x, y + 0.6 + i * 0.35, z - 1.7 - i * 0.12, { rx: -0.5 });
  k.deco(1.5, 0.12, 0.6, PATINA[2], x, y + 1.9, z - 1.9, { rx: 0.4 });
  const [hx, hy, hz, q] = whole ? [x, y + 1, z + 0.6, 0] : [x + 1.9, -0.1, z + 1.6, 0.9];
  if (whole) k.off(1.1, 1.1, 0.9, c, hx, hy, hz);
  else k.deco(1.1, 1.1, 0.9, c, hx, hy, hz, { rz: q });
  if (whole) {
    k.deco(1.5, 1.4, 0.5, c2, hx, hy - 0.1, hz - 0.36);
    k.deco(0.6, 0.4, 0.4, c2, hx, hy + 0.1, hz + 0.5);
    for (const side of both) {
      k.deco(0.2, 0.16, 0.06, DARK, hx + side * 0.26, hy + 0.66, hz + 0.46);
      k.deco(0.3, 0.3, 0.2, c, hx + side * 0.5, hy + 1, hz - 0.1);
    }
  }
}

/** The temple's floor, the roof of the passages under it, and the top of its walls. */
const FLOOR = 2.6;
const CEILING = 2.2;
const TOP = 6.1;
const HEIGHT = TOP - FLOOR;
const NAVE: Rect = [-1.5, -5.8, 1.5, 3.5];
const EAST_WAY: Rect = [1.5, -1.2, 13.4, 1.2];
const HIDDEN_WAY: Rect = [-7.2, -5.6, -1.5, -3.2];
const BACK_WAY: Rect = [-7.2, -17.4, -4.7, -5.6];
const WAYS = [NAVE, EAST_WAY, HIDDEN_WAY, BACK_WAY];
const WELL: Rect = [-1.4, 0.8, 1.4, 3.5];
const BASIN: Rect = [-1.5, -5.8, 1.5, -2.8];
const SHAFT: Rect = [-7.1, -6.5, -4.8, -3.7];
const STAGE: Rect = [-11.4, -16.4, 11.4, 10.4];
// The colonnade, broken in places.
const POST = 0.55;
const POSTS: [number, number][] = [
  ...[-10.4, -6.24, -2.08, 2.08, 6.24, 10.4].flatMap((x): [number, number][] => [
    [x, 9.2],
    [x, -15.4],
  ]),
  ...[5.1, 1, -3.1, -7.2, -11.3].flatMap((z): [number, number][] => [
    [-10.4, z],
    [10.4, z],
  ]),
];
const BROKEN = new Map([
  ['10.4,9.2', 1.5],
  ['6.24,9.2', 0.9],
  ['10.4,5.1', 2.6],
  ['-10.4,-11.3', 1.9],
  ['-6.24,-15.4', 2.9],
]);
// The house within. Its nave is flooded, with a door, two windows and a roof half gone.
const openingAt = (x: number, w: number, y0: number, y1: number): Opening => [x, w, y0, y1];
const WALL = STONE[0];
const ROOF = TOP + 0.4;
const COURSE = 1 / 3;
const HOLES: Rect[] = [
  [-3.4, -0.7, 3.4, 4.3],
  [-7.1, -11.8, -4.7, -8.9],
  [5.2, 6, 12, 11],
];
const ledge = (i: number) => 11.5 - i * 1.9;
const PEDIMENT = 10.16;
const SEAT = ROOF + 0.12;
const NAVE_END = -0.96;

/** One leaf of the door is shut and the other stands ajar. */
function doorLeaf(k: Kit, x: number, z: number, turned: number) {
  for (const [w, h, d, c, u, y] of [
    [2.46, 3.05, 0.2, PATINA[1], 0, 0],
    [2.1, 1.2, 0.26, PATINA[0], 0, 0.18],
    [2.1, 1.2, 0.26, PATINA[0], 0, 1.6],
    [0.5, 0.5, 0.34, GILT, 0.7, 1.25],
  ] as const)
    k.deco(w, h, d, c, x + u * Math.cos(turned), FLOOR + y, z - u * Math.sin(turned), { ry: turned });
}

function stage(k: Kit) {
  for (const [a, b, c, d] of [NAVE, [1, -1.2, 17, 1.2], HIDDEN_WAY, [-7.2, -21, -4.7, -5.6]] as Rect[])
    cleared(k, [a, b, c, d]);
  // The stage it stands on, with the passages through it, and two steps round that.
  for (const [a, b, c, d] of cut(STAGE, WAYS)) k.span(a, -1, b, c, CEILING, d, STONE[1]);
  k.slab(STAGE, FLOOR, STONE[0], [WELL, BASIN, SHAFT], FLOOR - CEILING);
  for (const [rect, top, colour] of [
    [[-13, -17, 13, 11.4], 0.4, STONE[2]],
    [[-12.2, -16.7, 12.2, 10.9], 0.8, STONE[0]],
  ] as [Rect, number, string][]) {
    for (const [a, b, e, f] of cut(rect, [STAGE, ...WAYS])) k.span(a, -1, b, e, top, f, colour);
  }
  for (const side of both) k.deco(22.9, 0.22, 0.12, STONE[3], 0, FLOOR - 0.24, side > 0 ? 10.42 : -16.42);
  for (const side of both) k.deco(0.12, 0.22, 26.9, STONE[3], side * 11.42, FLOOR - 0.24, -3);
  courses(k, 'w', 11.42, -16, 10, 0.9, 2.3, 1, STONE, () => false, 1.9);
  courses(k, 'e', 11.42, -16, 10, 0.9, 2.3, 2, STONE, u => Math.abs(u) < 2, 1.9);
  courses(k, 'n', 16.42, -11, 11, 0.9, 2.3, 3, STONE, u => u > -8 && u < -4, 1.9);
}

/** The steps, and what guards them. */
function frontSteps(k: Kit) {
  for (let i = 0; i < 4; i++) {
    k.box(12, FLOOR - 0.52 * (i + 1) + 1, 1.5, STONE[i % 2 ? 0 : 3], 0, -1, 11.15 + i * 1.5);
    k.deco(12.02, 0.07, 0.08, WORN, 0, FLOOR - 0.52 * (i + 1) - 0.09, 11.91 + i * 1.5);
  }
  for (const side of both) {
    k.off(2.4, 3, 5, STONE[1], side * 7.3, -1, 12.9);
    k.deco(2.7, 0.3, 5.3, STONE[3], side * 7.3, 1.75, 12.9);
    guardian(k, side * 7.3, 2.05, 13, side < 0);
  }
}

/** The colonnade, broken in places. */
function colonnade(k: Kit) {
  POSTS.forEach(([x, z], i) => {
    const left = BROKEN.get(`${x},${z}`);
    column(k, x, FLOOR, z, left ?? HEIGHT, POST, i, !left);
    if (i % 3 === 0) barnacles(k, 's', z + POST, x, FLOOR + 1 + hash(i, 1, 241), 0.45, 5, i);
    if (i % 4 === 1) weed(k, x + 0.7, FLOOR, z + 0.6, 1.6, i, 3);
  });
  fallen(k, [5.6, 2.9, 10.6], [2.6, 0.75, 16.4], 0.55, 4);
  fallen(k, [-12.4, 0.95, -8], [-11.9, 0.95, -13.4], 0.5, 5, 2);
}

/** The house within. Its nave is flooded, with a door, two windows and a roof half gone. */
function houseWalls(k: Kit) {
  k.wall('x', 0, 5.3, 16, HEIGHT, [openingAt(0, 5, 0, 3.1)], WALL, FLOOR, 0.6, STONE[3]);
  k.wall('x', 0, -12.5, 16, HEIGHT, [], WALL, FLOOR, 0.6, STONE[3]);
  k.wall('z', 7.7, -3.6, 17.2, HEIGHT, [openingAt(5.6, 2.2, 0.6, 2.7)], WALL, FLOOR, 0.6, STONE[3]);
  k.wall(
    'z',
    -7.7,
    -3.6,
    17.2,
    HEIGHT,
    [openingAt(5.6, 2.2, 0.6, 2.7), openingAt(-6.5, 2.7, 0, 2.7)],
    WALL,
    FLOOR,
    0.6,
    STONE[3],
  );
  k.wall('x', 0, -1.3, 14.8, HEIGHT, [], STONE[1], FLOOR, 0.6);
  k.wall('z', -4.2, -6.9, 10.6, HEIGHT, [], STONE[1], FLOOR, 0.4);
  k.wall('x', -5.9, -6.9, 3, HEIGHT, [], STONE[1], FLOOR, 0.4);
  k.wall('z', 4.2, -6.9, 10.6, HEIGHT, [openingAt(-1.3, 2, 0, 2.5)], STONE[1], FLOOR, 0.4, STONE[3]);
  courses(
    k,
    'w',
    8.02,
    -12,
    5,
    FLOOR + 0.3,
    TOP - 0.4,
    6,
    STONE,
    (u, y) => (u > 0.4 && u < 3.7) || (u < -7.8 && u > -12.2 && y < FLOOR + 2.8),
    3,
  );
  courses(k, 'e', 8.02, -12, 5, FLOOR + 0.3, TOP - 0.4, 7, STONE, u => u > 0.4 && u < 3.7, 3);
  courses(k, 'n', 12.82, -7.5, 7.5, FLOOR + 0.3, TOP - 0.4, 8, STONE, () => false, 3);
}

function door(k: Kit) {
  k.off(2.5, 3.1, 0.2, PATINA[1], -1.25, FLOOR, 5.2, { hide: true });
  doorLeaf(k, -1.25, 5.2, 0);
  k.off(0.42, 3.05, 2.2, PATINA[1], 2.28, FLOOR, 4.1, { hide: true });
  doorLeaf(k, 2.28, 4, -1.4);
}

/** The roof, with holes to come down through, lower at the corner that fell. */
function roof(k: Kit) {
  k.slab([-11.4, -16.3, 11.4, 10.3], ROOF, STONE[1], HOLES, 0.4, { off: true });
  for (const [a, b, c, d] of cut(
    [-11.7, -16.6, 11.7, 10.6],
    [
      [-11, -16, 11, 9.9],
      [4.4, 5.2, 12, 11],
    ],
  ))
    k.span(a, ROOF - 0.14, b, c, ROOF + 0.06, d, STONE[3], { off: true });
  for (let i = 0; i < 6; i++) {
    const half = ledge(i);
    const wider = 0.12 * i;
    const y = ROOF + i * COURSE;
    for (const [a, b, c, d] of cut(
      [-half, -15.8, half, 9.6],
      [
        [-3.4 - wider, -0.7 - wider, 3.4 + wider * 2, 4.3 + wider],
        [-7.1 - wider, -11.8, -4.7 + wider, -8.9 + wider],
        [5 - i * 0.7, 5.6 - wider, 12, 11],
      ],
    ))
      k.span(a, y, b, c, y + COURSE, d, i % 2 ? TILE[1] : TILE[0], { off: true });
    // Its ends are of stone, with a pale edge to each step.
    k.span(-half, y, -16.3, half, y + COURSE, -15.8, STONE[1], { off: true });
    k.span(-half, y, 9.6, i ? Math.min(half, 5.4 - i * 0.2) : 4.4, y + COURSE, 10.1, STONE[1], { off: true });
    k.deco(2.1, 0.13, 0.34, STONE[3], -half + 0.95, y + COURSE - 0.07, 10.02);
    if (i > 2) k.deco(2.1, 0.13, 0.34, STONE[3], half - 0.95, y + COURSE - 0.07, 10.02);
    for (const side of both) k.deco(2.1, 0.13, 0.34, STONE[3], side * (half - 0.95), y + COURSE - 0.07, -16.22);
  }
}

/** Loose tiles on it, and what grows there. */
function roofTiles(k: Kit) {
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1;
    const level = Math.floor(6 * hash(i, 1, 242));
    const z = -15 + 24 * hash(i, 2, 242);
    const x = side * (ledge(level) - 0.9);
    const y = ROOF + (level + 1) * COURSE;
    if ((Math.abs(x) < 4.6 && z > -1.8 && z < 5.4) || (x > 1 && z > 4.6) || (x < -3.8 && x > -8 && z < -8 && z > -12.8))
      continue;
    k.deco(0.9, 0.14, 0.7, TILE[2], x, y - 0.03, z, { ry: 0.3 * (hash(i, 3, 242) - 0.5) });
    if (i % 5 === 0) weed(k, x, y, z + 0.6, 1.1, i, 3);
    if (i % 7 === 2) coral(k, x, y, z - 0.8, 0.8, i);
  }
}

/** Its frieze, and the god of the sea over the door between dolphins, one of them going with the corner. */
function frieze(k: Kit) {
  for (let i = 0; i < 19; i++) {
    const u = -10.8 + i * 1.2;
    if (u < 4.2) k.deco(0.5, 0.26, 0.1, STONE[3], u, TOP, 10.34);
    for (const side of both) {
      if (side < 0 || i < 15) k.deco(0.1, 0.26, 0.5, STONE[3], side * 11.44, TOP, -15.6 + i * 1.36);
    }
  }
}

/** The god of the sea over the door between dolphins, one of them going with the corner. */
function seaGod(k: Kit) {
  k.deco(1.1, 1.2, 0.4, STONE[3], 0, SEAT + 0.1, PEDIMENT);
  k.deco(1.5, 0.7, 0.26, PATINA[2], 0, SEAT - 0.05, PEDIMENT);
  for (const side of both) {
    k.deco(0.22, 0.17, 0.46, DARK, side * 0.27, SEAT + 0.78, PEDIMENT);
    k.deco(0.36, 1, 0.22, PATINA[2], side * 0.78, SEAT, PEDIMENT, { rz: side * 0.4 });
  }
  k.deco(0.2, 0.34, 0.54, STONE[1], 0, SEAT + 0.5, PEDIMENT);
  for (const i of [-2, -1, 0, 1, 2])
    k.deco(0.13, 0.5 - Math.abs(i) * 0.08, 0.24, GILT, i * 0.25, SEAT + 1.34, PEDIMENT);
  k.deco(1.26, 0.14, 0.44, GILT, 0, SEAT + 1.22, PEDIMENT);
  for (const side of both) {
    const x = side * 3.1;
    k.deco(1.9, 0.5, 0.3, PATINA[0], x, SEAT + 0.2, PEDIMENT, { rz: -side * 0.2 });
    k.deco(0.7, 0.36, 0.3, PATINA[0], x - side * 1.05, SEAT + 0.4, PEDIMENT, { rz: side * 0.3 });
    k.deco(0.46, 0.2, 0.32, PATINA[2], x - side * 1.45, SEAT + 0.3, PEDIMENT);
    k.deco(0.34, 0.34, 0.3, PATINA[1], x, SEAT + 0.62, PEDIMENT, { rz: 0.78 });
    if (side < 0) {
      for (const q of both) k.deco(0.6, 0.15, 0.3, PATINA[1], x - 1.15, SEAT + 0.12, PEDIMENT, { rz: q * 0.8 });
    }
  }
  for (const x of [-8.7, -7.5, -6.3]) {
    k.deco(0.95, 0.18, 0.3, STONE[3], x, SEAT + 0.1, PEDIMENT, { rz: 0.5 });
    k.deco(0.34, 0.34, 0.3, STONE[3], x + 0.42, SEAT + 0.32, PEDIMENT, { rz: 0.78 });
  }
}

/** What came down with it. */
function fallenStones(k: Kit) {
  for (const [x, z, w, h, d, q] of [
    [9, 12.6, 2.6, 0.8, 1, 0.3],
    [10.4, 14.6, 1.4, 0.7, 1.2, 0.9],
    [4.9, 13.2, 1.2, 0.7, 1, 0.5],
    [11.8, 8.4, 1.4, 0.8, 1, 1.2],
  ]) {
    const g = Math.abs(x) < 6 ? 1.04 : 0;
    k.off(w * 0.85, h * 0.9, d * 0.85, STONE[1], x, g, z, { hide: true });
    k.deco(w, h, d, STONE[1], x, g - 0.05, z, { ry: q, rz: 0.12 });
    k.deco(w * 0.8, 0.16, d * 1.06, STONE[3], x, g + h - 0.2, z, { ry: q, rz: 0.12 });
  }
}

/**
 * The flooded nave: a rim round the well, light coming up it, and a great octopus on the wall, whose arms point down to
 * it.
 */
function naveRooms(k: Kit) {
  for (const side of both) {
    k.deco(3.4, 0.14, 0.3, PATINA[1], 0, FLOOR, 2.15 + side * 1.5);
    k.deco(0.3, 0.14, 3.3, PATINA[1], side * 1.55, FLOOR, 2.15);
  }
  for (const side of both) statue(k, side * 5.6, FLOOR, 0.2, 2.7, side < 0 ? 2 : 3);
  k.deco(1.5, 1.1, 0.16, CORAL[4], 0, FLOOR + 1.9, NAVE_END);
  k.deco(1.1, 0.4, 0.18, CORAL[4], 0, FLOOR + 2.8, NAVE_END);
  for (const side of both) {
    k.deco(0.34, 0.34, 0.24, '#fff7e0', side * 0.34, FLOOR + 2.05, NAVE_END);
    k.deco(0.16, 0.2, 0.28, DARK, side * 0.32, FLOOR + 2.08, NAVE_END);
    for (let i = 0; i < 4; i++) {
      const x = side * (0.3 + i * 0.62);
      k.deco(0.24, 0.9 + i * 0.05, 0.14, CORAL[4], x + side * 0.1, FLOOR + 1.15 + i * 0.08, NAVE_END, {
        rz: side * (0.1 + i * 0.22),
      });
      k.deco(0.2, 0.7, 0.14, '#d44f41', x + side * (0.2 + i * 0.1), FLOOR + 0.5 + i * 0.16, NAVE_END, {
        rz: -side * (0.1 + i * 0.1),
      });
      k.deco(0.1, 0.1, 0.18, '#ffd0c4', x + side * 0.12, FLOOR + 1.5, NAVE_END);
    }
  }
  drift(k, 5.8, 3.9, 2.8, 2, 0.5, 1, FLOOR);
  weed(k, 6.6, FLOOR, 3.4, 1.8, 11);
  beam(k, [-6.8, FLOOR + 0.3, 4.4], [-2.6, FLOOR + 2.7, 3.9], 0.45, 0.5, '#8a6a4a', true);
  coral(k, -6.4, FLOOR, 2.9, 0.9, 3);
  k.off(0.9, 0.6, 0.8, STONE[1], -4.6, FLOOR, 2.4);
  jar(k, 4.4, FLOOR, 1, 3, true);
  jar(k, 3.6, FLOOR, 4.6, 5);
  hanging(k, 's', 4.2, 1.6, 3, TOP + 0.3, 1.2, 21);
}

/** Under it: carvings, and crystals that lead on to the pool. */
function passages(k: Kit) {
  for (const [x, z, s] of [
    [-1.42, 1.6, 1],
    [1.42, -2, -1],
    [-1.42, -1.6, 1],
  ]) {
    for (let i = 0; i < 3; i++) {
      k.deco(0.06, 0.16, 0.7, PATINA[i], x, 0.8 + i * 0.3, z, { rx: i % 2 ? 0.25 : -0.25 });
      k.deco(0.08, 0.12, 0.12, GILT, x + s * 0.01, 0.86 + i * 0.3, z + 0.5);
    }
  }
  crystals(k, 1.1, 0, -4.9, 0.9, 1);
  crystals(k, -1.1, 0, 0.2, 0.7, 2);
  crystals(k, 11.1, 0, -0.9, 0.6, 4);
  hanging(k, 'e', -1.46, -4.4, 2.6, CEILING, 1.9, 31);
  hanging(k, 'e', 11.4, 0, 2.8, CEILING + 0.3, 1.1, 32);
  hanging(k, 'n', 16.4, -5.9, 2.8, CEILING + 0.3, 1.5, 33);
  crystals(k, -6.6, 0, -5.2, 0.5, 6, '#c9a2ff', '#8f8bff');
  for (const z of [0, -2.6]) {
    k.deco(3, 0.2, 0.36, STONE[3], 0, CEILING - 0.2, z);
    for (const side of both) k.deco(0.16, CEILING, 0.36, STONE[3], side * 1.43, 0, z);
  }
  for (const x of [3.6, 6.4, 9.2]) {
    k.deco(0.36, 0.2, 2.4, STONE[3], x, CEILING - 0.2, 0);
    for (const side of both) k.deco(0.36, CEILING, 0.14, STONE[3], x, 0, side * 1.14);
  }
}

/** The hall, dry. The pool, with a ledge along the north of it at the water to climb out on, and the altar beyond. */
function hall(k: Kit) {
  k.air(-4.2, 2.24, -12.5, 7.7, TOP + 0.2, -1.3);
  k.box(3, 0.34, 0.8, STONE[3], 0, 1.96, -5.4);
  pool(k, -1.5, -5, 1.5, -2.8, 2.24, 1);
  for (const side of both) {
    k.deco(0.34, 0.1, 3.7, PATINA[1], side * 1.7, FLOOR, -4.3);
    round(k, side * 3.1, FLOOR, -5.4, HEIGHT, 0.6, STONE[3], STONE[0]);
    round(k, side * 3.1, FLOOR, -2.6, HEIGHT, 0.6, STONE[3], STONE[0]);
    for (const z of [-5.4, -2.6]) {
      k.deco(0.9, 0.3, 0.9, STONE[3], side * 3.1, TOP - 0.3, z);
      k.deco(0.86, 0.24, 0.86, STONE[2], side * 3.1, FLOOR, z);
      k.deco(0.68, 0.12, 0.68, GILT, side * 3.1, FLOOR + 2.4, z);
    }
  }
  k.box(6.4, 0.3, 3.4, STONE[3], 0, FLOOR, -10.5);
  k.box(5, 0.3, 2.2, STONE[0], 0, FLOOR + 0.3, -11.1);
  k.off(2.6, 0.9, 0.8, STONE[3], 0, FLOOR + 0.6, -11.7);
  k.deco(2.8, 0.14, 0.9, GILT, 0, FLOOR + 1.42, -11.7);
  for (const x of [-0.8, 0, 0.8]) k.deco(0.4, 0.5, 0.06, PATINA[0], x, FLOOR + 0.8, -11.28);
  crystals(k, 0, FLOOR + 1.55, -11.75, 1.15, 3);
  for (const side of both) {
    statue(k, side * 3.2, FLOOR + 0.02, -11.6, 3, side < 0 ? 0 : 3);
    k.off(0.6, 0.9, 0.6, PATINA[1], side * 2.6, FLOOR + 0.3, -9.3);
    k.deco(0.86, 0.18, 0.86, GILT, side * 2.6, FLOOR + 1.2, -9.3);
    crystals(k, side * 2.6, FLOOR + 1.3, -9.3, 0.55, side + 7, '#ffd27a', '#ffb45c');
  }
}

/** A fish in the floor, in little tiles, and waves along the walls. */
function hallFloor(k: Kit) {
  for (let i = 0; i < 9; i++) {
    const h = [0.3, 0.7, 1, 1.2, 1.2, 1, 0.8, 0.5, 0.2][i];
    k.deco(0.28, 0.03, h, ['#4f9fc4', '#7fd0e0', '#3f7fb0'][i % 3], -1.2 + i * 0.3, FLOOR, -7.4);
  }
  for (const side of both) k.deco(0.6, 0.03, 0.26, '#ff8f6a', 1.6, FLOOR, -7.4 + side * 0.2, { ry: side * 0.6 });
  k.deco(0.12, 0.05, 0.12, DARK, -0.7, FLOOR, -7.55);
  for (const z of [-8.35, -6.5]) k.deco(4.4, 0.03, 0.14, GILT, 0, FLOOR, z);
  for (const side of both) k.deco(0.14, 0.03, 1.9, GILT, side * 2.15, FLOOR, -7.42);
}

function hallWalls(k: Kit) {
  waves(k, 'e', -4, -12.2, -1.6, FLOOR + 2.5);
  waves(k, 'w', -4, -12.2, -9.4, FLOOR + 2.75);
  waves(k, 'w', -4, -7.2, -1.6, FLOOR + 2.5);
  waves(k, 's', -12.2, -4, 4, FLOOR + 2.5);
  waves(k, 'n', 1.6, -4, 4, FLOOR + 2.5);
  for (const z of [-11, -8.4, -5.4, -2.6]) k.deco(8, 0.24, 0.5, STONE[3], 0, TOP - 0.24, z);
  courses(k, 'e', -3.99, -12, -1.8, FLOOR + 0.1, FLOOR + 2.3, 11, STONE, () => false, 2.8);
  courses(k, 'w', -3.99, -7, -1.8, FLOOR + 0.1, FLOOR + 2.3, 12, STONE, () => false, 2.8);
  courses(k, 's', -12.19, -4, 4, FLOOR + 1.1, FLOOR + 2.3, 13);
  jar(k, 3.5, FLOOR, -10 + 2.2, 2);
  jar(k, -3.5, FLOOR, -8, 4);
  k.lamps.push({ x: 0, y: FLOOR + 2.4, z: -9.8, i: 7 }, { x: 0, y: FLOOR + 0.7, z: -3.9, i: 5 });
}

/** A tomb to one side of it. */
function tomb(k: Kit) {
  k.off(1.4, 0.8, 2.7, STONE[2], 6, FLOOR, -10.4);
  k.deco(1.6, 0.24, 2.9, STONE[3], 6.1, FLOOR + 0.8, -10.35, { ry: 0.09 });
  k.deco(0.5, 0.2, 1.7, GILT, 6.1, FLOOR + 1.02, -10.3, { ry: 0.09 });
  k.deco(0.44, 0.24, 0.4, GILT, 6.2, FLOOR + 1.02, -11.4, { ry: 0.09 });
  for (let i = 0; i < 4; i++) jar(k, 7 - (i % 2) * 0.05, FLOOR, -6.4 + i * 0.8, i);
  k.off(0.5, 1.5, 2.4, '#8a6a4a', 7.1, FLOOR, -2.9);
  for (let i = 0; i < 5; i++)
    k.deco(0.3, 0.26, 0.3, [GILT, PATINA[0], CORAL[2]][i % 3], 7.05, FLOOR + 1.5, -3.8 + i * 0.44, { ry: i });
  crystals(k, 4.9, FLOOR, -11.8, 0.9, 5, '#c9a2ff', '#8f8bff');
  k.lamps.push({ x: 5.9, y: FLOOR + 2, z: -8.4, i: 4.5 });
  waves(k, 'w', -7.4, -12.2, -1.6, FLOOR + 2.5);
  waves(k, 'n', 1.6, 4.4, 7.4, FLOOR + 2.5);
  courses(k, 'w', -7.39, -12, -4.4, FLOOR + 0.1, FLOOR + 2.3, 14);
  courses(k, 'e', 4.41, -7, -1.8, FLOOR + 0.1, FLOOR + 2.3, 15);
  for (const [x, z, a] of [
    [5.2, -3, 0.2],
    [5.9, -2.3, 1],
    [5.3, -2.2, 0.6],
  ])
    k.deco(0.5, 0.18, 0.5, GILT, x, FLOOR, z, { ry: a });
}

/** The small room, over the shaft from the hidden way. */
function hiddenRoom(k: Kit) {
  k.air(-7.7, 2.24, -6.9, -4.2, TOP + 0.2, -1.3);
  k.box(2.3, 0.34, 0.6, STONE[3], -5.95, 1.96, -4);
  pool(k, -7.1, -6.5, -4.8, -4.3, 2.24, 2);
  crystals(k, -7, FLOOR, -1.9, 1, 8, '#c9a2ff', '#8f8bff');
  jar(k, -4.8, FLOOR, -1.9, 6);
  k.deco(1.2, 1.2, 0.08, PATINA[1], -5.9, FLOOR + 1.4, -1.64, { rz: 0.78 });
  k.deco(0.6, 0.6, 0.1, GILT, -5.9, FLOOR + 1.7, -1.64, { rz: 0.78 });
  k.lamps.push({ x: -5.9, y: FLOOR + 1.6, z: -2.6, i: 4 });
  for (const face of ['e', 'w'] as const) {
    const at = face === 'e' ? -7.4 : 4.4;
    waves(k, face, at, -6.7, -1.6, FLOOR + 2.4);
    courses(k, face, at + 0.01, -6.6, -1.8, FLOOR + 0.1, FLOOR + 2.2, at > 0 ? 16 : 17);
  }
}

/** The room with its wall and roof stove in. */
function brokenRoom(k: Kit) {
  for (const [x, z, w, h] of [
    [-9.1, -12.2, 1.2, 0.7],
    [-6.8, -11.9, 0.9, 0.8],
    [-8.9, -8.1, 0.9, 0.4],
  ]) {
    k.off(w * 0.85, h, w * 0.85, STONE[1], x, FLOOR, z, { hide: true });
    k.deco(w, h, w, STONE[1], x, FLOOR, z, { ry: w, rx: 0.1 });
  }
  coral(k, -5, FLOOR, -7.6, 0.8, 9);
  weed(k, -4.9, FLOOR, -11.9, 2, 12);
  jar(k, -6.6, FLOOR, -7.5, 1, true);
}

/** The sea's own: sand against the west of it, weed along its foot, coral on its steps. */
function templeGrowth(k: Kit) {
  drift(k, -12.4, 5, 3, 8, 1.2, 1);
  drift(k, 9.4, -17.2, 7, 2.6, 1, 2);
  drift(k, -8.4, 16, 4, 2.4, 0.8, 3);
  for (let i = 0; i < 22; i++) {
    const side = (hash(i, 1, 243) * 4) | 0;
    const along = hash(i, 2, 243) - 0.5;
    const x = side < 2 ? (side ? 12.7 : -12.7) : along * 24;
    const z = side < 2 ? -3 + along * 27 : side === 2 ? -17 : 11.6;
    if ((side === 3 && Math.abs(x) < 6.2) || (side === 1 && Math.abs(z) < 2) || (side === 2 && x > -8 && x < -4))
      continue;
    if (i % 3) weed(k, x, 0.3, z, 1 + 1.6 * hash(i, 3, 243), i);
    else coral(k, x, 0.4, z, 0.7 + 0.5 * hash(i, 4, 243), i);
  }
  coral(k, -5.3, 1.04, 13.4, 0.8, 4);
  coral(k, 5.4, 0.5, 15.4, 0.9, 7);
  coral(k, -5, FLOOR, 9.9, 0.7, 1);
  weed(k, -3.6, FLOOR, 8.6, 1.4, 14);
  hanging(k, 's', 10.3, -7.6, 3, TOP + 0.4, 1.3, 22);
  hanging(k, 'w', 11.4, -4, 4, TOP + 0.4, 1.7, 23);
  hanging(k, 'e', 11.4, -9, 3.4, TOP + 0.4, 1.5, 24);
  for (const [x, z] of [
    [-3.7, 9.9],
    [8.7, 8.4],
  ])
    jar(k, x, FLOOR, z, Math.round(x + 9), true);
}

/**
 * A temple with a hall that still holds air. 26 m by 34, its steps to the south, and 8.5 m high. The door, the windows
 * and a hole in the roof all lead into the flooded nave. From a well in its floor a passage runs under the hall, to a
 * pool that comes up inside; so does one from the east. Off that passage, behind weed, is another to a small room of
 * its own with air in it, and on out of the back.
 */
piece('Landmarks', 'ground', 'Drowned temple', {}, k => {
  stage(k);
  frontSteps(k);
  colonnade(k);
  houseWalls(k);
  door(k);
  roof(k);
  roofTiles(k);
  frieze(k);
  seaGod(k);
  fallenStones(k);
  naveRooms(k);
  passages(k);
  hall(k);
  hallFloor(k);
  hallWalls(k);
  tomb(k);
  hiddenRoom(k);
  brokenRoom(k);
  templeGrowth(k);
  k.lamps.push({ x: 0, y: 1.4, z: 0.4, i: 3.4 }, { x: -5.9, y: 1.4, z: -5.4, i: 2.4 });
  chestAt(k, 0, FLOOR + 0.3, -9.6, 'gilded');
  k.mark('loot', 5.8, FLOOR, -4.6);
  k.mark('loot', -5.9, FLOOR, -2.6);
  k.mark('loot', 5.6, FLOOR, 2.4);
  k.mark('loot', -5.9, FLOOR, -9.8);
});
