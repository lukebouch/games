// The laboratory on the bed off Splashdown's island. It stands on legs, its floor 3 m over level sand at 0.
import { hash, type Kit, type Rect, type Side } from '../../../../engine/kit.ts';
import { both } from '../../../../engine/pieces/parts.ts';
import {
  type At,
  barnacles,
  beam,
  bed,
  CORAL,
  coral,
  drift,
  drum,
  log,
  pane,
  pool,
  round,
  TAU,
  weed,
} from '../growth.ts';
import { piece } from '../piece.ts';
import {
  dome,
  DOOR,
  FLOOR,
  HULL,
  HULL2,
  INK,
  leg,
  RIBS,
  screen,
  STEEL,
  TILES,
  TRIM,
  tube,
  WET,
  YELLOW,
} from './domes.ts';

const TEAL = '#2bb3b1';
const WARM = '#ffe2a0';
const RED = '#e5483a';
const LEAF = ['#3f9148', '#66bd5c', '#4faa52', '#8fcf5a'];

const MIDDLE_DOME = 5.4;
const MOON_POOL: Rect = [-1.7, -1.7, 1.7, 1.7];
const DOCK_POOL: Rect = [8, -1.2, 10.8, 1.2];
const SIGNS: Record<Side, [w: number, h: number, c: string, x: number, y: number, turn?: number][]> = {
  w: [
    [0.7, 0.42, INK, 0, 0],
    [0.5, 0.06, '#7ff5a0', 0, 0.12, 0.5],
    [0.3, 0.06, '#7ff5a0', 0.1, 0.24],
  ],
  e: [
    [0.8, 0.24, YELLOW, 0, 0.04],
    [0.22, 0.18, YELLOW, 0, 0.26],
    [0.14, 0.14, INK, 0.22, 0.1],
  ],
  n: [
    [0.08, 0.4, RIBS, 0, 0],
    [0.26, 0.26, LEAF[1], -0.16, 0.18, 0.785],
    [0.3, 0.3, LEAF[3], 0.18, 0.12, 0.785],
  ],
  s: [
    [0.8, 0.12, RIBS, 0, 0.04],
    [0.24, 0.12, YELLOW, -0.26, 0.16],
    [0.5, 0.1, TEAL, 0.12, 0.16],
  ],
};
const WEST = -12.4;
const NORTH = -10;
const SOUTH = 10;
const DOCK_FROM = 6.7;
const DOCK_TO = 11.4;
const DOCK_HALF = 2.4;
const DOCK_MIDDLE = (DOCK_FROM + DOCK_TO) / 2;

/** The middle dome, its pool lit from under the rim, and stripes round that to mind. */
function middleDome(k: Kit) {
  dome(k, 0, 0, MIDDLE_DOME, 4.7, ['e', 'n', 's', 'w'], [MOON_POOL], 1);
  for (const side of both) {
    k.off(0.5, 0.26, 3.4, TILES[1], side * 1.45, 2.46, 0);
    k.deco(3.9, 0.3, 0.24, HULL, 0, 2.36, side * 1.82);
    k.deco(0.24, 0.3, 3.9, HULL, side * 1.82, 2.36, 0);
    k.deco(3.5, 0.1, 0.12, '#dffcff', 0, 2.5, side * 1.66, { glow: true });
    k.deco(0.12, 0.1, 3.5, '#dffcff', side * 1.66, 2.42, 0, { glow: true });
  }
  pool(k, -1.2, -1.7, 1.2, 1.7, WET, 5);
  for (let i = 0; i < 9; i++) {
    for (const side of both) {
      const u = -1.76 + i * 0.44;
      const c = i % 2 ? INK : YELLOW;
      k.deco(0.44, 0.05, 0.26, c, u, FLOOR, side * 1.84);
      k.deco(0.26, 0.05, 0.44, c, side * 1.84, FLOOR, u);
    }
  }
  k.lamps.push({ x: 0, y: 2, z: 0, i: 6 }, { x: 0, y: FLOOR + 3.9, z: 0, i: 8 });
  for (const side of both) {
    for (const e of both) {
      leg(k, side * 3.9, e * 2.2);
      beam(k, [side * 3.9, 0.7, e * 2.2], [side * 2.3, 2.5, e * 2.2], 0.16, 0.16, STEEL);
      k.deco(0.44, 0.14, 0.44, WARM, side * 2.9, 2.46, e * 3.6, { glow: true });
    }
  }
}

/**
 * A crane over the pool with a cage on its hook, tanks of air on a rack, suits on their pegs, and samples on a bench.
 */
