// Where the cable car stops.
import { hash, type Kit, OUT, type Side } from '../../../../engine/kit.ts';
import { both, word } from '../../../../engine/pieces/parts.ts';
import { num } from '../../../../engine/pieces/piece.ts';
import { piece } from '../piece.ts';
import {
  bars,
  beam,
  CORAL,
  CREAM,
  GILT,
  INK,
  mast,
  type P3,
  pennant,
  PLANK,
  PLANK2,
  POLE,
  POLE2,
  RED,
  STEEL2,
  STONE,
  STONE2,
  SUN,
  TEAL,
} from './timber.ts';

/** Steps with daylight under them, each `rise` over the last. x, z is the middle of the lowest. */
function flight(
  k: Kit,
  x: number,
  y: number,
  z: number,
  w: number,
  n: number,
  dir: Side,
  rise: number,
  run: number,
  c: string,
) {
  const [i, j] = OUT[dir];
  for (let q = 0; q < n; q++)
    k.box(
      i ? run + 0.02 : w,
      Math.min(rise + 0.14, rise * (q + 1)),
      i ? w : run + 0.02,
      q % 2 ? c : PLANK,
      x + i * q * run,
      y + rise * (q + 1) - Math.min(rise + 0.14, rise * (q + 1)),
      z + j * q * run,
    );
  const top = y + rise * n;
  const a: P3 = [x - (i * run) / 2, y, z - (j * run) / 2];
  const b: P3 = [x + i * (n - 0.5) * run, top, z + j * (n - 0.5) * run];
  for (const side of both) {
    const X = j ? side * (w / 2 + 0.02) : 0;
    const Z = i ? side * (w / 2 + 0.02) : 0;
    beam(k, [a[0] + X, a[1] + 0.05, a[2] + Z], [b[0] + X, b[1] + 0.05 - rise * 0.4, b[2] + Z], 0.1, 0.34, POLE2);
    // The posts stand at the tread centres, half a run in from the ends of the rail.
    const rail = 0.95 + rise / 2;
    beam(k, [a[0] + X, a[1] + rail, a[2] + Z], [b[0] + X, b[1] + rail, b[2] + Z], 0.12, 0.1, CREAM);
    for (let q = 0; q < n; q += 3)
      k.deco(0.1, 0.95, 0.1, POLE2, x + i * q * run + X, y + rise * (q + 1), z + j * q * run + Z);
  }
}

/** What a station's machine room holds, `h` high under its deck: what turns the cable, with its big flywheel. */
function machines(k: Kit, h: number) {
  k.off(2.6, 0.3, 1.9, STONE2, -1.6, 0, 0.4);
  k.off(1.4, 1.1, 1.2, TEAL, -2, 0.3, 0.4);
  k.deco(1.5, 0.16, 1.3, '#178277', -2, 1.4, 0.4);
  for (let i = -2; i <= 2; i++) k.deco(0.1, 0.8, 1.3, '#178277', -2 + i * 0.26, 0.45, 0.4);
  k.off(0.5, 1.5, 0.3, STEEL2, -0.7, 0.3, 0.4);
  k.moving({ kind: 'clock', x: -0.7, y: 1.75, z: 0.75, yaw: 0, period: 5 }, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      k.deco(0.76, 0.2, 0.16, CORAL, -0.7 + 0.85 * Math.cos(a), 1.65 + 0.85 * Math.sin(a), 0.75, {
        rz: a + Math.PI / 2,
      });
    }
    for (const a of [0, Math.PI / 2]) k.deco(1.7, 0.12, 0.12, CREAM, -0.7, 1.69, 0.75, { rz: a });
    k.deco(0.3, 0.3, 0.3, GILT, -0.7, 1.6, 0.76);
  });
  k.off(0.5, 1.7, 1.5, '#3c4a5c', 3.1, 0, 0.6);
  for (let i = 0; i < 6; i++)
    k.deco(
      0.05,
      0.2,
      0.2,
      i % 3 ? CREAM : CORAL,
      2.83,
      1.25 - (i % 2) * 0.35,
      0.15 + (i >> 1) * 0.45,
      i % 3 ? {} : { glow: true },
    );
  k.crate(2.5, -2.9, 1.1, 0);
  k.crate(-2.7, -2.8, 1.2, 0);
  k.hang(0.8, h, -0.8);
}

