// The old fort's hospice, on the north wall of Alpine Pass's fort.
import { type Kit, door, win } from '../../../engine/kit.ts';
import {
  BRASS,
  EDELWEISS,
  EMBER,
  GERANIUM,
  HAY,
  HAY2,
  INK,
  LARCH,
  LARCH2,
  LIT,
  PLASTER,
  SHUTTER,
  SLATE,
  SNOW,
  SNOW2,
  STONE,
  STONE2,
  gable,
  glow,
} from '../../../engine/pieces/alpine.ts';
import { both, word } from '../../../engine/pieces/parts.ts';
import { choice, colour } from '../../../engine/pieces/piece.ts';
import { disc, geraniums } from './alpine-parts.ts';
import { piece } from './piece.ts';
import { FIR, GILT, edelweiss } from './summit.ts';

type Paint = { walls: string; roof: string; trim: string };

const WIDTH = 16;
const DEPTH = 5;
const EAST = WIDTH / 2;
const SOUTH = DEPTH / 2;
/** The front of the arcade, and its pillars along x. */
const ARCADE = SOUTH + 2.2;
const PILLARS = [-7.7, -5.2, -2.6, 0, 2.6, 5.2, 7.7];
/** The tower's middle along x, the floor of its open top, the middle of the bell in it and the top of its walls. */
const TOWER = 5.6;
const LOFT = 14;
const BELL = LOFT + 1.75;
const TOWER_TOP = LOFT + 3.3;
const PEAK = TOWER_TOP + 0.3 + 6 * 0.6;
const GLASS = '#41526a';
const BRONZE = '#c9a13a';
const COAT = '#a0522d';
const BROWN = '#6b3a1e';

/**
 * A gilt clock on the chapel. A game second advances the dial by a minute. At rest the hands show ten past ten, also in
 * the settings picture.
 */
function mountainClock(k: Kit, x: number) {
  const y = 11.64;
  disc(k, x, y, 1.755, 1.26, 0.15, LARCH2);
  disc(k, x, y, 1.86, 1.16, 0.095, GILT);
  disc(k, x, y, 1.94, 1.02, 0.086, '#fff2cc');
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6;
    const h = j % 3 ? 0.14 : 0.26;
    k.deco(0.09, h, 0.05, INK, x + Math.sin(a) * 0.84, y + Math.cos(a) * 0.84 - h / 2, 2, { rz: -a });
  }
  for (const [period, length, z, color] of [
    [720, 0.55, 2.08, INK],
    [60, 0.79, 2.17, GERANIUM],
  ] as const) {
    const a = (610 * Math.PI * 2) / period;
    k.moving({ kind: 'clock', x, y, z, period, yaw: 0 }, () => {
      k.deco(0.12, length, 0.08, color, x + (Math.sin(a) * length) / 2, y + ((Math.cos(a) - 1) * length) / 2, z, {
        rz: -a,
      });
    });
  }
  k.deco(0.28, 0.28, 0.24, BRASS, x, y - 0.14, 2.14, { rz: Math.PI / 4 });
}

/** Snow slips off the steep roof in sheets, leaving the eaves bare. */
function cornice(k: Kit, trim: string) {
  for (const side of both) {
    // The tower rises through the east end of the ridge.
    for (let i = 0; i < 5; i++) {
      const y = 6.56 + i * 0.56;
      const z = 2.85 - i * 0.56;
      const left = i < 2 ? -7.9 + i * 1.1 : -8.46;
      const right = i < 2 ? -2 + i * 3.2 : 3.93;
      k.deco(right - left, 0.15, 0.69, SNOW, (left + right) / 2, y - 0.04, side * z);
      if (i < 2) k.deco(5 - i, 0.12, 0.68, SNOW2, 5 + 0.45 * i, y - 0.03, side * z);
    }
    k.deco(16.86, 0.17, 0.22, LARCH2, 0, 5.88, side * 3.02);
    k.deco(16.93, 0.09, 0.2, trim, 0, 6.05, side * 3.06);
    for (const x of [-7.6, -5.2, -2.6, 0, 2.6, 5.2, 7.6]) k.deco(0.24, 0.26, 0.77, LARCH2, x, 5.7, side * 2.8);
    // Carved eaves above the little window on each gable end.
    for (const j of both) k.deco(0.13, 0.2, 3.69, LARCH2, side * 8.08, 7.26, j * 1.25, { rx: j * 0.8 });
    k.deco(0.12, 2.57, 0.23, LARCH2, side * 8.1, 6, 0);
    k.deco(0.17, 0.21, 4.91, LARCH2, side * 8.08, 5.9, 0);
  }
  k.deco(12.44, 0.19, 0.83, SNOW, -2.27, 9.46, 0);
  k.deco(3.9, 0.1, 0.51, SNOW2, -5.7, 9.64, 0);
}