function divingGear(k: Kit) {
  round(k, -2.9, FLOOR, -2.9, 3, 0.42, YELLOW, YELLOW);
  k.deco(0.7, 0.3, 0.7, STEEL, -2.9, FLOOR, -2.9);
  beam(k, [-3.2, FLOOR + 2.95, -3.2], [-0.6, FLOOR + 3.5, -0.6], 0.3, 0.3, YELLOW);
  beam(k, [-2.9, FLOOR + 1.7, -2.9], [-1.7, FLOOR + 3.1, -1.7], 0.18, 0.18, STEEL);
  k.deco(0.05, 0.9, 0.05, INK, -0.6, FLOOR + 2.6, -0.6);
  drum(k, [-0.72, FLOOR + 2.6, -0.6], [-0.48, FLOOR + 2.6, -0.6], 0.36, RED);
  k.off(1.7, 0.3, 0.6, STEEL, 3, FLOOR, -3.2);
  for (let i = 0; i < 4; i++) {
    const x = 2.4 + i * 0.4;
    k.off(0.32, 1, 0.32, [YELLOW, TRIM][i % 2], x, FLOOR + 0.3, -3.2);
    k.deco(0.3, 1, 0.3, [YELLOW, TRIM][i % 2], x, FLOOR + 0.3, -3.2, { ry: TAU / 8 });
    k.deco(0.14, 0.2, 0.14, INK, x, FLOOR + 1.3, -3.2);
  }
  k.deco(1.8, 0.1, 0.1, STEEL, 3, FLOOR + 0.95, -3);
  for (const [x, z] of [
    [-4.1, 1.9],
    [-2, 4],
  ])
    k.deco(0.1, 2, 0.1, STEEL, x, FLOOR, z);
  beam(k, [-4.1, FLOOR + 1.95, 1.9], [-2, FLOOR + 1.95, 4], 0.1, 0.1, STEEL);
  for (let i = 0; i < 3; i++) {
    const x = -3.75 + i * 0.7;
    const z = 2.25 + i * 0.7;
    const c = [TEAL, INK, TRIM][i];
    const y = FLOOR + 0.4;
    k.deco(0.5, 0.8, 0.26, c, x, y + 0.6, z, { ry: -0.785 });
    k.deco(0.33, 0.32, 0.32, c, x, y + 1.38, z, { ry: -0.785 });
    for (const side of both) {
      k.deco(0.2, 0.7, 0.22, c, x + side * 0.1, y, z + side * 0.1, { ry: -0.785 });
      k.deco(0.14, 0.66, 0.18, c, x + side * 0.2, y + 0.66, z + side * 0.2, { ry: -0.785 });
    }
    k.deco(0.32, 0.18, 0.08, '#9fe6ff', x + 0.14, y + 1.52, z - 0.14, { ry: -0.785 });
  }
  k.off(1.5, 0.8, 0.7, HULL2, 3, FLOOR, 3.1);
  k.deco(1.6, 0.08, 0.8, TEAL, 3, FLOOR + 0.8, 3.1);
  for (let i = 0; i < 4; i++) {
    k.deco(0.16, 0.34, 0.16, ['#7ff5a0', '#ff9ec4', '#7fd8ff', '#ffd98a'][i], 2.5 + i * 0.32, FLOOR + 0.88, 3.1, {
      glow: true,
    });
    k.deco(0.1, 0.1, 0.1, RIBS, 2.5 + i * 0.32, FLOOR + 1.22, 3.1);
  }
}

/** A sign over each door of the middle dome, for what is through it. */
function doorSigns(k: Kit) {
  for (const d of ['w', 'e', 'n', 's'] as const) {
    const from = k.boxes.length;
    const s = d === 'n' || d === 'w' ? 1 : -1;
    k.deco(2.6, 0.56, 0.14, [TEAL, TRIM][+(d === 'n' || d === 's')], 0, FLOOR + 2.32, -s * 4.98);
    for (const [w, h, c, x, y, turn = 0] of SIGNS[d]) k.deco(w, h, 0.1, c, x, FLOOR + 2.38 + y, -s * 4.9, { rz: turn });
    for (const e of both) k.deco(0.22, 2.4, 0.3, HULL, e * 1.16, FLOOR, -s * 5.12);
    if (d === 'e' || d === 'w') {
      for (const b of k.boxes.slice(from)) {
        const { x0, x1, z0, z1 } = b;
        b.x0 = z0;
        b.x1 = z1;
        b.z0 = -x1;
        b.z1 = -x0;
      }
    }
  }
}