const HALF_WIDE = 3.9;
const HALF_LONG = 4.2;
const POST_X = 3.75;
const POST_Z = 4;
const RUN = 0.6;
const RISE = 0.5;
const EAVES = 4.85;
const RED_DARK = '#bf3725';

function stoneBase(k: Kit, h: number) {
  k.footing(2 * HALF_WIDE, h - 0.05, 2 * HALF_LONG, STONE, 0, 0, 0);
  if (h > 0.8) {
    for (let i = 0; i < 22; i++) {
      const s = i % 2 ? 1 : -1;
      const end = i % 4 > 1;
      const u = hash(i, 5, 31) - 0.5;
      const w = 0.6 + 0.5 * hash(i, 6, 31);
      const y = Math.floor((hash(i, 7, 31) * (h - 0.6)) / 0.35) * 0.35 + 0.05;
      if (end) k.deco(w, 0.3, 0.06, STONE2, u * 7, y, s * (HALF_LONG + 0.01));
      else k.deco(0.06, 0.3, w, STONE2, s * (HALF_WIDE + 0.01), y, u * 7.6);
    }
  }
}

function trestle(k: Kit, room: number, h: number) {
  k.off(2 * HALF_WIDE, 0.25, 2 * HALF_LONG, POLE2, 0, room, 0);
  k.deco(2 * HALF_WIDE + 0.2, 0.12, 2 * HALF_LONG + 0.2, CORAL, 0, room + 0.2, 0);
  const from = room + 0.25;
  const bays = Math.max(1, Math.round((h - from) / 3.6));
  const bay = (h - 0.3 - from) / bays;
  for (const side of both) {
    for (const end of [-1, 0, 1])
      k.off(0.4, h - 0.3 - from, 0.4, POLE, side * (HALF_WIDE - 0.4), from, end * (HALF_LONG - 0.4));
  }
  for (let i = 0; i < bays; i++) {
    for (const side of both) {
      const low = from + i * bay;
      const high = low + bay;
      if (i) {
        k.off(2 * HALF_WIDE, 0.24, 0.2, POLE2, 0, low, side * (HALF_LONG - 0.4));
        k.off(0.2, 0.24, 2 * HALF_LONG, POLE2, side * (HALF_WIDE - 0.4), low, 0);
      }
      beam(
        k,
        [-HALF_WIDE + 0.4, low, side * (HALF_LONG - 0.4)],
        [HALF_WIDE - 0.4, high, side * (HALF_LONG - 0.4)],
        0.14,
        0.2,
        PLANK2,
      );
      beam(
        k,
        [HALF_WIDE - 0.4, low, side * (HALF_LONG - 0.4)],
        [-HALF_WIDE + 0.4, high, side * (HALF_LONG - 0.4)],
        0.14,
        0.2,
        PLANK2,
      );
      for (const end of both) {
        beam(
          k,
          [side * (HALF_WIDE - 0.4), low, 0],
          [side * (HALF_WIDE - 0.4), high, end * (HALF_LONG - 0.4)],
          0.14,
          0.2,
          PLANK2,
        );
        beam(
          k,
          [side * (HALF_WIDE - 0.4), low, end * (HALF_LONG - 0.4)],
          [side * (HALF_WIDE - 0.4), high, 0],
          0.14,
          0.2,
          PLANK2,
        );
      }
    }
  }
}

