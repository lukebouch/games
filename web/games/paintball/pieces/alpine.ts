// Alpine Pass's herders' hut and the things that stand about its villages.
import type { Kit } from '../../../engine/kit.ts';
import {
  CHEESE,
  COPPER,
  EDELWEISS,
  EMBER,
  GRANITE,
  GRANITE2,
  GRANITE3,
  HAY,
  INK,
  IRON,
  LARCH,
  LARCH2,
  STEEL,
  STONE2,
  WEATHERED,
  gable,
  glow,
  round,
} from '../../../engine/pieces/alpine.ts';
import { both } from '../../../engine/pieces/parts.ts';
import { choice, num } from '../../../engine/pieces/piece.ts';
import { CUT_WOOD, PLANK, SAWN, bear, cheese, churn, disc } from './alpine-parts.ts';
import { piece } from './piece.ts';

/** The hut's room: its west and east walls, half its depth, and its height. */
const WEST = -3;
const EAST = 1.6;
const SOUTH = 2.5;
const HEIGHT = 2.5;
const MIDDLE = (WEST + EAST) / 2;
const WIDTH = EAST - WEST;
const BURNT_COPPER = '#a85f2a';

/** Stones of the dry walls, lighter and darker, standing proud, on each side in turn and clear of its door or window. */
function wallStones(k: Kit) {
  for (let i = 0; i < 18; i++) {
    const t = ((i * 7) % 9) / 9;
    const y = 0.2 + ((i * 5) % 7) * 0.3;
    const c = [GRANITE3, GRANITE2, STONE2][i % 3];
    const x = WEST + 0.4 + t * (WIDTH - 0.8);
    const z = -SOUTH + 0.5 + t * (2 * SOUTH - 1);
    const side = i % 4;
    if (side === 0 && Math.abs(x - MIDDLE - 0.6) > 0.8) k.deco(0.6, 0.26, 0.06, c, x, y, SOUTH + 0.02);
    if (side === 1) k.deco(0.6, 0.26, 0.06, c, x, y, -SOUTH - 0.02);
    const besideWindow = Math.abs(z) > 0.6 || y < 1 || y > 1.95;
    if (side === 2 && besideWindow) k.deco(0.06, 0.26, 0.6, c, WEST - 0.02, y, z);
    if (side === 3) k.deco(0.06, 0.26, 0.6, c, EAST + 0.02, y, z);
  }
}

/** A plank roof held down with stones. */
function hutRoof(k: Kit) {
  gable(k, {
    ax: 'z',
    across: WIDTH + 1,
    y: HEIGHT,
    n: 3,
    rise: 0.36,
    top: 1.4,
    ends: [-SOUTH - 0.3, SOUTH + 0.5],
    walls: [-SOUTH, SOUTH],
    c: WEATHERED,
    face: '#a08060',
  });
  k.deco(WIDTH - 1, 0.04, 2 * SOUTH - 1, '#6e5640', MIDDLE, HEIGHT - 0.04, 0);
  for (const [x, z, i] of [
    [-0.3 - 2.3, -1.6, 0],
    [-2.7, 1.2, 0],
    [1.4, -0.6, 0],
    [1.5, 2.2, 0],
    [-1.7, 0.3, 1],
    [0.3, -1.9, 1],
    [0.4, 1.6, 1],
  ])
    k.deco(0.42, 0.22, 0.38, i ? GRANITE : GRANITE3, x, HEIGHT + (i + 1) * 0.36, z);
}

