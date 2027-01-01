// A submarine on the bed off the island, to swim into and find dry in part. It stands at 0 on level sand.
import { cut, hash, type Kit, type Rect } from '../../../../engine/kit.ts';
import { barrel, both, chestAt, word } from '../../../../engine/pieces/parts.ts';
import {
  type At,
  barnacles,
  beam,
  cleared,
  CORAL,
  coral,
  crystals,
  drift,
  drum,
  hanging,
  jar,
  log,
  PATINA,
  pool,
  RUST,
  TAU,
  WEED,
  weed,
} from '../growth.ts';
import { piece } from '../piece.ts';
import { GILT, INK, IRON, LAMP } from './materials.ts';

const HULL_MIDDLE = 2.75;
const HULL_RADIUS = 3.3;
const LEAN = 0.12;
const HOLD_DECK = 0.5;
const MAIN_FLOOR = 2.9;
const GREY = '#9db0ba';
const GREY_DARK = '#8b9fab';
const KEEL_RED = '#b4553d';
const KEEL_RED_DARK = '#9c4733';
const PALE = '#c4d0c0';
const PALE_DARK = '#aebdad';
const STEEL = '#76838f';
const BRASSY = '#d9a441';
const RED = '#e5483a';
const SOUTH_GASH = [-7.7, -5.2] as const;
const NORTH_TEAR = [7.9, 10.5] as const;
const LINING: [y0: number, y1: number, a: number, b: number][] = [
  [HOLD_DECK, 1.1, 2.15, 2.4],
  [1.1, 1.3, 2.15, 2.85],
  [1.3, 2, 2.6, 2.85],
  [2, 2.6, 2.6, 3.15],
  [2.6, 2.9, 2.6, 3.15],
  [2.9, 3.6, 2.6, 3.15],
  [3.6, 4.2, 2.6, 2.85],
  [4.2, 4.4, 2.15, 2.85],
  [4.4, 5, 2.15, 2.4],
];
const BUNK_HATCH: Rect = [-4.2, -0.1, -1.5, 2.1];
const HOLD_HATCH: Rect = [-0.1, 0, 2, 2.1];
const TOWER_SHAFT: Rect = [3.1, -1.35, 5.1, 0.75];
const TOWER = '#a9bbc4';
const TOWER_TRIM = '#8398a4';
const isKeel = (i: number) => i > 3 && i < 12;
const cleanColour = (i: number, n: number) =>
  isKeel(i) ? (n % 2 ? KEEL_RED : KEEL_RED_DARK) : n % 2 ? GREY : GREY_DARK;

/** Here and there one has rusted, or gone pale. */
function plateColour(i: number, n: number) {
  if (hash(i, n, 291) < 0.12) return isKeel(i) ? RUST[0] : '#b39a86';
  return cleanColour(i, n);
}

const leaning = (y: number) => -(y - HULL_MIDDLE) * Math.tan(LEAN);
/** Drawn leaning as the boat does: y and z from the middle of its hull, up being its own. */
const tilted = (
  k: Kit,
  w: number,
  h: number,
  d: number,
  c: string,
  x: number,
  y: number,
  z: number,
  f: NonNullable<Parameters<Kit['deco']>[7]> = {},
) =>
  k.deco(
    w,
    h,
    d,
    c,
    x,
    HULL_MIDDLE + (y + h / 2) * Math.cos(LEAN) + z * Math.sin(LEAN) - h / 2,
    z * Math.cos(LEAN) - (y + h / 2) * Math.sin(LEAN),
    { ...f, rx: (f.rx ?? 0) - LEAN },
  );

/** One of the sixteen plates round the hull, from one radius to another. The first is the one north of the top. */
function plate(k: Kit, i: number, x0: number, r0: number, x1: number, r1: number, c: string) {
  const angle = ((i + 0.5) * TAU) / 16 - LEAN;
  const radius = (r0 + r1) / 2 + 0.07;
  const length = Math.hypot(x1 - x0, r1 - r0);
  k.deco(
    length,
    0.14,
    0.415 * Math.max(r0, r1),
    c,
    (x0 + x1) / 2,
    HULL_MIDDLE + radius * Math.cos(angle) - 0.07,
    radius * Math.sin(angle),
    {
      rx: angle,
      rz: Math.atan2(r1 - r0, x1 - x0),
    },
  );
}

/** A wall across the boat, over one deck or the other, with a way through it or none. */
function bulkhead(k: Kit, x: number, deck: number, open: boolean, c = PALE) {
  for (const [y0, y1, width] of deck
    ? [
        [MAIN_FLOOR, 4.2, 5.2],
        [4.2, 5, 4.3],
      ]
    : [
        [HOLD_DECK, 1.3, 4.3],
        [1.3, 2.6, 5.2],
      ])
    k.wall(
      'z',
      x,
      0,
      width,
      y1 - y0,
      open ? [[0, 1.9, 0, Math.min(y1, (deck ? MAIN_FLOOR : HOLD_DECK) + 2.06) - y0]] : [],
      c,
      y0,
      0.24,
      BRASSY,
    );
}

