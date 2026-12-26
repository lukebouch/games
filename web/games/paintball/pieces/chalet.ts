// The alpine farmhouse of Alpine Pass's two villages.
import { type Axis, type Kit, type Opening, type Side, door, win } from '../../../engine/kit.ts';
import {
  CHEESE,
  EDELWEISS,
  GERANIUM,
  GRANITE,
  GRANITE3,
  INK,
  LARCH,
  LARCH2,
  LEAF,
  LIT,
  PLASTER,
  SHUTTER,
  SLATE,
  STEEL,
  STONE,
  STONE2,
  clear,
  gable,
  glow,
  local,
  skin,
} from '../../../engine/pieces/alpine.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { choice, colour, num } from '../../../engine/pieces/piece.ts';
import { CUT_WOOD, PLANK, SAWN, bear, churn, cowbell, disc, geraniums, planks, sawHorse } from './alpine-parts.ts';
import { piece } from './piece.ts';

type Walls = Record<Side, Opening[]>;

const WIDTH = 9;
const DEPTH = 8;
const EAST = WIDTH / 2;
const SOUTH = DEPTH / 2;
/** The floor of the storey above, and how high each is. */
const UP = 3;
const GROUND_FLOOR: Walls = {
  s: [door(-2.4, 1.4), win(0.6, 1.2), win(3, 1.2)],
  n: [door(2.4, 1.3), win(-1.6, 1.2)],
  e: [win(-1.6, 1.2), win(1.6, 1.2)],
  w: [],
};
const UPSTAIRS: Walls = {
  s: [door(0, 1.2), win(-2.6, 1.2), win(2.6, 1.2)],
  n: [win(-2, 1.2), win(2, 1.2)],
  e: [win(0, 1.2)],
  w: [win(-2.2, 1)],
};
const CAT = '#f0a04b';
const BOOT = '#3b3530';
const CLOTH = '#e05555';

/** Shutters either side of each window in the face of a wall along `ax` that looks `out` at v, its openings `y` up. */
function shutters(k: Kit, ax: Axis, v: number, out: number, ops: Opening[], y: number, c: string, room: number) {
  const south = out > 0;
  for (const window of ops) {
    const [at, w, lo, hi] = window;
    if (lo <= 0) continue;
    for (const s of both) {
      const u = at + s * (w / 2 + 0.35);
      const blocked = ops.some(o => o !== window && Math.abs(u - o[0]) < o[1] / 2 + 0.3);
      if (Math.abs(u) + 0.25 > room || blocked) continue;
      const middle = y + (lo + hi) / 2;
      const [back, front] = south ? [0.06, 0.12] : [-0.12, -0.06];
      local(k, ax, v + back, y + lo - 0.05, u - 0.24, v + front, y + hi + 0.05, u + 0.24, c, { deco: true });
      const [heartBack, heartFront] = south ? [0.1, 0.14] : [-0.14, -0.1];
      local(k, ax, v + heartBack, middle - 0.05, u - 0.18, v + heartFront, middle + 0.05, u + 0.18, EDELWEISS, {
        deco: true,
      });
    }
  }
}

/** A few darker stones standing out of the stone storey of the walls to one side, clear of its openings. */
function wallStones(k: Kit, s: number, onZ: Opening[], onX: Opening[], stone: number) {
  for (let i = 0; i < 5; i++) {
    const u = -3.6 + i * 1.8 + (i % 2) * 0.4;
    const y = 0.15 + (((i * 7) % 5) * (stone - 0.5)) / 5;
    const free = (ops: Opening[]) =>
      !clear(ops).some(([a, lo, b, hi]) => u + 0.4 > a && u - 0.4 < b && y + 0.3 > lo && y < hi);
    if (free(onZ)) k.deco(0.7, 0.3, 0.04, STONE2, u, y, s * (SOUTH + 0.08));
    if (Math.abs(u) < SOUTH - 0.5 && free(onX)) k.deco(0.04, 0.3, 0.7, STONE2, s * (EAST + 0.08), y, u);
  }
}

/**
 * The faces of two walls, the south and east (`s` 1) or the north and west (-1): stone below, or on a one-storey chalet
 * a stone footing, log courses of larch above, and shutters.
 */