/** The upper storey, shut: nobody goes up. Some of its windows are lit. */
function upperStorey(k: Kit, { walls, trim }: Paint) {
  k.off(WIDTH, 3, DEPTH, walls, 0, 3, 0);
  k.deco(WIDTH + 0.12, 0.16, DEPTH + 0.12, STONE2, 0, 2.95, 0);
  for (const i of both) {
    for (const j of both) k.deco(0.6, 6, 0.6, STONE2, i * (EAST - 0.25), 0, j * (SOUTH - 0.25));
  }
  for (const x of [-6.45, -3.9, 3.9, 6.45]) {
    const lit = Math.abs(x) < 4;
    k.deco(1.2, 1.5, 0.06, PLASTER, x, 4.15, SOUTH + 0.02);
    k.deco(0.9, 1.2, 0.06, lit ? LIT : GLASS, x, 4.3, SOUTH + 0.05, lit ? glow : {});
    k.deco(0.06, 1.2, 0.07, PLASTER, x, 4.3, SOUTH + 0.05);
    k.deco(1.4, 0.12, 0.2, STONE2, x, 4.1, SOUTH + 0.08);
    for (const e of both) k.deco(0.45, 1.3, 0.1, trim, x + e * 0.85, 4.25, SOUTH + 0.04);
  }
  for (const x of [-5, 0, 5]) {
    k.deco(0.9, 1.2, 0.06, GLASS, x, 4.3, -SOUTH - 0.04);
    k.deco(1.1, 1.4, 0.04, PLASTER, x, 4.2, -SOUTH - 0.02);
  }
  for (const e of both) {
    k.deco(0.06, 1.2, 0.9, GLASS, e * (EAST + 0.04), 4.3, 0);
    k.deco(0.04, 1.4, 1.1, PLASTER, e * (EAST + 0.02), 4.2, 0);
  }
}

/** Pillars to fight round, round-headed bays, and a lean-to roof. */
function arcade(k: Kit, { walls, roof, trim }: Paint) {
  for (const x of PILLARS) {
    k.off(0.6, 2.6, 0.6, walls, x, 0, ARCADE - 0.3);
    k.deco(0.8, 0.3, 0.8, STONE2, x, 0, ARCADE - 0.3);
    k.deco(0.76, 0.16, 0.76, STONE2, x, 2.44, ARCADE - 0.3);
    for (const e of both) {
      if (Math.abs(x + e * 0.5) < EAST) {
        k.deco(0.36, 0.22, 0.6, walls, x + e * 0.48, 2.38, ARCADE - 0.3);
        k.deco(0.22, 0.18, 0.6, walls, x + e * 0.75, 2.42, ARCADE - 0.3);
      }
    }
  }
  k.off(WIDTH, 0.6, 0.6, walls, 0, 2.6, ARCADE - 0.3);
  k.deco(WIDTH + 0.1, 0.12, 0.66, STONE2, 0, 3.1, ARCADE - 0.3);
  k.span(-EAST - 0.2, 3.2, SOUTH, EAST + 0.2, 3.42, ARCADE + 0.35, roof, { off: true });
  k.span(-EAST - 0.2, 3.42, SOUTH, EAST + 0.2, 3.64, ARCADE - 0.5, roof, { off: true });
  k.span(-EAST - 0.2, 3.64, SOUTH, EAST + 0.2, 3.86, SOUTH + 0.8, roof, { off: true });
  k.deco(WIDTH - 0.2, 0.04, 1.6, STONE2, 0, 0.01, SOUTH + 0.95);
  k.deco(WIDTH - 0.4, 0.04, 2.2, PLASTER, 0, 3.16, SOUTH + 1.1);
  for (const e of both) k.hang(e * 6.45, 3.2, SOUTH + 1.2, 0.55);
  k.deco(WIDTH + 0.52, 0.14, 0.13, LARCH2, 0, 3.13, ARCADE + 0.35);
  for (const x of PILLARS) {
    k.deco(0.69, 0.2, 0.69, trim, x, 2.24, ARCADE - 0.3);
    k.deco(0.71, 0.073, 0.71, GILT, x, 2.17, ARCADE - 0.3);
    k.deco(0.68, 0.12, 0.68, LARCH2, x, 0.3, ARCADE - 0.3);
  }
  for (const x of [-6.45, -3.9, -1.3, 1.3, 3.9, 6.45])
    k.deco(0.35, 0.35, 0.1, trim, x, 2.69, ARCADE, { rz: Math.PI / 4 });
}