/** A watertight door, `z` its middle, that faces `s`: a wheel, and clips round it. */
function watertightDoor(k: Kit, x: number, y: number, z: number, facing: number, c = STEEL) {
  k.deco(0.14, 1.7, 1.24, c, x, y, z);
  k.deco(0.16, 1.3, 1.5, c, x, y + 0.2, z);
  k.deco(0.2, 1.3, 0.9, PALE_DARK, x, y + 0.2, z);
  const wheel = x + facing * 0.15;
  drum(k, [wheel - 0.04, y + 0.95, z], [wheel + 0.04, y + 0.95, z], 0.6, RED);
  drum(k, [wheel - 0.06, y + 0.95, z], [wheel + 0.06, y + 0.95, z], 0.36, c);
  for (const q of [0, 1.047, 2.094]) k.deco(0.1, 0.54, 0.07, RED, wheel, y + 0.68, z, { rx: q });
  for (const e of both) {
    for (const h of [0.3, 1.25]) k.deco(0.26, 0.12, 0.26, BRASSY, x, y + h, z + e * 0.72);
  }
}

/** A torpedo lying from its tail at `a` to its nose at `b`. */
function torpedo(k: Kit, a: At, b: At, c: string) {
  log(k, a, b, 0.66, c, true);
  const along = (t: number): At => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  log(k, along(0.98), along(1.07), 0.5, '#f0503c', false);
  log(k, along(0.8), along(0.83), 0.7, '#ffcf3f', false);
  log(k, along(-0.05), along(0.02), 0.44, IRON, false);
  for (const q of [0.785, 2.356])
    k.deco(0.3, 0.8, 0.07, IRON, along(-0.03)[0], along(-0.03)[1] - 0.4, along(-0.03)[2], { rx: q });
}

/** Where that row of plates is open: at the two tears, and at the top for the tower. */
function holesIn(row: number): (readonly [from: number, to: number])[] {
  if (row === 4 || row === 5) return [SOUTH_GASH];
  if (row > 9 && row < 13) return [NORTH_TEAR];
  if (row === 0 || row === 15) return [[2.9, 5.3]];
  return [];
}

/** The hull: sixteen rows of plates, open where it is torn, and drawn in to its bow and stern. */
function hullPlates(k: Kit) {
  for (let i = 0; i < 16; i++) {
    const gaps = holesIn(i);
    const runs: [number, number][] = [];
    let from = -12.4;
    for (const [a, b] of gaps) {
      runs.push([from, a]);
      from = b;
    }
    runs.push([from, 12.4]);
    for (const [a, b] of runs) {
      const plates = Math.max(1, Math.round((b - a) / 3.7));
      for (let j = 0, u = a; j < plates; j++) {
        const v = j === plates - 1 ? b : u + ((b - a) / plates) * (0.8 + 0.4 * hash(i, j, 292));
        plate(k, i, u, HULL_RADIUS, v, HULL_RADIUS, plateColour(i, j + i));
        u = v;
      }
    }
    // In to the bow, and to the stern.
    for (const [a, r, b, q] of [
      [12.4, HULL_RADIUS, 14.3, 2.75],
      [14.3, 2.75, 15.6, 1.6],
      [-13.5, 2.85, -12.4, HULL_RADIUS],
      [-14.5, 2.1, -13.5, 2.85],
      [-15.4, 1.1, -14.5, 2.1],
    ])
      plate(k, i, a, r, b, q, cleanColour(i, i));
  }
  drum(k, [15.4, HULL_MIDDLE, 0], [15.85, HULL_MIDDLE, 0], 3.42, GREY_DARK);
  drum(k, [-15.7, HULL_MIDDLE, 0], [-15.3, HULL_MIDDLE, 0], 2.4, KEEL_RED_DARK);
  for (const [x0, x1, h] of [
    [12.5, 13.4, 2],
    [13.4, 14.3, 1.85],
    [14.3, 15.5, 1.1],
    [-13.5, -12.5, 1.95],
    [-14.4, -13.5, 1.6],
  ])
    k.span(x0, HULL_MIDDLE - h, -h, x1, HULL_MIDDLE + h, h, STEEL, { off: true, hide: true });
}

/** Within: a wall each side in layers that keep to the round of the hull, a floor, a deck and a roof. */
function hullLining(k: Kit) {
  for (const side of both) {
    for (const [y0, y1, a, b] of LINING) {
      const [h0, h1] = side > 0 ? SOUTH_GASH : NORTH_TEAR;
      const open = y1 <= (side > 0 ? 2.61 : 3.61);
      for (const [x0, x1] of open
        ? [
            [-12.5, h0],
            [h1, 12.5],
          ]
        : [[-12.5, 12.5]])
        k.span(x0, y0, side > 0 ? a : -b, x1, y1, side > 0 ? b : -a, y0 < 1.3 || y0 === 4.2 ? PALE_DARK : PALE, {
          off: true,
        });
    }
  }
  k.span(-12.5, 0.1, -2.2, 12.5, HOLD_DECK, 2.2, STEEL);
  k.slab([-12.5, -2.6, 6.4, 2.6], MAIN_FLOOR, '#8d9a94', [BUNK_HATCH, HOLD_HATCH], 0.3);
  for (const [a, b, c, d] of cut([-12.5, -2.3, 12.5, 2.3], [TOWER_SHAFT]))
    k.span(a, 5, b, c, 5.2, d, PALE_DARK, { off: true });
  for (const [a, b, c, d] of cut([-12.4, -1.75, 12.4, 1], [TOWER_SHAFT]))
    k.span(a, 5.2, b, c, 5.75, d, PALE_DARK, { off: true });
}