function dressWalls(k: Kit, s: number, storeys: number, trim: string) {
  const two = storeys > 1;
  const stone = two ? 3 : 1;
  const top = storeys * 3;
  const sideZ = s > 0 ? 's' : 'n';
  const sideX = s > 0 ? 'e' : 'w';
  const below = clear(GROUND_FLOOR[sideZ]);
  skin(k, 'x', s * SOUTH, s, -EAST - 0.06, EAST + 0.06, 0, stone, STONE, below);
  skin(k, 'z', s * EAST, s, -SOUTH, SOUTH, 0, stone, STONE, clear(GROUND_FLOOR[sideX]));
  wallStones(k, s, GROUND_FLOOR[sideZ], GROUND_FLOOR[sideX], stone);
  skin(k, 'x', s * SOUTH, s, -EAST - 0.1, EAST + 0.1, stone - 0.05, stone + 0.05, STONE2, below, 0.1);
  k.deco(0.1, 0.1, DEPTH + 0.2, STONE2, s * (EAST + 0.05), stone - 0.05, 0);
  const holes = (side: Side) => [...clear(GROUND_FLOOR[side], 0, 0.1), ...(two ? clear(UPSTAIRS[side], UP, 0.1) : [])];
  for (let y = stone + 0.55; y < top - 0.1; y += 0.6) {
    skin(k, 'x', s * SOUTH, s, -EAST - 0.2, EAST + 0.2, y, y + 0.05, LARCH2, holes(sideZ), 0.04);
    skin(k, 'z', s * EAST, s, -SOUTH - 0.2, SOUTH + 0.2, y + 0.2, y + 0.25, LARCH2, holes(sideX), 0.04);
  }
  shutters(k, 'x', s * SOUTH, s, GROUND_FLOOR[sideZ], 0, trim, EAST - 0.2);
  shutters(k, 'z', s * EAST, s, GROUND_FLOOR[sideX], 0, trim, SOUTH - 0.2);
  if (two) {
    shutters(k, 'x', s * SOUTH, s, UPSTAIRS[sideZ], UP, trim, EAST - 0.2);
    shutters(k, 'z', s * EAST, s, UPSTAIRS[sideX], UP, trim, SOUTH - 0.2);
  }
}

/** Lit blinds at the heads of the front windows, so by night the house is at home, and lamps inside. */
function lights(k: Kit, storeys: number) {
  const fronts = [GROUND_FLOOR.s, UPSTAIRS.s].slice(0, storeys);
  for (const [floor, openings] of fronts.entries()) {
    for (const [at, w, lo, hi] of openings) {
      if (lo) k.deco(w - 0.04, 0.26, 0.06, LIT, at, floor * UP + hi - 0.27, SOUTH - 0.43, glow);
    }
  }
  for (let floor = 0; floor < storeys; floor++) k.lamp(0.6, floor * UP + (floor === storeys - 1 ? 2.75 : 2.6), 0.4, 5);
}

/** The balcony across the front, upstairs, with its flowers. */
function balcony(k: Kit) {
  k.box(WIDTH, 0.22, 1.5, LARCH, 0, 2.78, SOUTH + 0.75);
  k.rail('x', 0, 3, SOUTH + 1.44, WIDTH, [], 0.95, LARCH2, 0.12);
  for (const s of both) k.rail('z', s * (EAST - 0.06), 3, SOUTH + 0.75, 1.26, [], 0.95, LARCH2, 0.12);
  k.deco(WIDTH - 0.1, 0.6, 0.05, LARCH, 0, 3.15, SOUTH + 1.52);
  for (let x = -3.75; x <= 3.76; x += 0.75)
    k.deco(0.18, 0.18, 0.02, LARCH2, x, 3.36, SOUTH + 1.55, { rz: Math.PI / 4 });
  k.deco(WIDTH + 0.1, 0.1, 0.2, LARCH2, 0, 3.92, SOUTH + 1.44);
  for (const x of [-3.2, 0, 3.2]) {
    geraniums(k, x, 3.97, SOUTH + 1.5, 1.6);
    k.deco(0.16, 0.7, 0.16, LARCH2, x, 2.4, SOUTH + 0.5, { rx: -0.8 });
  }
}