/** Its mast, whose light can be seen a long way off. */
function mast(k: Kit) {
  const y = FLOOR + 4.9;
  round(k, 0, y, 0, 1.4, 0.4, HULL, HULL2);
  for (let i = 0; i < 3; i++) k.deco(0.44, 0.24, 0.44, TRIM, 0, y + 0.1 + i * 0.44, 0);
  k.deco(0.8, 0.6, 0.8, WARM, 0, y + 1.4, 0, { glow: true });
  k.deco(0.7, 0.56, 0.7, WARM, 0, y + 1.42, 0, { glow: true, ry: TAU / 8 });
  k.off(0.96, 0.14, 0.96, HULL, 0, y + 2, 0);
  for (const side of both) {
    k.deco(0.07, 0.62, 0.07, HULL, side * 0.42, y + 1.4, 0.42);
    k.deco(0.07, 0.62, 0.07, HULL, side * 0.42, y + 1.4, -0.42);
  }
  k.lamps.push({ x: 0, y: y + 2.4, z: 0, i: 6 });
}

/** The control room: screens round the west of it, and the sea bed drawn in light on a table. */
function controlRoom(k: Kit) {
  dome(k, WEST, 0, 4.2, 3.6, ['e'], [], 2);
  tube(k, 'x', 0, WEST + 4.2, -MIDDLE_DOME);
  for (const side of both) {
    for (const x of [WEST - 2.6, WEST + 2.4]) leg(k, x, side * 2.3);
  }
  k.off(0.8, 0.85, 3, HULL, WEST - 3.3, FLOOR, 0);
  k.deco(0.9, 0.1, 3.1, TEAL, WEST - 3.25, FLOOR + 0.85, 0);
  for (let i = -1; i <= 1; i++) {
    k.deco(0.12, 0.2, 0.18, STEEL, WEST - 3.5, FLOOR + 0.94, i * 1.02);
    screen(k, 'x', {
      x: WEST - 3.5,
      y: FLOOR + 1.15,
      z: i * 1.02,
      w: 0.86,
      h: 0.6,
      c: ['#1fbf9a', '#2f8fd6', '#e08a2f'][i + 1],
      facing: 1,
      seed: i + 5,
    });
    for (let j = 0; j < 4; j++)
      k.deco(0.12, 0.06, 0.12, [RED, YELLOW, '#7ff5a0', TEAL][j], WEST - 3.02, FLOOR + 0.93, i * 1.02 - 0.3 + j * 0.2, {
        glow: true,
      });
  }
  for (const side of both) {
    k.off(1.8, 0.85, 0.7, HULL, WEST - 1, FLOOR, side * 3.2);
    k.deco(1.9, 0.1, 0.8, TEAL, WEST - 1, FLOOR + 0.85, side * 3.16);
    for (const x of [WEST - 1.45, WEST - 0.5]) k.deco(0.18, 0.2, 0.12, STEEL, x, FLOOR + 0.94, side * 3.36);
    screen(k, 'z', {
      x: WEST - 1.45,
      y: FLOOR + 1.15,
      z: side * 3.36,
      w: 0.8,
      h: 0.6,
      c: side > 0 ? '#8f6fe0' : '#1fbf9a',
      facing: -side,
      seed: 9 + side,
    });
    screen(k, 'z', {
      x: WEST - 0.5,
      y: FLOOR + 1.15,
      z: side * 3.36,
      w: 0.8,
      h: 0.6,
      c: side > 0 ? '#1fbf9a' : '#d85f7a',
      facing: -side,
      seed: 12 + side,
    });
    k.off(0.5, 0.5, 0.5, INK, WEST - 2.2, FLOOR, side * 1.05);
    k.deco(0.12, 0.8, 0.5, TRIM, WEST - 1.92, FLOOR + 0.4, side * 1.05);
  }
  round(k, WEST + 0.4, FLOOR, 0, 0.75, 1.5, HULL2, HULL);
  drum(k, [WEST + 0.4, FLOOR + 0.72, 0], [WEST + 0.4, FLOOR + 0.86, 0], 1.8, INK);
  drum(k, [WEST + 0.4, FLOOR + 0.84, 0], [WEST + 0.4, FLOOR + 0.89, 0], 1.6, '#1b6f8f');
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const r = 0.62 * Math.sqrt(i / 12);
    k.deco(
      0.2,
      0.06 + 0.34 * hash(i, 1, 303) * (1 - r),
      0.2,
      i % 3 ? '#7ff5e0' : '#d8ffe6',
      WEST + 0.4 + r * Math.cos(a),
      FLOOR + 0.88,
      r * Math.sin(a),
      { glow: true, ry: a },
    );
  }
  k.deco(0.5, 0.15, 0.5, WARM, WEST, FLOOR + 3.4, 0, { glow: true });
  k.lamps.push({ x: WEST, y: FLOOR + 2.9, z: 0, i: 6 });
}

