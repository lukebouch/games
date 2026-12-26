// The inn of Lantern Express.
import { type Kit, type Rect, cut, door, win } from '../../../engine/kit.ts';
import { GOLD } from '../../../engine/pieces/parts.ts';
import { colour } from '../../../engine/pieces/piece.ts';
import { piece } from './piece.ts';
import {
  BEAM,
  CREAM,
  DARK,
  EAVE,
  GLOW,
  INK,
  PAPER,
  PLASTER,
  STONE,
  STONE2,
  TILE,
  VERM,
  WHITE,
  WOOD,
  band,
  bell,
  both,
  chochin,
  fox,
  roof,
  slats,
  sweeps,
} from './village-parts.ts';

const TATAMI = '#cfc98e';
const TATAMI2 = '#6f703f';
const JADE = '#2f6a5d';
const LEAF = '#3b7d40';
const INDIGO = '#2b3f74';

/** The upper floor and its ceiling. */
const UP = 3;
const TOP = 6;
/** The hole in the upper floor for the stairs. */
const WELL: Rect = [-5, -1.2, -3.2, 2.4];

/** A short split curtain hanging from `top` in a doorway along x, swaying. */
function noren(k: Kit, x: number, z: number, w: number, top: number, c: string) {
  k.deco(w + 0.2, 0.06, 0.06, DARK, x, top - 0.06, z);
  for (let i = 0; i < 4; i++)
    k.deco(w / 4 - 0.04, 0.8, 0.03, c, x - w / 2 + (w / 4) * (i + 0.5), top - 0.86, z, { breeze: 0.4 });
  k.deco(0.3, 0.3, 0.04, WHITE, x, top - 0.62, z, { breeze: 0.4, rz: Math.PI / 4 });
}
/** A low table with a tea set and a cushion each side. */
function tea(k: Kit, x: number, y: number, z: number, cushion: string) {
  k.off(1.4, 0.34, 0.9, DARK, x, y, z);
  k.deco(0.5, 0.03, 0.34, '#2b2b2b', x, y + 0.34, z);
  k.deco(0.2, 0.15, 0.2, '#3b3e44', x, y + 0.37, z);
  k.deco(0.08, 0.04, 0.14, '#3b3e44', x + 0.14, y + 0.45, z);
  for (const s of both) {
    k.deco(0.08, 0.08, 0.08, WHITE, x + s * 0.45, y + 0.34, z + 0.15);
    k.deco(0.6, 0.08, 0.6, cushion, x, y, z + s * 0.85);
  }
}
/** A paper floor lamp that lights a room. */
function andon(k: Kit, x: number, y: number, z: number) {
  for (const i of both) {
    for (const j of both) k.deco(0.04, 0.85, 0.04, DARK, x + i * 0.18, y, z + j * 0.18);
  }
  k.deco(0.34, 0.5, 0.34, PAPER, x, y + 0.3, z, GLOW);
  k.lamps.push({ x, y: y + 0.6, z, i: 4 });
}

/** Dark timber below, with a door front and back, and plaster above. */
function walls(k: Kit) {
  const front = {
    down: [door(0, 1.8, 2.3), win(-3.4, 1.6), win(3.4, 1.6)],
    up: [win(-3.4, 1.8), win(0, 1.8), win(3.4, 1.8)],
  };
  const back = { down: [door(2.6, 1.6, 2.3), win(-2.6)], up: [win(-3.2), win(3.4)] };
  for (const [floor, y, c] of [
    ['down', 0, DARK],
    ['up', UP, PLASTER],
  ] as const) {
    k.wall('x', 0, 4.2, 10.8, 3, front[floor], c, y, 0.4, WOOD);
    k.wall('x', 0, -4.2, 10.8, 3, back[floor], c, y, 0.4, WOOD);
    k.wall('z', 5.2, 0, 8, 3, [win(-2, 1.4), win(2, 1.4)], c, y, 0.4, WOOD);
    k.wall('z', -5.2, 0, 8, 3, [win(-2.4, 1.4)], c, y, 0.4, WOOD);
  }
  for (const i of both) {
    for (const j of both) k.deco(0.5, TOP, 0.5, BEAM, i * 5.2, 0, j * 4.2);
  }
  band(k, 10.8, 8.8, 0, 0.25, STONE);
  band(k, 10.8, 8.8, 2.82, 0.2, BEAM);
  band(k, 10.8, 8.8, TOP - 0.3, 0.3, BEAM);
}