/** The walls across it with their doors, and its ribs. */
function bulkheads(k: Kit) {
  bulkhead(k, -12.38, 1, false);
  bulkhead(k, -7, 1, true);
  bulkhead(k, -0.6, 1, false);
  bulkhead(k, 6.3, 1, true);
  bulkhead(k, 6.3, 0, true);
  bulkhead(k, -8.1, 0, false);
  bulkhead(k, 12.38, 0, false);
  bulkhead(k, 12.38, 1, false);
  k.span(12.26, 2.6, -2.6, 12.5, 2.9, 2.6, PALE, { off: true });
  watertightDoor(k, -0.44, MAIN_FLOOR + 0.14, 0, 1);
  watertightDoor(k, -0.76, MAIN_FLOOR + 0.14, 0, -1);
  watertightDoor(k, -7.24, MAIN_FLOOR + 0.14, -1.72, -1);
  watertightDoor(k, 6.56, MAIN_FLOOR + 0.14, -1.74, 1);
  for (const x of [-11, -9.4, -7.9, -5.6, -4.3, -1.4, 0.7, 2.6, 5.6, 7.6, 10.8]) {
    for (const side of both) {
      if (!(side < 0 && x > NORTH_TEAR[0] && x < NORTH_TEAR[1]))
        k.deco(0.16, 1.3, 0.1, PALE_DARK, x, MAIN_FLOOR, side * 2.57);
      k.deco(0.16, 0.6, 0.1, PALE_DARK, x, 4.4, side * 2.12);
    }
    if (x < 2.7 || x > 5.4) k.deco(0.16, 0.12, 4.3, PALE_DARK, x, 4.9, 0);
  }
}

/** Dry: a row of bunks, a table, and the hatch in the floor they are reached by. */
function bunkRoom(k: Kit) {
  k.air(-12.38, 2.65, -2.72, -0.6, 4.3, 2.72);
  k.air(-12.38, 4.25, -2.28, -0.6, 5.1, 2.28);
  k.off(0.6, 0.26, 2.2, PALE_DARK, -3.9, 2.44, 1);
  pool(k, -3.6, -0.1, -1.5, 2.1, 2.65, 7);
  for (const side of both) {
    k.deco(2.9, 0.05, 0.12, '#ffcf3f', -2.85, MAIN_FLOOR, 1 + side * 1.16);
    k.deco(0.12, 0.05, 2.4, '#ffcf3f', -2.85 + side * 1.41, MAIN_FLOOR, 1);
  }
  for (const x of [-5.7, -2.2]) {
    for (const y of [MAIN_FLOOR + 0.35, MAIN_FLOOR + 1.25]) {
      if (y < 4) k.off(2, 0.22, 0.85, STEEL, x, y, -2.16);
      else k.deco(2, 0.14, 0.72, STEEL, x, y, -1.86);
      const inset = y < 4 ? 0 : 0.26;
      k.deco(1.9, 0.16, 0.76 - inset * 0.4, y < 4 ? '#3f6fb0' : '#c2523f', x, y + (y < 4 ? 0.2 : 0.12), -2.14 + inset);
      k.deco(0.44, 0.16, 0.6 - inset * 0.4, '#f3ecd8', x - 0.7, y + (y < 4 ? 0.32 : 0.24), -2.14 + inset);
    }
    for (const e of both) k.deco(0.08, 1.9, 0.08, BRASSY, x + e * 1.02, MAIN_FLOOR, -1.72);
  }
  k.off(1.1, 0.7, 0.7, '#a06a44', -5.7, MAIN_FLOOR, 2.2);
  k.deco(1.2, 0.08, 0.8, '#b07a50', -5.7, MAIN_FLOOR + 0.7, 2.16);
  k.deco(0.22, 0.24, 0.22, '#f7f1e3', -5.9, MAIN_FLOOR + 0.78, 2.1);
  k.deco(0.5, 0.03, 0.36, '#f3ecd8', -5.4, MAIN_FLOOR + 0.78, 2.1, { ry: 0.3 });
  k.deco(0.6, 0.5, 0.05, '#f3ecd8', -5.6, MAIN_FLOOR + 1.15, 2.57);
  k.deco(0.3, 0.3, 0.07, CORAL[1], -5.6, MAIN_FLOOR + 1.25, 2.56);
  k.deco(0.4, 0.3, 0.4, '#5fa07a', -4.72, MAIN_FLOOR, 2.2, { ry: 0.3 });
  for (const [x, c] of [
    [-1.05, '#ffcf3f'],
    [-0.95, '#ffb02e'],
  ] as const)
    k.deco(0.12, 1.1, 0.5, c, x, MAIN_FLOOR + 0.7, -1.25 + (x + 1) * 3);
  k.deco(0.34, 0.16, 0.34, LAMP, -4.7, 4.84, 0, { glow: true });
  k.lamps.push({ x: -4.4, y: 4.6, z: 0, i: 5 });
}