/** What grows in one of the beds: tomatoes to the east, sunflowers and pumpkins to the west. */
function plants(k: Kit, side: number, x: number) {
  for (let i = 0; i < 4; i++) {
    const z = NORTH - 1.2 + i * 0.8;
    const y = FLOOR + 0.5;
    if (side > 0) {
      k.deco(0.06, 1.3, 0.06, '#c79a68', x, y, z);
      for (let j = 0; j < 3; j++) {
        k.deco(0.5 - j * 0.08, 0.26, 0.44, LEAF[(i + j) % 4], x, y + 0.2 + j * 0.36, z, { ry: i + j });
        k.deco(
          0.16,
          0.16,
          0.16,
          i % 2 ? RED : TRIM,
          x - 0.2 + 0.36 * hash(i, j, 304),
          y + 0.26 + j * 0.34,
          z + (j % 2 ? 0.22 : -0.22),
        );
      }
    } else if (i % 2) {
      k.deco(0.08, 1.2, 0.08, LEAF[0], x, y, z);
      drum(k, [x, y + 1.3, z], [x + 0.15, y + 1.32, z], 0.6, YELLOW);
      drum(k, [x + 0.13, y + 1.31, z], [x + 0.19, y + 1.32, z], 0.28, '#7a4a2a');
      k.deco(0.44, 0.06, 0.2, LEAF[1], x, y + 0.6, z, { rz: 0.4 });
    } else {
      k.deco(0.62, 0.34, 0.6, TRIM, x, y - 0.02, z, { ry: 0.3 });
      k.deco(0.5, 0.4, 0.5, '#ff9f4f', x, y - 0.02, z, { ry: 1.08 });
      k.deco(0.09, 0.2, 0.09, LEAF[0], x, y + 0.36, z);
      k.deco(0.6, 0.06, 0.3, LEAF[2], x + 0.3, y, z + 0.4, { ry: 0.8 });
    }
  }
  k.deco(0.14, 0.1, 2.6, '#ff9ae0', side * 1.7, FLOOR + 2.5, NORTH, { glow: true });
  k.deco(0.24, 0.06, 2.7, HULL, side * 1.7, FLOOR + 2.6, NORTH);
  for (const s of both)
    beam(k, [side * 1.7, FLOOR + 2.63, NORTH + s], [side * 0.6, FLOOR + 3.6, NORTH + s * 0.6], 0.05, 0.05, STEEL);
}

/** The greenhouse: beds of earth down both sides, a tree at the end, and lamps for them to grow by. */
function greenhouse(k: Kit) {
  dome(k, 0, NORTH, 3.8, 3.6, ['s'], [], 3);
  tube(k, 'z', 0, NORTH + 3.8, -MIDDLE_DOME);
  for (const side of both) {
    for (const z of [NORTH - 2.2, NORTH + 2]) leg(k, side * 2.3, z);
  }
  for (const side of both) {
    const x = side * 2.35;
    k.off(1.1, 0.5, 3.2, TRIM, x, FLOOR, NORTH);
    k.deco(0.96, 0.1, 3.06, '#6b4a33', x, FLOOR + 0.44, NORTH);
    k.deco(0.12, 0.12, 3.3, HULL, x - side * 0.55, FLOOR + 0.42, NORTH);
    plants(k, side, x);
  }
}

/** A tree in a tub at its far end. */
function greenhouseTree(k: Kit) {
  k.off(1.4, 0.5, 0.9, TRIM, 0, FLOOR, NORTH - 3);
  k.deco(1.26, 0.08, 0.76, '#6b4a33', 0, FLOOR + 0.46, NORTH - 3);
  beam(k, [0, FLOOR + 0.4, NORTH - 3], [0.1, FLOOR + 2.3, NORTH - 2.5], 0.24, 0.24, '#a06a44');
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    beam(
      k,
      [0.1, FLOOR + 2.25, NORTH - 2.5],
      [0.1 + 1.1 * Math.cos(a), FLOOR + 1.95 + 0.3 * (i % 2), NORTH - 2.5 + 0.95 * Math.sin(a)],
      0.36,
      0.06,
      LEAF[i % 4],
    );
  }
  for (let i = 0; i < 4; i++)
    k.deco(
      0.12,
      0.34,
      0.12,
      YELLOW,
      0.1 + 0.16 * Math.cos(i * 1.6),
      FLOOR + 1.8,
      NORTH - 2.4 + 0.16 * Math.sin(i * 1.6),
      {
        rz: 0.2,
      },
    );
  k.lamps.push({ x: 0, y: FLOOR + 2.7, z: NORTH, i: 6 });
}