/** Wide and shallow, out to `front` over the balcony, with stones to hold it down in the wind. */
function roof(k: Kit, eaves: number, front: number, c: string, walls: string) {
  const ridge = gable(k, {
    ax: 'z',
    across: WIDTH + 2.4,
    y: eaves,
    n: 4,
    rise: 0.34,
    top: 2.6,
    ends: [-SOUTH - 0.8, front + 0.3],
    walls: [-SOUTH, SOUTH],
    c,
    face: walls,
  });
  for (const [x, z, course] of [
    [-4.4, -2.5, 0],
    [-4.5, 1.5, 0],
    [4.3, -0.5, 0],
    [4.5, 3.6, 0],
    [-3.1, 4.2, 1],
    [3, -3, 1],
    [-1.6, -1, 2],
    [1.7, 2.4, 2],
  ])
    k.deco(0.5, 0.24, 0.42, course % 2 ? GRANITE : GRANITE3, x, eaves + (course + 1) * 0.34, z);
  // A sun in the gable, and the chimney.
  disc(k, 0, eaves + 0.62, SOUTH + 0.07, 0.32, 0.05, '#f3c93c');
  k.off(0.8, ridge - eaves + 0.9, 0.8, STONE, 2.4, eaves, -1.8);
  k.deco(1, 0.16, 1, STONE2, 2.4, ridge + 0.74, -1.8);
  k.deco(0.5, 0.04, 0.5, INK, 2.4, ridge + 0.9, -1.8, { emit: 'smoke' });
}

/** Cover in every look: a bench by the door, a woodpile along the west wall. */
function cover(k: Kit) {
  k.off(1.8, 0.46, 0.5, LARCH2, 1.8, 0, SOUTH + 0.35);
  k.deco(1.9, 0.08, 0.56, LARCH, 1.8, 0.42, SOUTH + 0.35);
  k.off(0.8, 1.4, 5.6, '#a5704a', -EAST - 0.45, 0, -0.4);
  for (let i = 0; i < 9; i++)
    k.deco(
      0.04,
      0.26,
      0.26,
      i % 3 ? SAWN : CUT_WOOD,
      -EAST - 0.87,
      0.14 + (i % 3) * 0.42,
      -2.7 + Math.floor(i / 3) * 1.9 + (i % 2) * 0.5,
    );
  k.deco(0.9, 0.12, 5.8, LARCH2, -EAST - 0.45, 1.4, -0.4);
}

/** The tiled stove, a table and a bench; upstairs a bed. */
function furniture(k: Kit, storeys: number) {
  k.off(0.9, 1.5, 1.1, '#3f8f6f', 3.6, 0, -2.95);
  k.deco(0.98, 0.14, 1.2, '#2f6f55', 3.6, 1.5, -2.95);
  k.off(1.6, 0.8, 1, LARCH2, 1.2, 0, 0.2);
  k.deco(1.7, 0.08, 1.1, LARCH, 1.2, 0.78, 0.2);
  k.deco(1.4, 0.02, 0.8, CLOTH, 1.2, 0.86, 0.2);
  if (storeys < 2) return;
  k.off(1.3, 0.5, 2.1, LARCH2, 3, 3, -2.6);
  k.deco(1.2, 0.14, 1.5, CLOTH, 3, 3.5, -2.3);
  k.deco(1, 0.16, 0.45, EDELWEISS, 3, 3.5, -3.3);
}