/** The engines, one each side, and behind them somebody's chest. */
function engineRoom(k: Kit) {
  for (const side of both) {
    const z = side * 2.06;
    k.off(3.4, 1, 1.06, '#5f8f7c', -9.5, MAIN_FLOOR, z);
    k.deco(3.5, 0.14, 1.1, BRASSY, -9.5, MAIN_FLOOR + 0.12, z - side * 0.03);
    for (let i = 0; i < 5; i++) {
      const x = -10.8 + i * 0.65;
      k.deco(0.46, 0.4, 0.62, '#79a895', x, MAIN_FLOOR + 1, z - side * 0.12);
      k.deco(0.2, 0.16, 0.2, RED, x, MAIN_FLOOR + 1.4, z - side * 0.12);
      k.deco(0.3, 0.3, 0.08, STEEL, x, MAIN_FLOOR + 0.45, z - side * 0.55);
    }
    log(k, [-11.2, MAIN_FLOOR + 1.6, side * 1.96], [-7.6, MAIN_FLOOR + 1.6, side * 1.96], 0.2, BRASSY, false);
    k.deco(0.1, 0.44, 0.44, '#f7f1e3', -7.77, MAIN_FLOOR + 0.5, z - side * 0.2);
    k.deco(0.12, 0.2, 0.05, RED, -7.75, MAIN_FLOOR + 0.7, z - side * 0.2, { rx: 0.6 });
  }
  for (let i = 0; i < 10; i++)
    k.deco(
      0.26,
      0.08 + 0.14 * hash(i, 1, 293),
      0.26,
      i % 3 ? GILT : '#ffe08a',
      -10.85 + 0.5 * hash(i, 2, 293),
      MAIN_FLOOR,
      2.4 * (hash(i, 3, 293) - 0.5),
      { ry: i },
    );
  k.deco(0.12, 0.4, 0.4, LAMP, -12.2, 4.3, 0, { glow: true });
  k.deco(0.1, 0.6, 0.6, BRASSY, -12.24, 4.2, 0);
  k.lamps.push({ x: -10.6, y: 4.5, z: 0, i: 5 });
}

/** Down under that deck: batteries along one side, pipes along the other. */
function batteryHold(k: Kit) {
  for (let i = 0; i < 6; i++) {
    const x = -7.3 + i * 1.12;
    k.off(0.98, 0.86, 0.8, i % 2 ? '#e0b13a' : '#c79a2f', x, HOLD_DECK, -1.75);
    k.deco(0.2, 0.12, 0.2, RED, x - 0.24, HOLD_DECK + 0.86, -1.6);
    k.deco(0.2, 0.12, 0.2, INK, x + 0.24, HOLD_DECK + 0.86, -1.6);
  }
  for (const [y, c] of [
    [2.3, BRASSY],
    [2.02, PATINA[1]],
  ] as const) {
    log(k, [-7.9, y, -2.44], [6.2, y, -2.44], 0.2, c, false);
  }
  k.crate(4.9, 1.6, 0.9, HOLD_DECK);
  barrel(k, 3.6, 1.7, HOLD_DECK);
  jar(k, 3.4, HOLD_DECK, -1.7, 3, true);
  k.deco(0.3, 0.16, 0.3, LAMP, -4.4, 2.46, -1.2, { glow: true });
  k.lamps.push({ x: -4.4, y: 2.2, z: -0.8, i: 3 });
  crystals(k, 5.6, HOLD_DECK, -1.6, 0.8, 4);
}

/**
 * The control room: dials and valves to the north, the green eye of the sonar, the wheel, the periscope, and the red
 * lamp still burning.
 */