/** Where they sleep, eat and keep a goldfish. */
function quarters(k: Kit) {
  dome(k, 0, SOUTH, 3.8, 3.6, ['n'], [], 4);
  tube(k, 'z', 0, MIDDLE_DOME, SOUTH - 3.8);
  for (const side of both) {
    for (const z of [SOUTH - 2, SOUTH + 2.2]) leg(k, side * 2.3, z);
  }
  for (const side of both) {
    const x = side * 2.75;
    k.off(0.95, 0.4, 2.1, HULL2, x, FLOOR, SOUTH - 0.3);
    for (const y of [FLOOR + 0.4, FLOOR + 1.45]) {
      k.deco(0.95, 0.12, 2.1, HULL, x, y - 0.1, SOUTH - 0.3);
      k.deco(0.88, 0.18, 2, [TEAL, TRIM, CORAL[2], '#3f6fb0'][+(side > 0) * 2 + +(y > FLOOR + 1)], x, y, SOUTH - 0.3);
      k.deco(0.7, 0.18, 0.42, '#fffdf4', x, y + 0.12, SOUTH - 1);
    }
    for (const z of [SOUTH - 1.34, SOUTH + 0.74]) k.deco(0.09, 1.95, 0.09, STEEL, x - side * 0.45, FLOOR, z);
  }
  round(k, 0, FLOOR, SOUTH + 2.2, 0.72, 0.5, HULL2, STEEL);
  drum(k, [0, FLOOR + 0.7, SOUTH + 2.2], [0, FLOOR + 0.8, SOUTH + 2.2], 1.4, '#b07a50');
  drum(k, [0, FLOOR + 0.8, SOUTH + 2.2], [0, FLOOR + 1.16, SOUTH + 2.2], 0.5, '#8fe0f0');
  k.deco(0.22, 0.14, 0.09, TRIM, 0, FLOOR + 0.94, SOUTH + 1.94);
  k.deco(0.1, 0.16, 0.06, '#ffb45c', 0.14, FLOOR + 0.93, SOUTH + 1.94);
  for (const side of both) k.deco(0.2, 0.2, 0.2, [RED, TEAL][+(side > 0)], side * 0.5, FLOOR + 0.8, SOUTH + 2.1);
  k.off(1.7, 0.45, 0.6, CORAL[4], 0, FLOOR, SOUTH + 3.28);
  k.deco(1.7, 0.5, 0.2, CORAL[4], 0, FLOOR + 0.45, SOUTH + 3.5);
  for (const side of both)
    k.deco(0.44, 0.4, 0.16, YELLOW, side * 0.5, FLOOR + 0.45, SOUTH + 3.34, { rx: 0.2, rz: 0.2 * side });
  k.deco(1.9, 0.04, 1.5, TEAL, 0, FLOOR, SOUTH);
  k.deco(1.5, 0.05, 1.1, '#8fe0d8', 0, FLOOR, SOUTH);
  k.deco(0.5, 0.15, 0.5, WARM, 0, FLOOR + 3.4, SOUTH, { glow: true });
  k.lamps.push({ x: 0, y: FLOOR + 2.8, z: SOUTH, i: 6 });
}