/** What each look puts out by its walls. */
const LOOKS = {
  /** A cat asleep on the bench, boots by the door and flowers in pots. */
  home(k: Kit) {
    k.deco(0.4, 0.18, 0.26, CAT, 2.3, 0.5, SOUTH + 0.35);
    k.deco(0.18, 0.16, 0.18, CAT, 2.53, 0.52, SOUTH + 0.32);
    for (const e of both) k.deco(0.05, 0.06, 0.05, CAT, 2.57, 0.68, SOUTH + 0.32 + e * 0.06);
    k.deco(0.4, 0.06, 0.06, CAT, 2.02, 0.5, SOUTH + 0.45, { ry: 0.6 });
    for (const x of [-1.35, -1.12]) {
      k.deco(0.14, 0.32, 0.28, BOOT, x, 0, SOUTH + 0.4);
      k.deco(0.14, 0.08, 0.16, BOOT, x, 0, SOUTH + 0.58);
    }
    for (const x of [-3.7, -1.1]) {
      k.deco(0.36, 0.34, 0.36, '#bd5839', x, 0, SOUTH + 0.45);
      k.deco(0.42, 0.2, 0.42, LEAF, x, 0.34, SOUTH + 0.45, { breeze: 0.2 });
      k.deco(0.16, 0.14, 0.16, GERANIUM, x - 0.06, 0.52, SOUTH + 0.5);
      k.deco(0.14, 0.12, 0.14, GERANIUM, x + 0.1, 0.5, SOUTH + 0.38);
    }
  },
  /** Churns by the door, the herd's bells on a rack, and cheeses on a shelf under the eaves. */
  dairy(k: Kit, eaves: number) {
    churn(k, -3.75, 0, SOUTH + 0.4);
    churn(k, -3.6, 0, SOUTH + 0.95);
    churn(k, -1.05, 0, SOUTH + 0.42);
    k.deco(0.2, 0.12, 3.2, LARCH2, -EAST - 0.14, 2.3, -0.4);
    for (const z of [-1.6, -0.8, 0, 0.8]) cowbell(k, -EAST - 0.2, 2.3, z, z % 1.6 ? 1 : 1.3, 'z');
    k.deco(0.3, 0.06, 3.6, LARCH2, EAST + 0.2, eaves - 0.5, 0);
    for (const z of [-1.4, -0.7, 0, 0.7, 1.4]) {
      k.deco(0.32, 0.2, 0.32, CHEESE, EAST + 0.2, eaves - 0.44, z);
      k.deco(0.32, 0.2, 0.32, CHEESE, EAST + 0.2, eaves - 0.44, z, { ry: Math.PI / 4 });
    }
    k.deco(1.2, 0.5, 0.05, EDELWEISS, -2.4, 2.45, SOUTH + 0.08);
    k.deco(0.5, 0.26, 0.06, BOOT, -2.4, 2.57, SOUTH + 0.1);
    k.deco(0.16, 0.16, 0.06, BOOT, -2.1, 2.72, SOUTH + 0.1);
  },
  /** The carver's bear keeps the door; planks drying and a saw horse along the east wall. */
  carver(k: Kit) {
    bear(k, -3.6, 0, SOUTH + 0.5, 1.05);
    planks(k, EAST + 0.8, 0, 1.5);
    sawHorse(k, EAST + 0.9, 0, -1.6);
    k.deco(0.06, 0.4, 0.06, LARCH2, EAST + 1.2, 0.8, -1.6, { rz: 0.9 });
    k.deco(0.5, 0.12, 0.02, STEEL, EAST + 1.05, 0.95, -1.6, { rz: 0.9 });
    for (let i = 0; i < 3; i++) k.deco(0.22, 0.36, 0.1, [SAWN, CUT_WOOD, PLANK][i], -1.5 + i * 0.3, 2.35, SOUTH + 0.08);
  },
};

/**
 * An alpine farmhouse: a pale stone ground storey, larch above, a wide shallow roof over a balcony across the front,
 * the gable to the south.
 * The front door is on the south, a back door on the north and, upstairs, a door onto the balcony; the stairs run up
 * the west wall. A woodpile along the west wall and a bench by the door are cover in every look.
 */
piece(
  'Buildings',
  'ground',
  'Chalet',
  {
    storeys: num(2, 1, 2, 1),
    walls: colour(LARCH),
    roof: colour(SLATE),
    trim: colour(SHUTTER),
    look: choice('home', 'home', 'dairy', 'carver'),
  },
  (k, v) => {
    const { storeys } = v;
    const eaves = storeys * 3;
    const two = storeys > 1;
    k.house(0, 0, WIDTH, DEPTH, {
      fl: storeys,
      r: 'none',
      c: v.walls,
      ...GROUND_FLOOR,
      up: UPSTAIRS,
      stair: 'w',
      inner: false,
    });
    for (const s of both) dressWalls(k, s, storeys, v.trim);
    lights(k, storeys);
    k.deco(WIDTH - 0.8, 0.05, DEPTH - 0.8, PLASTER, 0, eaves - 0.05, 0);
    if (two) balcony(k);
    else {
      for (const [at, w, lo] of GROUND_FLOOR.s) {
        if (lo) geraniums(k, at, lo - 0.3, SOUTH + 0.17, w);
      }
    }
    for (const [at, w, lo] of UPSTAIRS.e) {
      if (two && lo) geraniums(k, EAST + 0.17, UP + lo - 0.3, at, w, 'z');
    }
    roof(k, eaves, SOUTH + (two ? 1.5 : 0.4), v.roof, v.walls);
    cover(k);
    furniture(k, storeys);
    LOOKS[v.look](k, eaves);
  },
);