/** An open lean-to on the east: two posts, a roof of planks, and the cauldron over its fire. */
function cheeseKitchen(k: Kit) {
  for (const z of [-2.2, 2.2]) k.off(0.2, 2.2, 0.2, LARCH2, 3.1, 0, z);
  k.span(EAST, 2.3, -2.6, 2.4, 2.52, 2.6, WEATHERED, { off: true });
  k.span(2.4, 2.08, -2.6, 3.4, 2.3, 2.6, WEATHERED, { off: true });
  k.deco(1.8, 0.04, 5, '#9c7647', 2.4, 0, 0);
  const x = 2.3;
  const z = 0.6;
  k.off(1.3, 0.28, 1.3, GRANITE2, x, 0, z);
  k.deco(0.7, 0.2, 0.7, EMBER, x, 0.24, z, { glow: true, emit: 'embers' });
  k.deco(0.3, 0.3, 0.3, '#ffcf3f', x, 0.28, z, glow);
  k.off(0.7, 0.75, 0.7, COPPER, x, 0.48, z);
  round(k, x, 0.62, z, 0.6, 0.5, COPPER);
  round(k, x, 0.5, z, 0.46, 0.12, BURNT_COPPER);
  round(k, x, 1.12, z, 0.62, 0.1, BURNT_COPPER);
  k.deco(0.8, 0.04, 0.8, EDELWEISS, x, 1.2, z, { emit: 'smoke' });
  k.deco(0.12, 1.9, 0.12, IRON, x, 0, z - 0.75);
  k.deco(0.08, 0.08, 0.8, IRON, x, 1.85, z - 0.4);
  k.deco(0.04, 0.6, 0.04, IRON, x, 1.25, z);
  k.deco(0.06, 1.1, 0.06, LARCH, x + 0.3, 1.1, z + 0.2, { rz: -0.5 });
  k.hang(2.6, 2.08, -1.4, 0.4);
  // Cheese moulds drying on the wall.
  for (const z of [-1.6, -0.9]) {
    k.deco(0.06, 0.2, 0.5, LARCH, EAST + 0.03, 1.4, z);
    k.deco(0.06, 0.16, 0.4, CHEESE, EAST + 0.06, 1.42, z);
  }
}

/**
 * A herders' hut on the summer alp: dry-stone walls, a plank roof held down with stones, and on the east an open
 * lean-to where cheese is made over a fire. One room, a door to the south and a window to the west.
 */
piece('Buildings', 'ground', 'Alp hut', {}, k => {
  k.wall('x', MIDDLE, SOUTH - 0.25, WIDTH, HEIGHT, [[0.6, 1.2, 0, 2.15]], GRANITE, 0, 0.5, LARCH2);
  k.wall('x', MIDDLE, -SOUTH + 0.25, WIDTH, HEIGHT, [], GRANITE, 0, 0.5);
  k.wall('z', WEST + 0.25, 0, 2 * SOUTH - 1, HEIGHT, [[0, 0.8, 1.1, 1.9]], GRANITE, 0, 0.5, LARCH2);
  k.wall('z', EAST - 0.25, 0, 2 * SOUTH - 1, HEIGHT, [], GRANITE, 0, 0.5);
  k.deco(WIDTH - 1, 0.04, 2 * SOUTH - 1, '#b39a78', MIDDLE, 0, 0);
  wallStones(k);
  hutRoof(k);
  k.lamp(MIDDLE, HEIGHT - 0.24, 0, 4);
  // The bed, and outside the bench in the sun.
  k.off(1, 0.4, 2, LARCH2, WEST + 1.1, 0, -1);
  k.deco(0.9, 0.12, 1.9, HAY, WEST + 1.1, 0.4, -1);
  k.deco(0.8, 0.1, 0.5, '#b8433a', WEST + 1.1, 0.5, -1.6);
  cheeseKitchen(k);
  k.off(1.8, 0.45, 0.45, LARCH2, -2, 0, SOUTH + 0.4);
  k.deco(1.9, 0.07, 0.5, WEATHERED, -2, 0.42, SOUTH + 0.4);
});

function cheeses(k: Kit) {
  for (const y of [0.16, 0.81, 1.46]) {
    for (let i = 0; i < 4; i++) {
      const x = -0.84 + i * 0.56;
      cheese(k, x, y, 0.08, 0.25);
      if ((i + y * 10) % 3 < 1) cheese(k, x, y + 0.17, 0.08, 0.22);
    }
  }
  k.deco(0.5, 0.1, 0.12, EDELWEISS, 0.9, 1.95, 0.24);
  k.deco(0.12, 0.2, 0.04, INK, -0.9, 1.7, 0.22);
}