function engineHouse(k: Kit, room: number) {
  for (const side of both) {
    k.wall(
      'x',
      0,
      side * (HALF_LONG - 0.3),
      2 * HALF_WIDE - 0.2,
      room,
      [
        [0, 1.9, 0, 2.3],
        [-2.5, 1.1, 1.1, 2.1],
        [2.5, 1.1, 1.1, 2.1],
      ],
      STONE,
      0,
      0.4,
      POLE2,
    );
    k.wall(
      'z',
      side * (HALF_WIDE - 0.3),
      0,
      2 * HALF_LONG - 1,
      room,
      [
        [-1.8, 1.1, 1.1, 2.1],
        [1.8, 1.1, 1.1, 2.1],
      ],
      STONE,
      0,
      0.4,
      POLE2,
    );
  }
  for (let i = 0; i < 30; i++) {
    const s = i % 2 ? 1 : -1;
    const w = 0.55 + 0.5 * hash(i, 2, 33);
    const y = [0.1, 0.45, 2.35, 2.7][(i >> 1) & 3];
    const u = (hash(i, 1, 33) - 0.5) * 7.2;
    if (y + 0.3 > room) continue;
    if (i % 3) k.deco(0.06, 0.28, w, i % 4 ? STONE2 : '#d8d2c4', s * (HALF_WIDE - 0.09), y, u);
    else if (Math.abs(u) > 1.6) k.deco(w, 0.28, 0.06, STONE2, u, y, s * (HALF_LONG - 0.09));
  }
  k.footing(2 * HALF_WIDE + 0.1, 0.12, 2 * HALF_LONG + 0.1, STONE2, 0, -0.1, 0);
  machines(k, room);
}

/** Up the east side. */
function oneFlight(k: Kit, h: number) {
  const steps = Math.max(1, Math.ceil(h / RISE - 1e-6));
  const START = -3.3;
  if (h > 0.55) flight(k, HALF_WIDE + 0.55, 0, START + (steps - 1) * RUN, 1.1, steps, 'n', h / steps, RUN, PLANK2);
  if (h > 0.55) {
    bars(k, 'z', HALF_WIDE - 0.08, h, START + 0.6, POST_Z);
    bars(k, 'z', 0.08 - HALF_WIDE, h, -POST_Z, POST_Z);
  }
  if (h > 2.4) {
    for (const z of [START + 0.2, START + steps * RUN * 0.45])
      k.off(0.24, h - ((z - START) / RUN) * (h / steps) - 0.6, 0.24, POLE, HALF_WIDE + 1, 0, z);
  }
}

/** Up the east side, across the back and on up the west. */
function twoFlights(k: Kit, h: number) {
  const steps = Math.ceil(h / 2 / RISE - 1e-6);
  const rise = h / 2 / steps;
  const half = h / 2;
  const START = -3.75;
  flight(k, HALF_WIDE + 0.55, 0, START + (steps - 1) * RUN, 1.1, steps, 'n', rise, RUN, PLANK2);
  k.box(2 * HALF_WIDE + 2.2, 0.24, 0.95, PLANK, 0, half - 0.24, -4.52);
  bars(k, 'x', -4.92, half, -HALF_WIDE - 1.1, HALF_WIDE + 1.1);
  bars(k, 'z', HALF_WIDE + 1.04, half, -4.9, START - 0.3);
  bars(k, 'z', -HALF_WIDE - 1.04, half, -4.9, START - 0.3);
  flight(k, -HALF_WIDE - 0.55, half, START, 1.1, steps, 's', rise, RUN, PLANK2);
  for (const side of both) {
    k.off(0.24, half - 0.24, 0.24, POLE, side * (HALF_WIDE + 0.95), 0, -4.8);
    k.off(0.24, half - 0.24, 0.24, POLE, side * 1.5, 0, -4.8);
  }
  k.off(0.24, h * 0.72 - 0.4, 0.24, POLE, -HALF_WIDE - 0.95, 0, START + steps * RUN * 0.55);
  bars(k, 'z', HALF_WIDE - 0.08, h, -POST_Z, POST_Z);
  const gap = START + (steps - 1) * RUN;
  bars(k, 'z', 0.08 - HALF_WIDE, h, -POST_Z, gap - 0.6);
  bars(k, 'z', 0.08 - HALF_WIDE, h, gap + 0.6, POST_Z);
}