/** Benches under the arcade and, inside, the long table, the hearth and lamps. */
function refectory(k: Kit) {
  for (const x of [-5.2, 0, 5.2]) {
    k.off(1.6, 0.45, 0.45, LARCH2, x, 0, SOUTH + 0.25);
    k.deco(1.7, 0.07, 0.5, LARCH, x, 0.42, SOUTH + 0.25);
  }
  // The table's bench on the north meets the wall, leaving no slot to be stuck in.
  const table = -SOUTH + 0.4 + 1.15;
  k.off(8, 0.8, 1.1, LARCH2, -0.5, 0, table);
  k.deco(8.1, 0.08, 1.2, LARCH, -0.5, 0.78, table);
  for (const e of both) k.off(7.6, 0.45, 0.4, LARCH, -0.5, 0, table + e * 0.95);
  for (const x of [-3.5, -0.5, 2.5]) {
    k.deco(0.3, 0.16, 0.3, '#ece4d0', x, 0.86, table);
    k.deco(0.12, 0.2, 0.12, '#b8433a', x + 0.4, 0.86, table + 0.1);
  }
  k.off(1.8, 1.4, 0.6, STONE2, -EAST + 1.6, 0, -SOUTH + 0.7);
  k.deco(1, 0.6, 0.08, INK, -EAST + 1.6, 0.1, -SOUTH + 1.01);
  k.deco(0.7, 0.3, 0.06, EMBER, -EAST + 1.6, 0.12, -SOUTH + 1.03, { glow: true, emit: 'embers' });
  k.lamp(-3.5, 2.75, 0, 6);
  k.lamp(3.5, 2.75, 0, 6);
}

/** A St Bernard asleep in the arcade, its keg on its collar. */
function sleepingDog(k: Kit) {
  const x = -2.9;
  const z = SOUTH + 1.15;
  k.deco(0.95, 0.42, 0.5, COAT, x, 0, z);
  k.deco(0.5, 0.44, 0.52, EDELWEISS, x + 0.32, 0, z + 0.01);
  k.deco(0.36, 0.34, 0.36, COAT, x + 0.7, 0.08, z + 0.04);
  k.deco(0.22, 0.18, 0.2, EDELWEISS, x + 0.92, 0.08, z + 0.06);
  k.deco(0.06, 0.06, 0.06, INK, x + 1.03, 0.2, z + 0.06);
  for (const e of both) k.deco(0.12, 0.24, 0.06, BROWN, x + 0.66, 0.18, z + 0.04 + e * 0.2);
  k.deco(0.42, 0.14, 0.14, COAT, x - 0.6, 0.05, z + 0.2, { ry: 0.4 });
  k.deco(0.2, 0.18, 0.18, LARCH, x + 0.6, 0.0, z + 0.3);
  k.deco(0.22, 0.04, 0.2, BRASS, x + 0.6, 0.08, z + 0.3);
}