function controlRoom(k: Kit) {
  k.off(2.9, 0.9, 0.6, STEEL, 1.5, MAIN_FLOOR, -2.3);
  k.deco(3, 0.08, 0.7, BRASSY, 1.5, MAIN_FLOOR + 0.9, -2.26);
  k.deco(3, 0.95, 0.12, '#4a5a66', 1.5, MAIN_FLOOR + 1.1, -2.52, { rx: -0.1 });
  for (let i = 0; i < 10; i++) {
    const x = 0.3 + 0.6 * (i % 5);
    const y = MAIN_FLOOR + 1.18 + 0.42 * Math.floor(i / 5);
    k.deco(0.36, 0.36, 0.06, BRASSY, x, y, -2.45);
    k.deco(0.26, 0.26, 0.09, i % 3 ? '#f3f6e4' : '#7ff5a0', x, y + 0.05, -2.45, { glow: true });
    k.deco(0.04, 0.16, 0.12, INK, x, y + 0.12, -2.45, { rz: i });
  }
  for (let i = 0; i < 6; i++)
    k.deco(0.1, 0.24, 0.1, i % 2 ? RED : BRASSY, 0.4 + i * 0.44, MAIN_FLOOR + 0.94, -2.1, { rx: 0.4 });
  k.off(0.9, 1, 0.6, STEEL, 5.5, MAIN_FLOOR, -2.28);
  k.deco(0.8, 0.8, 0.14, '#143a2c', 5.5, MAIN_FLOOR + 0.98, -2.1, { rx: -0.3 });
  drum(k, [5.5, MAIN_FLOOR + 1.38, -2.12], [5.5, MAIN_FLOOR + 1.42, -2], 0.62, '#2fd47e');
  k.deco(0.04, 0.3, 0.06, '#d8ffe6', 5.56, MAIN_FLOOR + 1.38, -1.97, { rz: -0.6, glow: true });
  k.deco(0.09, 0.09, 0.06, '#d8ffe6', 5.36, MAIN_FLOOR + 1.5, -1.98, { glow: true });
  for (let i = 0; i < 4; i++) {
    const x = 2.7 + i * 0.86;
    const y = MAIN_FLOOR + 0.7 + 0.5 * (i % 2);
    log(k, [x, MAIN_FLOOR, 2.46], [x, 4.2, 2.46], 0.16, PATINA[i % 3], false);
    drum(k, [x, y, 2.18], [x, y, 2.26], 0.56, i % 2 ? BRASSY : RED);
    drum(k, [x, y, 2.16], [x, y, 2.44], 0.34, PALE);
    for (const q of [0, 1.571]) k.deco(0.08, 0.5, 0.09, i % 2 ? BRASSY : RED, x, y - 0.25, 2.22, { rz: q });
  }
  log(k, [2.2, 4.44, 1.98], [6.2, 4.44, 1.98], 0.18, BRASSY, false);
  k.off(0.34, 2.1, 0.34, BRASSY, 2.55, MAIN_FLOOR, -1.5);
  k.deco(0.5, 0.5, 0.5, INK, 2.55, MAIN_FLOOR + 1.1, -1.5);
  for (const side of both) k.deco(0.1, 0.1, 0.5, INK, 2.55, MAIN_FLOOR + 1.2, -1.5 + side * 0.4);
  k.deco(0.5, 0.22, 0.44, RED, 0.9, 4.72, -0.6, { glow: true });
  k.deco(0.6, 0.08, 0.54, INK, 0.9, 4.92, -0.6);
  k.lamps.push({ x: 0.9, y: 4.5, z: -0.6, i: 5, halo: '#ff5a48' });
  for (const side of both) {
    k.deco(2.3, 0.05, 0.12, '#ffcf3f', 0.95, MAIN_FLOOR, 1.05 + side * 1.11);
    k.deco(0.12, 0.05, 2.3, '#ffcf3f', 0.95 + side * 1.11, MAIN_FLOOR, 1.05);
  }
}

/** The torpedo room, as high as the boat: four tubes, and torpedoes on their racks. */
function torpedoRoom(k: Kit) {
  torpedo(k, [7, 2.02, 2.1], [11.3, 2.02, 2.1], '#7fa08c');
  torpedo(k, [7.2, 3.02, 2.1], [11.5, 3.02, 2.1], '#8fb09c');
  for (const x of [7.7, 10.7]) {
    k.deco(0.2, 3.1, 0.14, STEEL, x, 0.5, 1.72);
    for (const y of [1.56, 2.56]) k.deco(0.24, 0.14, 0.9, BRASSY, x, y, 2.1);
  }
  torpedo(k, [10.9, 0.62, -3.9], [14, 0.24, -5], '#7fa08c');
  for (const side of both) {
    for (const y of [1.7, 3.6]) {
      drum(k, [12.1, y, side * 1.05], [12.3, y, side * 1.05], 1.24, BRASSY);
      if (side < 0 && y > 3) {
        drum(k, [12.06, y, -1.05], [12.2, y, -1.05], 0.96, INK);
      } else {
        drum(k, [12, y, side * 1.05], [12.2, y, side * 1.05], 0.98, STEEL);
        for (const q of [0.4, 1.97]) k.deco(0.08, 0.7, 0.1, RED, 11.96, y - 0.35, side * 1.05, { rx: q });
      }
      drum(k, [15.65, y * 0.7 + 0.8, side * 0.95], [15.91, y * 0.7 + 0.8, side * 0.95], 0.8, INK);
    }
  }
  for (const x of [7.25, 11.9]) k.deco(0.28, 0.22, 0.26, STEEL, x, 4.82, 0);
  beam(k, [7, 4.75, 0], [12.4, 4.75, 0], 0.16, 0.2, BRASSY);
  for (let i = 0; i < 5; i++) k.deco(0.12, 0.2, 0.06, IRON, 11.2, 4.5 - i * 0.2, 0, { ry: (i % 2) * 1.571 });
  k.deco(0.36, 0.16, 0.36, LAMP, 11.1, 4.84, -0.9, { glow: true });
  k.lamps.push({ x: 10.6, y: 4.2, z: -0.6, i: 4.5 });
}