/** The deck: a platform down the middle, edged in yellow, with a bay for a car on each side. */
function platform(k: Kit, h: number, top: number) {
  k.box(2 * HALF_WIDE, h > 0.4 ? 0.3 : 0.05, 2 * HALF_LONG, PLANK, 0, h - (h > 0.4 ? 0.3 : 0.05), 0);
  for (const side of both) {
    k.deco(2.44, 0.02, 2 * HALF_LONG, '#8f6a42', side * 2.14, h, 0);
    for (let i = -6; i <= 6; i++) k.deco(2.44, 0.03, 0.05, POLE2, side * 2.14, h, i * 0.65);
    k.deco(0.16, 0.04, 2 * HALF_LONG, SUN, side * 0.84, h, 0);
    k.deco(2 * HALF_WIDE + 0.1, 0.32, 0.08, CORAL, 0, h - 0.31, side * (HALF_LONG + 0.02));
    k.deco(0.08, 0.32, 2 * HALF_LONG + 0.1, CORAL, side * (HALF_WIDE + 0.02), h - 0.31, 0);
    bars(k, 'x', side * (HALF_LONG - 0.1), h, -0.75, 0.75);
    // Posts hold the roof up clear of the bays.
    for (const end of both) {
      k.off(0.3, top - h, 0.3, POLE, side * POST_X, h, end * POST_Z);
      for (const [i, j] of [
        [0, -end],
        [-side, 0],
      ])
        beam(
          k,
          [side * POST_X, top - 1.1, end * POST_Z],
          [side * POST_X + i * 0.7, top - 0.1, end * POST_Z + j * 0.9],
          0.18,
          0.18,
          POLE2,
        );
      k.deco(0.42, 0.3, 0.42, STONE, side * POST_X, h, end * POST_Z);
    }
  }
}

/** The ticket window stands at the front of the platform, somebody always in it. */
function ticketWindow(k: Kit, h: number) {
  k.off(1.5, 1, 1.3, CORAL, 0, h, 3.4);
  k.deco(1.56, 0.1, 1.36, CREAM, 0, h + 0.5, 3.4);
  k.off(1.5, 1.5, 0.2, CREAM, 0, h + 1, 3.4);
  for (const side of both) k.off(0.16, 1.5, 1.3, CREAM, side * 0.67, h + 1, 3.4);
  for (const side of both) {
    const front = 3.4 + side * 0.65;
    k.deco(1.24, 0.08, 0.4, POLE, 0, h + 1, front + side * 0.1);
    k.deco(1.2, 0.3, 0.1, CREAM, 0, h + 2.2, front - side * 0.05);
    // An awning over it.
    for (let i = 0; i < 5; i++)
      k.deco(0.34, 0.08, 0.7, i % 2 ? CREAM : CORAL, (i - 2) * 0.34, h + 2.2, front + side * 0.28, { rx: side * 0.42 });
    k.deco(0.42, 0.42, 0.3, side > 0 ? '#2f7de0' : TEAL, 0.1 * side, h + 1, 3.4 + side * 0.3);
    k.deco(0.36, 0.34, 0.3, '#f2b98c', 0.1 * side, h + 1.42, 3.4 + side * 0.3);
    k.deco(0.44, 0.1, 0.42, INK, 0.1 * side, h + 1.74, 3.4 + side * 0.33);
    k.deco(0.36, 0.12, 0.3, CORAL, 0.1 * side, h + 1.82, 3.4 + side * 0.3);
    for (const eye of both) k.deco(0.05, 0.07, 0.03, INK, 0.1 * side + eye * 0.09, h + 1.58, 3.4 + side * 0.46);
    k.deco(0.18, 0.04, 0.03, '#a8503a', 0.1 * side, h + 1.49, 3.4 + side * 0.46);
    k.deco(1.6, 0.42, 0.12, INK, 0, h + 2.55, front + side * 0.02);
    word(k, 'TICKETS', 0, h + 2.74, front + side * 0.1, 0.05, SUN, side, {}, 0.04);
  }
  k.off(1.6, 0.14, 1.5, POLE2, 0, h + 2.42, 3.4);
}

/** When the next one goes, on a post at the far end. */
function timetable(k: Kit, h: number) {
  k.off(0.24, 2.6, 0.24, POLE, 0, h, -3.8);
  k.deco(1.1, 0.9, 0.12, INK, 0, h + 1.45, -3.66);
  k.deco(1.2, 0.1, 0.16, GILT, 0, h + 2.35, -3.66);
  for (let i = 0; i < 4; i++) {
    k.deco(0.5, 0.07, 0.03, CREAM, -0.18, h + 2.12 - i * 0.18, -3.59);
    k.deco(0.2, 0.07, 0.03, SUN, 0.3, h + 2.12 - i * 0.18, -3.59);
  }
  k.deco(0.34, 0.3, 0.34, GILT, 0, h + 2.6, -3.8, { voice: 'bell' });
}