/** The tower over the east end: solid to its loft, then open on all four sides under a stepped cap. */
function tower(k: Kit, { walls, roof, trim }: Paint) {
  k.off(3.4, LOFT - 6, 3.4, walls, TOWER, 6, 0);
  for (const y of [9.5, LOFT - 0.3]) k.deco(3.6, 0.2, 3.6, STONE2, TOWER, y, 0);
  for (const i of both) {
    for (const j of both) k.deco(0.5, LOFT - 6, 0.5, STONE2, TOWER + i * 1.5, 6, j * 1.5);
  }
  k.off(3.8, 0.3, 3.8, STONE2, TOWER, LOFT - 0.3, 0);
  for (const i of both) {
    for (const j of both) k.off(0.5, TOWER_TOP - LOFT, 0.5, walls, TOWER + i * 1.45, LOFT, j * 1.45);
  }
  k.off(4.2, 0.3, 4.2, roof, TOWER, TOWER_TOP, 0);
  for (let i = 0; i < 6; i++) k.off(3.6 - i * 0.6, 0.6, 3.6 - i * 0.6, roof, TOWER, TOWER_TOP + 0.3 + i * 0.6, 0);
  // Exposed timbers, painted rails and a few inches of snow on the cap.
  for (const [y, h, c] of [
    [9.5, 0.18, LARCH2],
    [13.39, 0.35, trim],
    [13.74, 0.14, GILT],
    [13.88, 0.17, LARCH2],
    [17.14, 0.21, GILT],
  ] as const) {
    k.deco(3.92, h, 3.92, c, TOWER, y, 0);
  }
  for (const i of both) {
    for (const j of both) {
      k.deco(0.29, 3.72, 0.29, LARCH2, TOWER + i * 1.65, 9.68, j * 1.65);
      k.deco(0.57, 0.28, 0.57, trim, TOWER + i * 1.45, 16.79, j * 1.45);
    }
  }
  for (const s of both) {
    k.deco(0.11, 2.59, 1.63, trim, TOWER + 1.77 * s, 10.41, 0);
    for (const y of [10.59, 12.67]) k.deco(0.13, 0.11, 1.65, GILT, TOWER + s * 1.78, y, 0);
    for (let j = 0; j < 4; j++)
      k.deco(0.09 + j * 0.006, 1.18, 0.23, SNOW, TOWER + s * 1.84, 11.05, 0, { rx: (j * Math.PI) / 4 });
    k.deco(0.12, 0.4, 0.4, GILT, TOWER + s * 1.89, 11.44, 0);
  }
  for (let i = 2; i <= 5; i++) k.deco(3.79 - i * 0.6, 0.17, 3.79 - i * 0.6, SNOW, TOWER, TOWER_TOP + 0.76 + i * 0.6, 0);
  // A timber across each pair of piers bears the crossbeam and its iron hanger.
  for (const e of both) k.deco(0.24, 0.2, 2.9, LARCH2, TOWER + e * 1.45, BELL + 0.72, 0);
  k.deco(3.2, 0.2, 0.24, LARCH2, TOWER, BELL + 0.92, 0);
  k.deco(0.12, 0.42, 0.12, INK, TOWER, BELL + 0.5, 0);
  k.hang(TOWER + 1, TOWER_TOP, 1, 0.45);
}

/** The rest of the bell, a clock on the south face, and a cross on top. */
function belfry(k: Kit) {
  k.deco(1.06, 0.14, 1.06, '#a8842a', TOWER, BELL - 0.58, 0);
  k.deco(0.5, 0.18, 0.5, BRONZE, TOWER, BELL + 0.5, 0);
  k.deco(0.14, 0.24, 0.14, INK, TOWER, BELL - 0.8, 0);
  mountainClock(k, TOWER);
  k.deco(0.14, 1.3, 0.14, BRONZE, TOWER, PEAK, 0);
  k.deco(0.7, 0.14, 0.14, BRONZE, TOWER, PEAK + 0.8, 0);
  for (const e of both) {
    k.deco(0.18, 0.6, 0.05, INK, TOWER + e * 0.6, 10.8, 1.72);
    k.deco(0.05, 0.6, 0.18, INK, TOWER + 1.72, 10.8, e * 0.6);
  }
}