/** Its edges where it is torn, curled outwards. */
function tornEdges(k: Kit) {
  for (const [s, [a, b], top] of [
    [1, SOUTH_GASH, 2.7],
    [-1, NORTH_TEAR, 3.7],
  ] as const) {
    for (let i = 0; i < 6; i++) {
      for (const e of both) {
        const y = 0.5 + (i * (top - 0.4)) / 6;
        const q = 0.5 + 0.7 * hash(i, e + 5, 294);
        k.deco(
          q,
          0.44,
          0.09,
          [KEEL_RED, KEEL_RED_DARK, RUST[2]][i % 3],
          (e < 0 ? a : b) - e * 0.02,
          y,
          s * (3 + 0.1 * (i % 2) - Math.abs(y - 2.4) * 0.16),
          { ry: s * e * 0.9, rz: 0.3 * (hash(i, e, 294) - 0.5) },
        );
      }
    }
    for (let i = 0; i < 5; i++)
      k.deco(
        0.42,
        0.3 + 0.4 * hash(i, s + 3, 295),
        0.09,
        [KEEL_RED, RUST[1], KEEL_RED_DARK][i % 3],
        a + 0.3 + (i * (b - a - 0.4)) / 4,
        top - 0.15,
        s * (HULL_RADIUS - 0.1),
        { rx: s * -0.7 },
      );
  }
}

/** On top: its long deck and the hatches in it. */
function longDeck(k: Kit) {
  for (const [a, b] of [
    [-11.6, 1.4],
    [6.2, 13.4],
  ]) {
    const length = b - a;
    const x = (a + b) / 2;
    tilted(k, length, 0.5, 2.3, STEEL, x, 3.02, 0);
    tilted(k, length + 0.2, 0.1, 2.5, '#5f6d7a', x, 3.5, 0);
    for (let u = a + 0.5; u < b - 0.3; u += 1.1) {
      tilted(k, 0.6, 0.12, 0.08, INK, u, 3.24, 1.15);
      tilted(k, 0.6, 0.12, 0.08, INK, u, 3.24, -1.15);
      if (hash(Math.round(u * 5), 1, 296) < 0.6) tilted(k, 0.9, 0.03, 2.1, '#6d7c89', u, 3.6, 0);
    }
    k.span(a, 5.7, -1.45, b, 6.25, 0.6, STEEL, { off: true, hide: true });
  }
  for (const [x, z] of [
    [-10.6, 0.7],
    [-7.4, -0.7],
  ]) {
    tilted(k, 0.7, 0.05, 0.7, BRASSY, x, 3.6, z);
    tilted(k, 0.5, 0.09, 0.5, STEEL, x, 3.6, z);
  }
}

function deckGun(k: Kit) {
  const x = 8.4;
  const z = leaning(6.3);
  k.off(0.9, 0.7, 0.9, STEEL, x, 6.15, z);
  tilted(k, 1.3, 0.5, 0.7, GREY, x, 4.3, 0);
  log(k, [x + 0.3, 7.15, z - 0.1], [x + 3, 7.7, z - 0.16], 0.26, IRON, false);
  log(k, [x + 2.8, 7.66, z - 0.15], [x + 3.1, 7.73, z - 0.17], 0.36, IRON, false);
  tilted(k, 0.12, 1, 1.5, GREY_DARK, x + 0.5, 3.9, 0);
  k.deco(0.14, 0.14, 1.2, STEEL, x - 0.2, 6.83, z);
  for (const side of both)
    drum(k, [x - 0.2, 6.9, z + side * 0.62 - 0.05], [x - 0.2, 6.9, z + side * 0.62 + 0.05], 0.5, BRASSY);
}

/** The conning tower. It leans, so what can be touched of it goes up in steps inside its sides. */
function tower(k: Kit) {
  for (const side of both) {
    tilted(k, 2.4, 2.75, 0.4, TOWER, 4.1, 3, side * 1.27);
    tilted(k, 0.4, 2.75, 2.9, TOWER, 4.1 + side * 1.22, 3, 0);
  }
  for (let i = 0; i < 3; i++) {
    const y = 5.75 + i * 0.85;
    const z = leaning(y + 0.42);
    for (const side of both) {
      k.off(2.7, 0.86, 0.2, TOWER, 4.1, y, z + side * 1.27, { hide: true });
      k.off(0.2, 0.86, 2.7, TOWER, 4.1 + side * 1.22, y, z, { hide: true });
    }
    k.off(1.9, 0.86 - +(i > 1) * 0.5, 1.6, TOWER, 1.6, y, z, { hide: true });
    k.off(0.9, 0.86, 1.4, TOWER, 6, y, z, { hide: true });
  }
  tilted(k, 1, 2.75, 2.1, TOWER, 5.9, 3, 0);
  tilted(k, 1.3, 2.75, 1.3, TOWER_TRIM, 6.4, 3, 0, { ry: 0 });
  tilted(k, 2.4, 2.1, 2.3, TOWER, 1.6, 3, 0);
  tilted(k, 0.8, 2.1, 1.4, TOWER_TRIM, 0.4, 3, 0);
  for (const side of both) {
    tilted(k, 2.9, 0.16, 0.6, TOWER_TRIM, 4.1, 5.7, side * 1.32);
    tilted(k, 0.6, 0.16, 3.1, TOWER_TRIM, 4.1 + side * 1.28, 5.7, 0);
  }
  tilted(k, 1.2, 0.16, 2.3, TOWER_TRIM, 6, 5.7, 0);
  tilted(k, 3.2, 0.12, 2.6, TOWER_TRIM, 1.4, 5.06, 0);
  for (const x of [0, 1, 2]) {
    for (const side of both) tilted(k, 0.07, 0.9, 0.07, '#f7f1e3', x, 5.1, side * 1.2);
  }
  for (const side of both) {
    for (const y of [5.5, 5.95]) tilted(k, 2.7, 0.07, 0.07, '#f7f1e3', 1.3, y, side * 1.2);
  }
  for (const y of [5.5, 5.95]) tilted(k, 0.07, 0.07, 2.4, '#f7f1e3', -0.05, y, 0);

  const z = leaning(8.2);
  k.off(0.5, 0.6, 0.5, STEEL, 1, 7.9, z);
  for (const side of both) log(k, [1.2, 8.54, z + side * 0.14], [-0.7, 9.1, z + side * 0.14], 0.12, IRON, false);
}

