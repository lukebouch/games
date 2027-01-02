// Houses in a cliff.
import type { Kit, Opening, Rect, Side } from '../../../../engine/kit.ts';
import { colour } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';

const CLAY = '#c98d55';
const CLAY_PALE = '#e6b780';
const doorway = (at = 0): Opening => [at, 1.3, 0, 2.1];
const windowAt = (at = 0): Opening => [at, 0.8, 1, 1.8];

/** The ends of its beams, showing under a roof. */
function beams(k: Kit, x0: number, x1: number, y: number, z: number, gaps: Room['gaps']) {
  for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.1) {
    // Leave the ladders to the openings in the parapet clear of the beam ends.
    if (gaps.some(([side, at, width]) => side === 's' && Math.abs(x - (x0 + x1) / 2 - at) < width / 2)) continue;
    k.deco(0.22, 0.22, 0.7, '#6b4a30', x, y, z + 0.25);
  }
}

/** A room `w` by `d` with its floor at `y`, and a roof to stand on with ways off it at its `gaps`. */
type Room = {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  colour: string;
  south: Opening[];
  east: Opening[];
  west: Opening[];
  north?: Opening[];
  gaps: [Side, number, number][];
  hole?: Rect;
  parapet?: number;
};

function room(k: Kit, { x, z, w, d, y, colour, south, east, west, north = [], gaps, hole, parapet = 0.45 }: Room) {
  k.wall('x', x, z - d / 2 + 0.2, w, 2.7, north, colour, y, 0.4, CLAY);
  k.wall('x', x, z + d / 2 - 0.2, w, 2.7, south, colour, y, 0.4, CLAY);
  k.wall('z', x - w / 2 + 0.2, z, d - 0.8, 2.7, west, colour, y, 0.4, CLAY);
  k.wall('z', x + w / 2 - 0.2, z, d - 0.8, 2.7, east, colour, y, 0.4, CLAY);
  k.slab([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y + 3, CLAY_PALE, hole ? [hole] : [], 0.3);
  k.railing([x - w / 2, z - d / 2, x + w / 2, z + d / 2], y + 3, gaps, parapet, colour, 0.35);
  beams(k, x - w / 2, x + w / 2, y + 2.45, z + d / 2, gaps);
  k.deco(w - 0.8, 0.03, d - 0.8, '#b98a5c', x, y, z);
}

function frontRow(k: Kit, walls: string) {
  room(k, {
    x: -8.5,
    z: 3,
    w: 7,
    d: 6,
    y: 0,
    colour: walls,
    south: [doorway(-1.5), windowAt(1.6)],
    east: [doorway(1)],
    west: [windowAt()],
    north: [doorway(1.5)],
    gaps: [
      ['n', 0, 6.4],
      ['s', 2, 1.4],
      ['e', -1, 2.5],
    ],
  });
  room(k, {
    x: -1.5,
    z: 3.6,
    w: 7,
    d: 4.8,
    y: 0,
    colour: CLAY_PALE,
    south: [windowAt(-2), doorway(1)],
    east: [],
    west: [doorway(0.4)],
    north: [doorway(0)],
    gaps: [
      ['n', 0, 6.4],
      ['w', 0, 3],
    ],
    hole: [-3, 3, -1.6, 4.4],
  });
  room(k, {
    x: 6.5,
    z: 3,
    w: 7,
    d: 6,
    y: 0,
    colour: CLAY,
    south: [doorway(0), windowAt(2.3)],
    east: [doorway(0)],
    west: [],
    north: [doorway(-1)],
    gaps: [
      ['n', 0, 6.4],
      ['s', -2.4, 1.4],
    ],
  });
}

function backRow(k: Kit, walls: string) {
  room(k, {
    x: -6,
    z: -3,
    w: 12,
    d: 6,
    y: 0,
    colour: CLAY,
    south: [doorway(-1), doorway(4.5)],
    east: [doorway(0)],
    west: [],
    gaps: [
      ['s', 0, 11.2],
      ['e', 0, 3],
      ['w', 0, 3],
    ],
    parapet: 0.2,
  });
  room(k, {
    x: 6,
    z: -3,
    w: 12,
    d: 6,
    y: 0,
    colour: walls,
    south: [doorway(-0.5)],
    east: [doorway(-0.5)],
    west: [doorway(0)],
    gaps: [
      ['s', 0, 11.2],
      ['w', 0, 3],
    ],
    parapet: 0.2,
  });
  // Doors that pair up need clear of one another's walls, so the back row upstairs is narrower.
  room(k, {
    x: -5.5,
    z: -3.8,
    w: 8,
    d: 4.4,
    y: 3,
    colour: CLAY_PALE,
    south: [doorway(-2), windowAt(1)],
    east: [doorway(0)],
    west: [doorway(0)],
    gaps: [
      ['s', 1.5, 1.4],
      ['e', 0, 2.4],
    ],
  });
  room(k, {
    x: 5,
    z: -3.8,
    w: 9,
    d: 4.4,
    y: 3,
    colour: CLAY,
    south: [doorway(0), windowAt(-2.6), windowAt(2.6)],
    east: [doorway(0)],
    west: [doorway(0)],
    gaps: [
      ['s', -3, 1.4],
      ['w', 0, 2.4],
      ['n', 2, 3.4],
    ],
  });
  k.box(1.2, 0.25, 1.6, '#6b4a30', 0, 5.75, -3.8);
}

function jars(k: Kit) {
  for (const [x, z, y, size] of [
    [-10.6, 7, 0, 1],
    [0.8, 7, 0, 0.8],
    [-4, 7.4, 0, 0.7],
    [9, 7, 0, 1],
    [-10, 1.6, 3, 0.8],
    [8.8, 4.4, 3, 0.9],
    [2.4, -5, 6, 0.7],
  ]) {
    k.off(0.8 * size, 0.9 * size, 0.8 * size, '#b8653b', x, y, z);
    k.deco(0.5 * size, 0.25 * size, 0.5 * size, '#c97a4b', x, y + 0.9 * size, z);
    k.deco(0.84 * size, 0.14, 0.84 * size, '#f0cfa6', x, y + 0.45 * size, z);
  }
}

function rugs(k: Kit) {
  for (const [x, z, y, colour] of [
    [-9, 4, 3, '#c8432e'],
    [6, 2, 3, '#2f8f86'],
    [-6, -4, 6, '#e8a93c'],
  ] as const) {
    k.deco(2, 0.04, 1.2, colour, x, y, z);
    k.deco(1.6, 0.05, 0.2, '#f7ecd0', x, y, z);
  }
}

function fireAndWashing(k: Kit) {
  k.off(1.4, 0.4, 1.4, '#8a6a52', 3, 0, 8.4);
  k.deco(0.7, 0.35, 0.7, '#ff9a3c', 3, 0.36, 8.4, { glow: true, emit: 'embers' });
  for (const x of [-1.6, 2]) k.deco(0.07, 1.6, 0.07, '#8a6238', x - 6, 3, 2.5);
  k.deco(3.6, 0.05, 0.05, '#d9c08a', -5.8, 4.5, 2.5);
  for (let i = 0; i < 4; i++)
    k.deco(0.5, 0.7, 0.04, ['#c8432e', '#f7ecd0', '#2f8f86', '#e8a93c'][i], -7 + i * 0.8, 3.8, 2.5, { breeze: 0.4 });
}

/**
 * Houses of mud brick built on one another's roofs, their back to a cliff in the north. Ladders go from roof to roof.
 * 24 m by 13.
 */
piece('Landmarks', 'ground', 'Cliff houses', { walls: colour('#d9a066') }, (k, { walls }) => {
  frontRow(k, walls);
  backRow(k, walls);
  room(k, {
    x: 7,
    z: -4.4,
    w: 4,
    d: 3.2,
    y: 6,
    colour: walls,
    south: [doorway(-0.5)],
    east: [windowAt()],
    west: [windowAt()],
    gaps: [['s', 0.95, 1.3]],
  });
  k.ladder(7.95, -2.8, 6, 9, 's', '#8a6238');
  k.ladder(-6.5, 6, 0, 3, 's', '#8a6238');
  k.ladder(4.1, 6, 0, 3, 's', '#8a6238');
  k.ladder(-4, -1.6, 3, 6, 's', '#8a6238');
  k.ladder(2, -1.6, 3, 6, 's', '#8a6238');
  k.ladder(-2.3, 3, 0, 3, 's', '#8a6238');
  jars(k);
  rugs(k);
  fireAndWashing(k);
  for (const [x, z] of [
    [-8.5, 3],
    [-1.5, 3.4],
    [6.5, 3],
    [-6, -3],
    [6, -3],
  ])
    k.lamps.push({ x, y: 1.9, z, i: 3 });
});