/** Hay and washing hung up to dry, and a tall chimney out of the top. */
function dryingLoft(k: Kit) {
  k.deco(1.1, 0.2, 1.1, HAY2, TOWER, BELL - 0.6, 0);
  for (const e of both) {
    k.deco(3, 0.04, 0.04, INK, TOWER, BELL + 0.6, e * 1.35);
    for (let i = 0; i < 4; i++)
      k.deco(
        0.4,
        0.5 + (i % 2) * 0.2,
        0.04,
        [EDELWEISS, GERANIUM, '#3f63d8', EDELWEISS][i],
        TOWER - 1.05 + i * 0.7,
        BELL + 0.1 - (i % 2) * 0.2,
        e * 1.35,
        { breeze: 0.5 },
      );
  }
  k.deco(0.7, 2.4, 0.7, STONE, TOWER, PEAK - 1, 0);
  k.deco(0.9, 0.2, 0.9, STONE2, TOWER, PEAK + 1.4, 0);
  k.deco(0.5, 0.04, 0.5, INK, TOWER, PEAK + 1.6, 0, { emit: 'smoke' });
  disc(k, TOWER, 11.6, 1.76, 1.25, 0.15, LARCH2);
  disc(k, TOWER, 11.6, 1.86, 1.13, 0.09, GILT);
  disc(k, TOWER, 11.6, 1.94, 1.01, 0.09, FIR);
  edelweiss(k, TOWER, 11.6, 2.02, 1.64);
}

/**
 * The old fort's hospice: two storeys of stone with a steep slate roof, its back to the fort wall on the north and an
 * arcade of pillars along its front.
 * The ground floor is a refectory with two doors under the arcade and one at the west end. Over the east end rises a
 * tower whose open top is 14 m up:
 * a belfry whose bell rings when paint hits it, high enough to be hit from the yard or from outside the wall; or, for
 * the `refuge`, a drying loft under a chimney.
 */
piece(
  'Buildings',
  'ground',
  'Hospice',
  { look: choice('chapel', 'chapel', 'refuge'), walls: colour(STONE), roof: colour(SLATE), trim: colour(SHUTTER) },
  (k, v) => {
    const chapel = v.look === 'chapel';
    const s = [win(-6.45, 1.1), door(-3.9, 1.5), win(-1.3, 1.1), win(1.3, 1.1), door(3.9, 1.5), win(6.45, 1.1)];
    k.house(0, 0, WIDTH, DEPTH, { r: 'none', c: v.walls, s, n: [], e: [win(0, 1)], w: [door(0, 1.4)], inner: false });
    upperStorey(k, v);
    gable(k, {
      ax: 'x',
      across: DEPTH + 1.2,
      y: 6,
      n: 6,
      rise: 0.56,
      top: 0.6,
      ends: [-EAST - 0.4, EAST + 0.4],
      walls: [-EAST, EAST],
      c: v.roof,
      face: v.walls,
    });
    cornice(k, v.trim);
    for (const x of [-6.45, -3.9, 3.9, 6.45]) geraniums(k, x, 3.93, SOUTH + 0.2, 1.54);
    for (const x of [-7.59, -2.37, 2.37, 7.59]) k.deco(0.17, 2.1, 0.17, LARCH2, x, 3.83, SOUTH + 0.05);
    arcade(k, v);
    refectory(k);
    sleepingDog(k);
    // The name over the arcade.
    k.deco(3.6, 1.1, 0.08, PLASTER, 0, 4.25, SOUTH + 0.03);
    k.deco(3.8, 0.1, 0.1, STONE2, 0, 4.2, SOUTH + 0.06);
    word(k, 'HOSPIZ', 0, 4.8, SOUTH + 0.1, 0.13, BROWN);
    tower(k, v);
    // What hangs in it is solid either way, so the two looks stop paint alike.
    k.off(0.9, 1, 0.9, chapel ? BRONZE : HAY, TOWER, BELL - 0.5, 0, chapel ? { voice: 'bell' } : {});
    if (chapel) belfry(k);
    else dryingLoft(k);
  },
);