/** Its hatch, thrown back, and the ladder down. */
function towerHatch(k: Kit) {
  const z = leaning(9.4);
  drum(k, [2.66, 9.55, z], [2.86, 9.55, z], 2, STEEL);
  drum(k, [2.8, 9.55, z], [2.92, 9.55, z], 1.5, PALE);
  drum(k, [2.9, 9.55, z], [3, 9.55, z], 0.7, RED);
  drum(k, [2.9, 9.55, z], [3.02, 9.55, z], 0.44, PALE);
  k.off(0.16, 1.7, 1.5, STEEL, 2.76, 8.7, z, { hide: true });

  for (let y = 0.2; y < 3; y += 0.36) tilted(k, 0.07, 0.07, 0.7, BRASSY, 5.02, y + 2.6, 0);
  for (const side of both) tilted(k, 0.07, 3.2, 0.07, BRASSY, 5.06, 2.6, side * 0.36);
}

/** Periscopes, and its number on either side. */
function periscopes(k: Kit) {
  for (const [x, h, c] of [
    [2.2, 1.1, STEEL],
    [5.9, 1.7, STEEL],
  ] as const) {
    // The aft platform sits below the rim of the hatch.
    const base = x < 3 ? 5.1 : 5.6;
    tilted(k, 0.34, h + 5.6 - base, 0.34, c, x, base, 0);
    tilted(k, 0.24, h * 0.5, 0.24, '#8d97a8', x, 5.6 + h, 0);
    tilted(k, 0.5, 0.36, 0.36, c, x + 0.1, 5.5 + h * 1.5, 0);
    tilted(k, 0.06, 0.24, 0.24, '#7ff5e0', x + 0.36, 5.56 + h * 1.5, 0, { glow: true });
  }
  for (const side of both) {
    const before = k.boxes.length;
    word(k, '07', 4.1, 0, 0, 0.26, '#f7f1e3', side, {}, 0.08);
    for (const b of k.boxes.slice(before)) {
      const h = (b.y0 + b.y1) / 2 + 4.4;
      const y = HULL_MIDDLE + h * Math.cos(LEAN) + side * 1.49 * Math.sin(LEAN);
      const z = side * 1.49 * Math.cos(LEAN) - h * Math.sin(LEAN);
      const q = (b.y1 - b.y0) / 2;
      const t = (b.z1 - b.z0) / 2;
      b.y0 = y - q;
      b.y1 = y + q;
      b.z0 = z - t;
      b.z1 = z + t;
      b.rx = -LEAN;
    }
  }
}

/** Wires from the tower to bow and stern, hung with weed. */
function wires(k: Kit) {
  beam(k, [6.6, 8.3, leaning(8.3)], [13.2, 6.4, leaning(6.4)], 0.05, 0.05, IRON);
  beam(k, [0, 8.1, leaning(8.1)], [-11.4, 6.4, leaning(6.4)], 0.05, 0.05, IRON);
  for (let i = 0; i < 4; i++)
    beam(
      k,
      [8 + i * 1.3, 7.88 - i * 0.37, leaning(7.6 - i * 0.37)],
      [8 + i * 1.3, 7.2 - i * 0.37, leaning(7.6 - i * 0.37)],
      0.3,
      0.05,
      WEED[i % 4],
      false,
      { breeze: [0.4, 0] },
    );
}