/** The dock, a room of steel with round windows and a pool by the sub. */
function dock(k: Kit) {
  tube(k, 'x', 0, MIDDLE_DOME, DOCK_FROM);
  k.slab([DOCK_FROM - 0.15, -DOCK_HALF - 0.15, DOCK_TO + 0.15, DOCK_HALF + 0.15], FLOOR, TILES[0], [DOCK_POOL], 0.4);
  k.off(0.6, 0.26, 2.4, TILES[1], 8.3, 2.46, 0);
  pool(k, 8.6, -1.2, 10.8, 1.2, WET, 6);
  k.air(DOCK_FROM, WET, -DOCK_HALF, DOCK_TO, FLOOR + 2.7, DOCK_HALF);
  for (const side of both) {
    k.wall(
      'x',
      DOCK_MIDDLE,
      side * DOCK_HALF,
      DOCK_TO - DOCK_FROM + 0.3,
      2.6,
      [
        [-1.2, 1.2, 0.8, 2],
        [1.2, 1.2, 0.8, 2],
      ],
      HULL,
      FLOOR,
      0.3,
      TRIM,
    );
    for (const u of [-1.2, 1.2]) {
      pane(k, 'x', DOCK_MIDDLE + u, FLOOR + 0.8, side * DOCK_HALF, 1.2, 1.2, 7 + u, 0.16);
      for (const e of both) {
        for (const f of both)
          k.deco(0.5, 0.16, 0.4, HULL, DOCK_MIDDLE + u + e * 0.52, FLOOR + 1.32 + f * 0.52, side * DOCK_HALF, {
            rz: -e * f * 0.785,
          });
      }
    }
    k.deco(DOCK_TO - DOCK_FROM + 0.4, 0.2, 0.4, TRIM, DOCK_MIDDLE, FLOOR - 0.1, side * DOCK_HALF);
    beam(
      k,
      [DOCK_FROM - 0.15, FLOOR + 2.78, side * 2.1],
      [DOCK_TO + 0.15, FLOOR + 2.78, side * 2.1],
      0.7,
      0.16,
      HULL2,
      false,
      { rx: side * 0.6 },
    );
  }
  k.wall('z', DOCK_FROM, 0, 2 * DOCK_HALF - 0.3, 2.6, [[0, 2.24, 0, DOOR]], HULL, FLOOR, 0.3, TRIM);
  k.wall('z', DOCK_TO, 0, 2 * DOCK_HALF - 0.3, 2.6, [[0, 2.6, 0.7, 2.1]], HULL, FLOOR, 0.3, TRIM);
  pane(k, 'z', DOCK_TO, FLOOR + 0.7, 0, 2.6, 1.4, 9);
  k.deco(0.12, 1.4, 0.12, HULL, DOCK_TO, FLOOR + 0.7, 0);
  k.off(DOCK_TO - DOCK_FROM + 0.3, 0.2, 2 * DOCK_HALF + 0.3, HULL2, DOCK_MIDDLE, FLOOR + 2.6, 0);
  k.off(DOCK_TO - DOCK_FROM - 0.2, 0.2, 3.6, HULL, DOCK_MIDDLE, FLOOR + 2.8, 0);
  for (const side of both) {
    for (const x of [DOCK_FROM + 0.6, DOCK_TO - 0.6]) leg(k, x, side * 1.9);
  }
  for (const side of both) {
    k.deco(3.1, 0.05, 0.16, YELLOW, 9.4, FLOOR, side * 1.3);
    k.deco(0.12, 0.2, 2.6, '#dffcff', 9.4 + side * 1.44, 2.42, 0, { glow: true });
  }
  k.deco(0.16, 0.05, 2.76, YELLOW, 7.9, FLOOR, 0);
  k.off(0.5, 1.1, 0.5, TEAL, 7.2, FLOOR, -1.9);
  k.deco(0.54, 0.3, 0.1, YELLOW, 7.2, FLOOR + 0.66, -1.64);
  // The switches sit between the portlights, on the solid part of the wall.
  k.deco(1, 0.56, 0.12, TEAL, DOCK_MIDDLE, FLOOR + 1.36, DOCK_HALF - 0.2);
  for (const side of [-1, 0, 1])
    k.deco(0.1, 0.3, 0.1, side ? YELLOW : RED, DOCK_MIDDLE + 0.3 * side, FLOOR + 1.5, DOCK_HALF - 0.28, { rz: 0.2 });
  k.deco(0.5, 0.12, 0.5, WARM, 9, FLOOR + 2.5, 0, { glow: true });
  k.lamps.push({ x: 9, y: FLOOR + 2.1, z: 0, i: 5 });
}

/** Arms that hold the sub, with a hose to fill it, and lights along its berth. */
function berth(k: Kit) {
  for (const side of both) {
    beam(k, [11.4, 2.7, side * 2], [12.4, 2.5, side * 2.2], 0.3, 0.3, YELLOW, true);
    k.deco(0.3, 0.8, 0.5, INK, 12.5, 2.1, side * 2.2);
    for (const x of [12.4, 15.8]) {
      k.off(0.24, 0.5, 0.24, STEEL, x, 0, side * 3.2);
      k.deco(0.34, 0.3, 0.34, side > 0 ? '#7ff5a0' : '#ff7f87', x, 0.5, side * 3.2, { glow: true });
    }
  }
  for (let i = 0; i < 6; i++)
    beam(
      k,
      [11.5 + i * 0.22, 4 - [0, 0.5, 0.85, 1, 0.95, 0.7][i], -1.1],
      [11.72 + i * 0.22, 4 - [0.5, 0.85, 1, 0.95, 0.7, 0.4][i], -1.1],
      0.14,
      0.14,
      TRIM,
    );
  for (let i = 0; i < 5; i++) k.deco(0.5, 0.05, 0.16, YELLOW, 14, 0, -2.8 + i * 1.4);
}