/** Slatted lattice in the ground windows, a little rail across those above. */
function lattice(k: Kit) {
  for (const x of [-3.4, 3.4]) slats(k, x, 1.6, 4.2, 1.1, 2.2);
  slats(k, -2.6, 1.5, -4.2, 1.1, 2.2);
  for (const x of [-3.4, 0, 3.4]) {
    k.deco(1.8, 0.06, 0.08, DARK, x, UP + 1.45, 4.42);
    for (const u of [-0.6, -0.2, 0.2, 0.6]) k.deco(0.05, 0.35, 0.05, DARK, x + u, UP + 1.1, 4.42);
  }
}

/** A pent roof between the storeys and the main hipped roof, both to 12 by 10. */
function roofs(k: Kit) {
  const walls: Rect = [-5.4, -4.4, 5.4, 4.4];
  for (const [w, d, y, h, col] of [
    [12, 10, 2.95, 0.14, EAVE],
    [11.4, 9.4, 3.09, 0.2, TILE],
  ] as const) {
    for (const [x0, z0, x1, z1] of cut([-w / 2, -d / 2, w / 2, d / 2], [walls]))
      k.span(x0, y, z0, x1, y + h, z1, col, { off: true });
  }
  sweeps(k, 12, 10, 2.95, 0.8, false);
  roof(k, { w: 12, d: 10, y: TOP, n: 6, rise: 0.34, top: 0.8 });
}

/** Its front and back: a signboard, curtains and lanterns. */
function entrances(k: Kit, c: string) {
  k.deco(2.6, 0.48, 0.08, DARK, 0, 2.46, 4.45);
  for (const y of [2.44, 2.92]) k.deco(2.7, 0.05, 0.1, GOLD, 0, y, 4.45);
  for (const x of [-0.7, 0, 0.7]) k.deco(0.26, 0.28, 0.03, GOLD, x, 2.56, 4.5);
  noren(k, 0, 4.5, 1.8, 2.28, c);
  noren(k, 2.6, -4.5, 1.6, 2.28, c);
  for (const s of both) chochin(k, s * 1.45, 2.15, 4.7, { s: 1.1, top: 2.95 });
  chochin(k, 1.35, 2.2, -4.7, { lit: false, top: 2.95 });
  for (const x of [-1.7, 1.7, -5.2, 5.2]) chochin(k, x, 5.45, 4.72, { s: 0.85, c: CREAM, lit: false, top: TOP - 0.12 });
}

/** Downstairs: a stone entry, a shoe cupboard, the front desk with its bell, and a tatami room for tea. */
function downstairs(k: Kit) {
  k.deco(2.4, 0.04, 1, STONE2, 0, 0, 3.5);
  k.off(1.2, 0.9, 0.4, DARK, 1.9, 0, 3.75);
  k.deco(1.26, 0.05, 0.46, WOOD, 1.9, 0.9, 3.75);
  k.off(2.4, 1, 0.6, DARK, -1.6, 0, -2.4);
  k.deco(2.5, 0.06, 0.7, WOOD, -1.6, 1, -2.4);
  bell(k, -2.4, 1.08, -2.4, 0.3);
  k.deco(0.5, 0.06, 0.36, PAPER, -1.5, 1.06, -2.4);
  k.deco(0.5, 0.1, 0.24, BEAM, -0.7, 1.06, -2.45);
  fox(k, -0.9, 1.06, -2.55, 1, 0.25);
  k.deco(4.4, 0.03, 4.8, TATAMI2, 2.8, 0, -0.2);
  for (const [x, z, w, d] of [
    [1.55, -1.3, 1.8, 2.5],
    [1.55, 1.25, 1.8, 2.5],
    [3.8, -1.75, 2.1, 1.6],
    [3.8, 0, 2.1, 1.75],
    [3.8, 1.8, 2.1, 1.6],
  ])
    k.deco(w - 0.08, 0.04, d - 0.08, TATAMI, x, 0, z);
  tea(k, 2.8, 0.04, 0, VERM);
  andon(k, 4.5, 0, 3.4);
  k.lamp(1, 2.6, 0, 6);
}