/** Its planes, rudder and screws. */
function rudderAndScrews(k: Kit) {
  for (const side of both) {
    beam(
      k,
      [12.6, HULL_MIDDLE - 0.1, side * 2.7],
      [12.4, HULL_MIDDLE - 0.1 + (side < 0 ? 0.6 : -0.6), side * 4],
      1.3,
      0.16,
      GREY_DARK,
    );
    beam(k, [-13.6, HULL_MIDDLE, side * 2], [-13.9, HULL_MIDDLE, side * 3.4], 1.2, 0.18, KEEL_RED);
    const z = side * 1.3;
    const y = 1.5;
    log(k, [-15.3, y, z], [-13.4, y, z], 0.26, BRASSY, false);
    drum(k, [-15.7, y, z], [-15.2, y, z], 0.44, BRASSY);
    for (let i = 0; i < 4; i++) {
      const a = (i * TAU) / 4 + 0.4 + side * 0.3;
      k.deco(
        0.1,
        1,
        0.42,
        i === 1 && side > 0 ? RUST[1] : BRASSY,
        -15.45,
        y + 0.55 * Math.cos(a) - 0.5,
        z + 0.55 * Math.sin(a),
        { rx: a, ry: 0 },
      );
    }
  }
  tilted(k, 1.2, 2.6, 0.24, GREY_DARK, -15.2, 0.4, 0);
  tilted(k, 1.1, 1.6, 0.22, KEEL_RED, -15.4, -2.8, 0);
  tilted(k, 0.4, 0.4, 0.4, '#6ff0a0', -14.9, 2.9, 0, { glow: true });
}

/** Sand and growth. */
function submarineGrowth(k: Kit) {
  drift(k, -10.8, 3.8, 5, 2.8, 1, 1);
  drift(k, -4, -4, 9, 2.8, 0.9, 2);
  drift(k, 3, 3.9, 7.4, 2.6, 0.8, 3);
  drift(k, 14, 2.6, 3.4, 3, 1, 4);
  drift(k, -14, -2.8, 3, 3, 0.9, 5);
  for (const [x, z, h] of [
    [-12.6, 3.6, 2.4],
    [-9, 4.1, 1.5],
    [-2.6, 3.9, 1.7],
    [1.8, 4.2, 2.2],
    [7.2, 3.8, 1.5],
    [12.6, 3.3, 2.4],
    [6, -3.9, 1.8],
    [-1, -4.2, 2.2],
    [-8, -4, 2.8],
    [13.4, -3, 1.5],
  ])
    weed(k, x, 0, z, h, Math.round(x * 3 + 90));
  for (const [x, y, z, s] of [
    [-9, 6.2, -0.7, 0.8],
    [-3.4, 6.24, -0.2, 0.9],
    [11.6, 6.2, -0.6, 0.7],
    [0.6, 0, 4, 1],
    [-4.8, 0, 4.3, 0.8],
    [9.6, 0, 4, 0.9],
    [-11, 0, -3.8, 1],
    [3, 0, -4, 0.8],
    [7, 0, -4.3, 0.7],
    [-0.8, 6.24, -0.8, 0.6],
  ])
    coral(k, x, y, z, s, Math.round(x * 5 + z * 3 + 130));
  for (const [s, v, u, y] of [
    ['s', 3.24, -2, 2.2],
    ['s', 3.24, 3.4, 3],
    ['s', 3.1, 10.8, 1.8],
    ['n', 3.24, -5, 2.4],
    ['n', 3.24, 2, 2.8],
    ['s', 3.24, -10, 2.6],
  ] as const)
    barnacles(k, s, v, u, y, 0.8, 9, Math.round(u + 60));
  hanging(k, 's', 0.75, -8, 3, 6.2, 1, 61);
  hanging(k, 's', 0.75, 10.6, 2.6, 6.2, 1.1, 62);
  hanging(k, 'n', 1.6, -4.4, 3.4, 6.2, 1.2, 63);
  hanging(k, 's', 0.45, 1.4, 1.8, 7.9, 1.4, 64);
  hanging(k, 'n', 1.8, 4.2, 1.8, 8.2, 1.2, 65);
}

/**
 * A submarine that settled leaning to the north, 32 m by 7, its bow to the east. The hatch on its conning tower is
 * open, down to the control room, which is flooded, as is the hold under it. West of a shut door it is dry: come in by
 * the hole torn in its south side, swim along under the deck and up through a hatch into the bunk room, with the
 * engines and what the crew left beyond. Eastward is the torpedo room, torn open to the north.
 */
piece('Landmarks', 'ground', 'Sunken submarine', {}, k => {
  cleared(k, [-12, -2, 12, 2]);
  cleared(k, [-8, 2, -5, 7]);
  cleared(k, [7, -7, 11, -2]);
  hullPlates(k);
  hullLining(k);
  bulkheads(k);
  bunkRoom(k);
  engineRoom(k);
  batteryHold(k);
  controlRoom(k);
  torpedoRoom(k);
  tornEdges(k);
  longDeck(k);
  deckGun(k);
  tower(k);
  towerHatch(k);
  periscopes(k);
  wires(k);
  rudderAndScrews(k);
  submarineGrowth(k);
  chestAt(k, -11.55, MAIN_FLOOR, 0, 'wood', true);
  k.mark('loot', -5.4, MAIN_FLOOR, 0.9);
  k.mark('loot', 3.6, MAIN_FLOOR, 1.2);
  k.mark('loot', 11.1, HOLD_DECK, -0.7);
  k.mark('loot', 0.6, HOLD_DECK, -1.2);
});