/** A dish that listens. */
function dish(k: Kit) {
  const x = -9;
  const z = -9.2;
  round(k, x, -0.6, z, 2.5, 0.6, STEEL, HULL2);
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3 + 0.4;
    beam(
      k,
      [x, 1.3, z],
      [x + 1.5 * Math.cos(a), bed(k, x + 1.5 * Math.cos(a), z + 1.5 * Math.sin(a)), z + 1.5 * Math.sin(a)],
      0.2,
      0.2,
      STEEL,
    );
  }
  const middle: At = [x, 2.4, z];
  const aim = [-0.42, 0.78, -0.46];
  const along = (t: number): At => [middle[0] + aim[0] * t, middle[1] + aim[1] * t, middle[2] + aim[2] * t];
  drum(k, along(-0.3), along(0.2), 1.3, STEEL);
  drum(k, along(0.15), along(0.42), 2.9, HULL2);
  drum(k, along(0.4), along(0.66), 4, HULL);
  drum(k, along(0.6), along(0.72), 3.2, TEAL);
  drum(k, along(0.66), along(0.76), 1.8, '#8fe0d8');
  beam(k, along(0.6), along(2), 0.14, 0.14, STEEL);
  drum(k, along(1.9), along(2.2), 0.6, TRIM);
  k.deco(0.3, 0.3, 0.3, WARM, along(2.35)[0], along(2.35)[1] - 0.15, along(2.35)[2], { glow: true });
  k.off(1.9, 0.6, 1.9, HULL, x, 2.4, z, { hide: true });
}

/** Tanks of air, and the pipe from them. */
function tanks(k: Kit) {
  for (const [x, z, c] of [
    [7.6, 8.4, YELLOW],
    [9.4, 8.8, HULL2],
  ] as const) {
    drum(k, [x, 0.3, z], [x, 2.9, z], 1.5, c);
    k.off(1.3, 2.6, 1.3, c, x, 0.3, z, { hide: true });
    k.footing(1.7, 0.3, 1.7, STEEL, x, 0, z);
    drum(k, [x, 2.86, z], [x, 3.12, z], 1.2, c);
    k.deco(0.3, 0.3, 0.3, RED, x, 3.1, z);
    for (const y of [0.7, 1.9]) drum(k, [x, y, z], [x, y + 0.16, z], 1.58, INK);
  }
  log(k, [7.6, 0.6, 7.8], [6.2, 0.6, 3.4], 0.2, TRIM, false);
  log(k, [6.2, 0.6, 3.4], [6.2, 2.7, 2.6], 0.2, TRIM, false);
}

/** An old diver. */
function diver(k: Kit) {
  const x = -7.4;
  const z = 7.4;
  k.off(0.9, 1, 0.6, '#b98352', x, 0.9, z);
  k.deco(1.3, 0.24, 0.7, '#a87444', x, 1.6, z);
  for (const side of both) {
    k.off(0.36, 0.9, 0.44, '#b98352', x + side * 0.24, 0, z);
    k.deco(0.46, 0.2, 0.66, STEEL, x + side * 0.25, 0, z + 0.08);
    beam(
      k,
      [x + side * 0.55, 1.75, z],
      [x + side * (side > 0 ? 1 : 0.8), side > 0 ? 2.5 : 1, z + 0.2],
      0.32,
      0.32,
      '#b98352',
    );
  }
  k.off(0.74, 0.7, 0.74, '#d9a441', x, 1.9, z);
  k.deco(0.72, 0.72, 0.72, '#d9a441', x, 1.89, z, { ry: TAU / 8 });
  k.deco(0.44, 0.4, 0.1, '#28465a', x, 2.04, z + 0.38);
  k.deco(0.52, 0.07, 0.14, '#f2c14a', x, 2.21, z + 0.38);
  k.deco(0.07, 0.44, 0.14, '#f2c14a', x, 2.02, z + 0.38);
  k.deco(0.9, 0.12, 0.9, '#f2c14a', x, 1.86, z);
  weed(k, x - 0.9, 0, z - 0.5, 1.3, 5);
}