/** The roof, its ends open to the cable and lettered. */
function stationRoof(k: Kit, top: number) {
  for (const side of both) {
    k.off(0.34, 0.34, 2 * POST_Z + 0.6, POLE2, side * POST_X, top - 0.34, 0);
    k.off(2 * POST_X + 0.6, 0.34, 0.34, POLE2, 0, top - 0.34, side * POST_Z);
  }
  for (let i = 0; i < 5; i++) {
    const half = 5 - i * 0.98;
    k.off(2 * half, 0.46, 2 * EAVES, i % 2 ? RED_DARK : RED, 0, top + i * 0.44, 0);
    for (const side of both) {
      k.deco(2 * half + 0.08, 0.16, 0.14, CREAM, 0, top + i * 0.44 + 0.34, side * (EAVES + 0.02));
      k.deco(0.14, 0.16, 2 * EAVES + 0.2, CREAM, side * (half + 0.01), top + i * 0.44 + 0.34, 0);
      for (let j = -4; j <= 4; j++)
        k.deco(0.06, 0.05, 0.9, RED_DARK, side * (half - 0.5), top + i * 0.44 + 0.45, j * 1.05);
    }
  }
  for (const side of both) {
    k.deco(7.2, 1.16, 0.16, CREAM, 0, top + 0.12, side * (EAVES + 0.08));
    k.deco(6.9, 0.9, 0.2, INK, 0, top + 0.25, side * (EAVES + 0.1));
    word(k, 'CABLE CAR', 0, top + 0.62, side * (EAVES + 0.22), 0.15, SUN, side);
  }
}

/** The house for the top of the wheel, with louvres, a vane and a flag to find it by. */
function wheelHouse(k: Kit, top: number) {
  k.off(2, 1.3, 2.4, CREAM, 0, top + 2.1, 0);
  for (const side of both) {
    for (let i = 0; i < 4; i++) {
      k.deco(0.06, 0.1, 1.7, INK, side * 1.01, top + 2.42 + i * 0.22, 0, { rz: side * 0.5 });
      k.deco(1.3, 0.1, 0.06, INK, 0, top + 2.42 + i * 0.22, side * 1.21, { rx: -side * 0.5 });
    }
  }
  k.off(2.6, 0.3, 3, RED, 0, top + 3.4, 0);
  k.off(1.7, 0.3, 2, RED_DARK, 0, top + 3.7, 0);
  k.off(0.8, 0.3, 1, RED, 0, top + 4, 0);
  mast(k, 0, top + 4.2, 0, top + 7.4);
  pennant(k, 0, top + 6.8, 0, 1, 0, SUN, 1.3);
}

/**
 * A station of the cable car, its floor `h` up, and the car's way on to the next at `x`, `y`, `z` from here. 10 m by
 * 10.
 */
piece(
  'Getting about',
  'ground',
  'Cable station',
  { h: num(3, 0, 12, 0.5), x: num(0, -600, 600), y: num(0, -80, 80), z: num(100, -600, 600) },
  (k, v) => {
    // The cars stand either side of the middle, 0.9 to 3.4 m from it, and come and go through the open ends.
    const h = Math.max(0.3, v.h);
    const top = h + 4.75;
    const tall = h > 7;
    const room = Math.min(h - 0.3, 3.4);
    const hall = h >= 2.8;
    if (!hall) {
      stoneBase(k, h);
    } else {
      engineHouse(k, room);
      if (room < h - 0.4) {
        trestle(k, room, h);
      }
    }
    platform(k, h, top);
    if (!tall) {
      oneFlight(k, h);
    } else {
      twoFlights(k, h);
    }
    ticketWindow(k, h);
    timetable(k, h);
    stationRoof(k, top);
    wheelHouse(k, top);
    k.bracket(-POST_X + 0.15, h + 2.4, -POST_Z, 'e');
    k.bracket(POST_X - 0.15, h + 2.4, POST_Z, 'w');
    k.mark('cable', 0, h, 0, { to: [v.x, v.y, v.z] });
  },
);