function stairs(k: Kit) {
  // Leave 1.6 m inside the front wall for the turn from the door and light the first tread.
  chochin(k, -3.1, 2.4, 2.9, { s: 0.65, c: CREAM, top: UP - 0.2 });
  k.stairs(-4.1, 0, 2.1, 1.8, 6, 'n', WOOD, 0.5, 0.6);
  k.slab([-5, -4, 5, 4], UP, WOOD, [WELL], 0.2);
  k.rail('z', -3.12, UP, 0.75, 3.3, [], 0.8, DARK);
  k.rail('x', -4.1, UP, 2.48, 1.8, [], 0.8, DARK);
}

/** Upstairs: futons, a gold screen and tea. */
function upstairs(k: Kit, c: string) {
  k.deco(6.6, 0.03, 7.8, TATAMI, 1.6, UP, 0);
  for (const x of [-1, 1.6, 4.2]) k.deco(0.05, 0.035, 7.8, TATAMI2, x, UP, 0);
  for (const x of [2.8, 4.1]) {
    k.deco(1, 0.14, 2.1, WHITE, x, UP, 1.6);
    k.deco(0.96, 0.1, 1.4, c, x, UP + 0.12, 1.9);
    k.deco(0.5, 0.12, 0.3, PAPER, x, UP + 0.14, 0.75);
  }
  for (let i = 0; i < 4; i++) {
    k.off(0.08, 1.5, 0.58, GOLD, 1.9 + (i % 2) * 0.16, UP, -1.3 + i * 0.56);
    k.deco(0.04, 0.5, 0.3, LEAF, 1.84 + (i % 2) * 0.16, UP + 0.5 + (i % 3) * 0.2, -1.3 + i * 0.56);
  }
  k.deco(0.04, 0.4, 0.4, VERM, 1.84, UP + 1, -0.46);
  tea(k, -0.6, UP, 0.6, INDIGO);
}

/** An alcove with a scroll, flowers and a fox mask. */
function alcove(k: Kit) {
  k.deco(2.4, 0.15, 0.7, DARK, 0, UP, -3.65);
  k.deco(0.7, 1.4, 0.03, PAPER, -0.4, UP + 0.9, -3.98);
  k.deco(0.78, 0.08, 0.05, BEAM, -0.4, UP + 2.3, -3.98);
  for (const y of [1.5, 1.85]) k.deco(0.12, 0.26, 0.04, INK, -0.4, UP + y, -3.96);
  k.deco(0.18, 0.32, 0.18, JADE, 0.5, UP + 0.15, -3.65);
  for (const [dx, dy] of [
    [-0.12, 0.6],
    [0.1, 0.72],
    [0.02, 0.86],
  ])
    k.deco(0.12, 0.12, 0.12, '#f07a9a', 0.5 + dx, UP + dy, -3.65);
  k.deco(0.03, 0.5, 0.03, BEAM, 0.5, UP + 0.45, -3.65);
  k.deco(0.025, 0.2, 0.025, BEAM, 0.44, UP + 0.47, -3.65, { rz: 0.6 });
  k.deco(0.025, 0.2, 0.025, BEAM, 0.55, UP + 0.57, -3.65, { rz: -0.5 });
  k.deco(0.32, 0.38, 0.04, WHITE, 1.1, UP + 1.3, -3.97);
  for (const s of both) {
    k.deco(0.08, 0.14, 0.04, WHITE, 1.1 + s * 0.12, UP + 1.66, -3.97);
    k.deco(0.06, 0.12, 0.03, VERM, 1.1 + s * 0.08, UP + 1.45, -3.95);
  }
}

/**
 * A two-storey inn, exactly 12 by 10 to its eaves. Dark timber below and plaster above, with slatted windows. Front
 * door south, back door north, both hung with `c` curtains. Stairs up by the west wall; tatami, tea and an alcove
 * inside.
 */
piece('Buildings', 'ground', 'Ryokan', { c: colour('#2d4c8c') }, (k, { c }) => {
  walls(k);
  lattice(k);
  roofs(k);
  entrances(k, c);
  downstairs(k);
  stairs(k);
  upstairs(k, c);
  alcove(k);
  andon(k, -2.6, UP, -3.4);
  k.lamp(0.5, TOP - 0.32, 0, 5);
});