/** Coral they are bringing up from little. */
function nursery(k: Kit) {
  for (let i = 0; i < 4; i++) {
    const x = 6.8 + (i % 2) * 1.7;
    const z = -9.6 + Math.floor(i / 2) * 1.7;
    k.footing(1, 0.3, 1, HULL2, x, 0, z);
    k.deco(1.06, 0.1, 1.06, TRIM, x, 0.12, z);
    coral(k, x, 0.32, z, 0.35 + 0.1 * i, i * 7 + 3);
    k.deco(0.05, 0.9, 0.05, STEEL, x + 0.44, 0.2, z + 0.44);
    k.deco(0.26, 0.18, 0.04, [RED, YELLOW, TEAL][i % 3], x + 0.56, 0.9, z + 0.44);
  }
}

/** Lights round about, and the cables to them. */
function floodlights(k: Kit) {
  for (const [x, z] of [
    [-6.8, -5.8],
    [-6.2, 6],
    [5.6, 5.4],
    [5, -6],
  ]) {
    round(k, x, -0.6, z, 2.1, 0.24, STEEL, STEEL);
    k.deco(0.6, 0.4, 0.5, INK, x, 1.4, z, { ry: Math.atan2(-x, -z) });
    k.deco(0.48, 0.3, 0.54, WARM, x, 1.45, z, { ry: Math.atan2(-x, -z), glow: true });
  }
  for (const [a, b] of [
    [
      [-3.9, 0.12, -2.4],
      [-8.4, 0.1, -8.6],
    ],
    [
      [3.9, 0.12, -2.4],
      [6.2, 0.1, -7.6],
    ],
    [
      [-3.9, 0.12, 2.4],
      [-7, 0.1, 6.8],
    ],
  ] as const)
    log(k, a, b, 0.16, INK, false);
}

/** A little growth: they do scrub it. */
function growth(k: Kit) {
  drift(k, -12.2, 3.4, 4, 2, 0.6, 1);
  drift(k, 3.4, 12.4, 3.4, 2, 0.6, 2);
  drift(k, -3, -12.6, 3, 2, 0.6, 3);
  for (const [x, z, h] of [
    [-15.4, 3.4, 2],
    [-14.8, -4.4, 1.6],
    [4.6, 12.6, 1.8],
    [-4.6, 12, 1.4],
    [4.4, -13, 1.9],
    [-4.8, -12, 1.4],
    [15.6, 5.4, 1.6],
    [12.4, -5.4, 1.4],
    [-6, 3.8, 1.1],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 100));
  for (const [x, z, s] of [
    [-16, -1, 0.9],
    [-10.4, 5.4, 0.7],
    [2.4, 13.4, 0.8],
    [11, 6, 1],
    [15.4, -5.6, 0.9],
    [-5, -7.6, 0.6],
    [3.4, -7.4, 0.7],
  ])
    coral(k, x, 0, z, s, Math.round(x * 5 + z * 3 + 140));
  for (const [x, z] of [
    [3.9, 2.2],
    [-3.9, -2.2],
    [WEST - 2.6, 2.3],
  ])
    barnacles(k, 's', z + 0.27, x, 0.9, 0.3, 5, Math.round(x + 70));
}

/**
 * Five rooms under the sea, 34 m by 28, that hold air. The middle dome has a pool in its floor to come up in, from the
 * open water underneath. West of it is the control room, north a greenhouse, south where they sleep, and east a dock
 * with a pool of its own beside the sub. Its lamps show from far off. A dish listens to the sea by the north-west
 * corner.
 */
piece('Landmarks', 'ground', 'Sea lab', {}, k => {
  middleDome(k);
  divingGear(k);
  doorSigns(k);
  mast(k);
  controlRoom(k);
  greenhouse(k);
  greenhouseTree(k);
  quarters(k);
  dock(k);
  berth(k);
  dish(k);
  tanks(k);
  diver(k);
  nursery(k);
  floodlights(k);
  growth(k);
  k.mark('craft', 14, 1.5, 0, { is: 'sub' });
  k.mark('loot', 0, FLOOR, 3.7);
  k.mark('loot', 0, FLOOR, -3.7);
  k.mark('loot', WEST - 1.6, FLOOR, 0);
  k.mark('loot', 0, FLOOR, SOUTH + 0.6);
  k.mark('loot', 7.5, FLOOR, 1.5);
});