/** A bear, a cow, a goat; bowls and spoons; chisels and a mallet. */
function carvings(k: Kit) {
  bear(k, -0.75, 1.46, 0.05, 0.4);
  bear(k, 0.75, 0.16, 0.05, 0.38);
  for (const [x, y, c] of [
    [0.1, 1.46, PLANK],
    [-0.6, 0.81, SAWN],
  ] as const) {
    k.deco(0.42, 0.22, 0.16, c, x, y + 0.14, 0.05);
    k.deco(0.16, 0.16, 0.14, c, x + 0.26, y + 0.28, 0.05);
    for (const e of both) k.deco(0.06, 0.14, 0.06, c, x + e * 0.15, y, 0.05);
  }
  for (const x of [0.55, 0.9]) round(k, x, 1.46, 0.05, 0.16, 0.12, CUT_WOOD);
  for (let i = 0; i < 4; i++) {
    k.deco(0.04, 0.24, 0.04, LARCH2, 0.1 + i * 0.12, 0.84, 0.25);
    k.deco(0.03, 0.1, 0.02, STEEL, 0.1 + i * 0.12, 0.76, 0.25);
  }
  k.deco(0.3, 0.14, 0.14, CUT_WOOD, -0.5, 0.16, 0.08);
  k.deco(0.05, 0.3, 0.05, LARCH2, -0.36, 0.16, 0.2, { rz: -1 });
  for (let i = 0; i < 3; i++)
    k.deco(0.06, 0.06, 0.4, [SAWN, CUT_WOOD, PLANK][i], 0, 0.18 + i * 0.07, 0.08, { ry: i * 0.3 });
}

/**
 * A rack against a wall, its back to the north: cheeses in a cellar, or a carver's figures and tools. Solid the same
 * either way.
 */
piece('Furniture', 'ground', 'Cellar shelves', { look: choice('cheese', 'cheese', 'carvings') }, (k, v) => {
  k.off(2.4, 2, 0.5, LARCH2, 0, 0, -0.05);
  for (const y of [0.1, 0.75, 1.4]) k.deco(2.44, 0.06, 0.6, LARCH, 0, y, 0);
  for (const s of both) k.deco(0.1, 2.04, 0.62, LARCH2, s * 1.17, 0, 0);
  if (v.look === 'cheese') cheeses(k);
  else carvings(k);
});
/** A sawmill's bench: a log on a carriage against a big round blade. Cover a crouching player can hide behind. */
piece('Cover and props', 'ground', 'Saw bench', {}, k => {
  k.off(3.2, 0.75, 1, WEATHERED, 0, 0, 0);
  for (const s of both) {
    for (const e of both) k.deco(0.14, 0.77, 0.14, LARCH2, s * 1.45, 0, e * 0.42);
  }
  k.deco(3.3, 0.08, 1.1, LARCH2, 0, 0.7, 0);
  for (const x of [-1.2, 1.2]) k.deco(0.12, 0.12, 1.1, IRON, x, 0.62, 0);
  k.off(2.8, 0.46, 0.5, '#a5704a', -0.2, 0.75, 0);
  k.deco(0.04, 0.42, 0.42, SAWN, -1.61, 0.77, 0);
  k.deco(0.04, 0.24, 0.24, CUT_WOOD, -1.62, 0.86, 0);
  k.deco(2.8, 0.06, 0.06, '#7a5236', -0.2, 1.21, 0.1);
  // The blade, half sunk in the bench, cutting along the log.
  disc(k, 1.25, 0.9, 0.4, 0.62, 0.03, STEEL);
  disc(k, 1.25, 0.9, 0.42, 0.14, 0.03, IRON);
  for (let i = 0; i < 6; i++)
    k.deco(0.08, 0.08, 0.035, '#9aa3ad', 1.25 + Math.cos(i * 0.6) * 0.64, 0.86 + Math.sin(i * 0.6) * 0.64, 0.4, {
      rz: 0.785,
    });
  k.deco(0.6, 0.3, 0.06, SAWN, 1.7, 0.76, 0.3);
  for (let i = 0; i < 5; i++) k.deco(0.1, 0.04, 0.1, '#e8c79a', 1.4 + i * 0.25, 0, 0.6 + (i % 2) * 0.2);
});
/** Three milk churns standing together, about 1 m high. */
piece('Cover and props', 'ground', 'Milk churns', {}, k => {
  for (const [x, z] of [
    [-0.28, 0.1],
    [0.28, 0.18],
    [0, -0.3],
  ])
    churn(k, x, 0, z, true);
});

/**
 * Unseen: a few snowflakes drift down through it and away east on the wind, by day and night. Stands on the ground, 8 m
 * tall.
 */
piece('Nature and rock', 'ground', 'Snow flurry', { w: num(10, 2, 60), d: num(10, 2, 60) }, (k, { w, d }) => {
  k.deco(w, 8, d, '#fff', 0, 0, 0, { hide: true, emit: 'snow' });
});
