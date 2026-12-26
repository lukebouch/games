// The stamp mill at the foot of Rattlesnake Gulch: its wheel turns a shaft that pounds ore to dust.
import { type Kit, hash } from '../../../engine/kit.ts';
import { SPRAY, TAU, WATER, beam, hoop, lit } from '../../../engine/pieces/gulch.ts';
import {
  BOARD,
  BRASS,
  DARK,
  GOLD,
  INK,
  IRON,
  K1,
  K2,
  SEAM,
  TIMBER,
  WHITE,
  both,
  write,
} from '../../../engine/pieces/parts.ts';
import { trough } from './flume.ts';

const TIN = ['#5d7686', '#718c9b'];
/** The height of the wheel's axle, and its radius. */
const AXLE = -1.25;
const RADIUS = 3.4;
const STAMPS = 5;

/** Timbers round the mouth of the cavern. */
function mouth(k: Kit) {
  k.deco(4.9, 0.36, 0.3, DARK, 0, -0.36, 6.12);
  k.deco(5.5, 0.16, 0.4, TIMBER, 0, 0, 6.14);
  for (const s of both) {
    k.deco(0.3, 3.7, 0.3, DARK, s * 2.25, -4, 6.16);
    beam(k, [s * 2.1, -1.3, 6.3], [s * 1.3, -0.4, 6.3], 0.14, TIMBER);
  }
}

/**
 * The stamp house: a tall gabled shed on thin posts, boarded only above everyone's head, and open under its north gable
 * where the battery pounds.
 */
function stampHouse(k: Kit) {
  for (const x of [-1, 9]) {
    for (const z of [-4.7, 0, 4.75]) k.deco(0.26, 3.4, 0.26, TIMBER, x, 5, z);
    k.deco(0.12, 2, 9.6, BOARD, x, 8.2, 0.05);
    for (let z = -4.4; z < 5; z += 0.8) k.deco(0.2, 2, 0.1, TIMBER, x, 8.2, z);
  }
  for (const s of both) {
    const z = s < 0 ? -4.8 : 4.9;
    const y = s < 0 ? 8.2 : 8.8;
    k.deco(10, 10.2 - y, 0.12, BOARD, 4, y, z);
    for (let x = -0.6; x < 9; x += 0.8)
      k.deco(0.1, 10.7 - y + 0.5 * Math.min(7, Math.floor((5 - Math.abs(x - 4)) / 0.625)), 0.2, TIMBER, x, y, z);
  }
  for (let j = 0; j < 8; j++) {
    const c = 5 - j * 0.625;
    const y = 10.2 + j * 0.5;
    k.deco(c * 2, 0.5, 9.7, BOARD, 4, y, 0.05);
    for (const s of both) k.deco(0.98, 0.44, 10.9, TIN[j % 2], 4 + s * (c - 0.165), y + 0.18, 0.05);
  }
  k.deco(1.5, 0.3, 11.1, TIN[0], 4, 14.05, 0.05);
  for (const z of [-2.4, 2.4]) k.deco(10, 0.2, 0.2, DARK, 4, 10, z);
}

function sign(k: Kit) {
  k.deco(4.9, 1.9, 0.08, WHITE, 4, 10.35, 5.06);
  for (const y of [10.21, 12.25]) k.deco(5.1, 0.14, 0.12, DARK, 4, y, 5.06);
  write(
    k,
    [
      [5, [17, 27, 21, 17, 17]],
      [3, [7, 2, 2, 2, 7]],
      [3, [4, 4, 4, 4, 7]],
      [3, [4, 4, 4, 4, 7]],
    ],
    4,
    10.7,
    5.11,
    0.24,
  );
}

/** The hoist out of the gable, its bucket swinging. */
function hoist(k: Kit) {
  k.deco(0.22, 0.22, 3.4, DARK, 4, 13.5, 5.9);
  beam(k, [4, 12.5, 5.2], [4, 13.5, 6.9], 0.14, DARK);
  k.deco(0.3, 0.3, 0.2, IRON, 4, 13.3, 7.3);
  k.moving({ kind: 'rock', x: 4, y: 13.4, z: 7.3, yaw: 0, axis: 'across', swing: 0.05, rate: 1 }, () => {
    k.deco(0.05, 10.7, 0.05, INK, 4, 2.7, 7.3);
    k.deco(0.7, 0.6, 0.7, IRON, 4, 2.2, 7.3);
    k.deco(0.5, 0.2, 0.5, SEAM, 4, 2.8, 7.3);
    k.deco(0.16, 0.14, 0.16, GOLD, 4.1, 3, 7.3, lit);
  });
}

/**
 * One block is the ore bin and the other the boiler, under a lean-to, whose stack is the tallest thing in the gulch.
 */
function boiler(k: Kit) {
  k.deco(1.5, 0.3, 1.1, SEAM, 6, 6.2, -2);
  k.deco(0.3, 0.2, 0.3, GOLD, 6.3, 6.45, -1.8, lit);
  k.deco(0.6, 0.45, 0.06, '#ff8a3a', -6, 5.3, -1.24, lit);
  k.deco(0.7, 10.6, 0.7, IRON, -6, 6.2, -2);
  for (const y of [9.9, 13.2, 16.3]) k.deco(0.86, 0.2, 0.86, INK, -6, y, -2);
  k.deco(1, 0.3, 1, INK, -6, 16.8, -2);
  k.deco(0.5, 0.04, 0.5, INK, -6, 17.1, -2, { emit: 'smoke' });
  for (let i = 0; i < 3; i++) k.deco(3, 0.3, 7.6, TIN[i % 2], -2.4 - i * 2.7, 9.7 - i * 0.45, -1.1);
  for (const z of [-4.7, 2.5]) {
    k.deco(0.26, 3.6, 0.26, TIMBER, -9, 5, z);
    beam(k, [-9.3, 8.7, z], [-1, 9.6, z], 0.2, DARK);
  }
}

/** Five stamps over a mortar box, lifted out of step by the cam shaft behind them. */
function battery(k: Kit) {
  k.deco(4.7, 0.76, 0.8, IRON, 4.1, 5, 4.75);
  for (const x of [1.85, 6.35]) k.deco(0.3, 3.4, 0.3, TIMBER, x, 5.6, 4.75);
  for (const y of [6, 7, 8]) {
    for (const s of both) k.deco(4.9, 0.16, 0.12, DARK, 4.1, y, 4.75 + s * 0.2);
  }
  for (let i = 0; i < STAMPS; i++) {
    const x = 2.5 + i * 0.8;
    const phase = (((i * 2) % STAMPS) * TAU) / STAMPS;
    k.moving({ kind: 'rock', x, y: 5.8, z: 4.75, yaw: 0, axis: 'lift', swing: 0.6, rate: 2.4, phase }, () => {
      k.deco(0.2, 2, 0.2, '#e6d3ae', x, 6.1, 4.75);
      k.deco(0.44, 0.5, 0.26, IRON, x, 5.78, 4.75);
      k.deco(0.34, 0.16, 0.26, BRASS, x, 7.1, 4.75);
    });
  }
}

/** The cam shaft, which a belt turns from the wheel's pier. */
function camShaft(k: Kit) {
  k.moving({ kind: 'wheel', x: 4.4, y: 7.3, z: 4.3, yaw: 0, r: 0.4 }, () => {
    k.deco(6.2, 0.2, 0.2, IRON, 4.4, 7.2, 4.3);
    for (let i = 0; i < STAMPS; i++)
      k.deco(0.2, 0.44, 0.16, BRASS, 2.5 + i * 0.8, 7.23, 4.3, { rx: (i * TAU) / STAMPS });
    hoop(k, 'x', 7.42, 7.3, 4.3, 0.42, 8, 0.12, DARK, 2, 0.22);
  });
  k.deco(2.6, 0.16, 0.16, IRON, 6.4, 1.22, 8.6);
  k.deco(0.5, 0.8, 0.6, TIMBER, 5.5, 0.5, 8.6);
  hoop(k, 'x', 7.42, 1.3, 8.6, 0.6, 8, 0.14, DARK, 2, 0.22);
  for (const s of both)
    beam(k, [7.42, 1.3 + s * 0.35, 8.6 + s * 0.49], [7.42, 7.3 + s * 0.245, 4.3 + s * 0.34], 0.07, INK, {}, 0.2);
}

/** The wheel's pier is trestle timber over a dark core, standing in the pond. */
function pier(k: Kit) {
  k.deco(1.4, 0.12, 5.2, BOARD, 5.5, 0.5, 8.5);
  k.deco(0.9, 0.8, 0.3, IRON, 5.5, AXLE - 0.4, 11.12);
  for (const s of both) {
    for (const y of [-3.9, -1.8, 0.24]) k.deco(0.14, 0.24, 5.2, DARK, 5.5 + s * 0.57, y, 8.5);
    for (let i = 0; i < 4; i++) {
      const z = 6.25 + i * 1.53;
      k.deco(0.2, 5.5, 0.26, TIMBER, 5.5 + s * 0.6, -4.9, z);
      if (!i) continue;
      // Braces, one high and one low, that lean the other way in the next bay.
      for (const t of [0, 1]) {
        const [near, far] = (i + t) % 2 ? [1.53, 0] : [0, 1.53];
        const [foot, head] = t ? [-1.6, 0.2] : [-3.7, -1.9];
        const x = 5.5 + s * 0.56;
        beam(k, [x, foot, z - near], [x, head, z - far], 0.14, TIMBER, {}, 0.1);
      }
    }
  }
}

/** The wheel stands proud of the pier's end, facing up the gulch. */
function waterWheel(k: Kit) {
  k.moving({ kind: 'wheel', x: 5.5, y: AXLE, z: 11.85, yaw: -Math.PI / 2, r: RADIUS }, () => {
    for (const s of both) {
      hoop(k, 'z', 5.5, AXLE, 11.85 + s * 0.45, RADIUS - 0.15, 16, 0.3, TIMBER, 4, 0.14);
      hoop(k, 'z', 5.5, AXLE, 11.85 + s * 0.45, RADIUS * 0.5, 8, 0.14, DARK, 0, 0.1);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16;
      k.deco(
        0.6,
        0.1,
        0.96,
        '#d9a066',
        5.5 + Math.cos(a) * (RADIUS - 0.3),
        AXLE + Math.sin(a) * (RADIUS - 0.3) - 0.05,
        11.85,
        {
          rz: a,
        },
      );
    }
    k.deco(0.5, 0.5, 1.5, IRON, 5.5, AXLE - 0.25, 11.75);
  });
}

/** The flume comes round to the wheel on legs and spills on its falling side, and foam runs off down the pond. */
function wheelWater(k: Kit) {
  trough(k, { from: 9.7, to: 13.25, floor: -1.5, v: 6 });
  trough(k, { from: 6.1, to: 12.5, floor: -1.5, v: 9, ax: 'z', legs: 2.5 });
  k.deco(0.74, 0.42, 0.08, TIMBER, 9.45, -1.5, 12.5);
  k.deco(0.22, 1.1, 0.8, WATER, 8.97, -2.4, 11.85, { breeze: 0.3 });
  k.deco(0.26, 0.4, 0.6, SPRAY, 8.95, -2.5, 11.85, { breeze: 0.5 });
  k.deco(0.3, 0.06, 0.8, WATER, 9.05, -1.26, 11.85);
  for (let i = 0; i < 10; i++)
    k.deco(
      0.6 - i * 0.04,
      0.08,
      0.4 - i * 0.02,
      i % 3 ? SPRAY : '#c8f6f6',
      4.8 - i * 0.6 + hash(i, 3) * 0.5,
      -4.62,
      11.5 + i * 0.35 + hash(i, 4) * 1.1,
      { breeze: 0.6 },
    );
}

/** The ore chute: from a hopper on the brink, down across the rock on stilts, to a heap by the pond. */
function oreChute(k: Kit) {
  k.deco(1.3, 1, 1.5, TIMBER, -2.3, 5.6, 5.7);
  k.deco(1.5, 0.14, 1.7, DARK, -2.3, 6.6, 5.7);
  beam(k, [-2.6, 5.5, 6.55], [-8.6, -0.9, 6.55], 0.1, BOARD, {}, 0.8);
  for (const s of both) beam(k, [-2.6, 5.72, 6.55 + s * 0.42], [-8.6, -0.68, 6.55 + s * 0.42], 0.4, TIMBER, {}, 0.08);
  for (const x of [-4, -5.6, -7.2]) {
    const y = 5.4 + ((x + 2.6) * 6.4) / 6;
    k.deco(0.16, y + 4, 0.16, DARK, x, -4, 6.55);
    k.deco(0.12, 0.12, 0.7, DARK, x, y - 0.6, 6.2);
  }
  beam(k, [-4, -1.5, 6.55], [-5.6, 1.6, 6.55], 0.12, DARK);
  beam(k, [-5.6, -1.5, 6.55], [-7.2, 0.1, 6.55], 0.12, DARK);
  k.deco(1.8, 0.4, 1.4, K2, -9.3, -4, 6.9);
  k.deco(1.1, 0.35, 0.9, SEAM, -9.2, -3.6, 6.85);
  k.deco(0.5, 0.25, 0.5, K1, -9.1, -3.25, 6.8);
  k.deco(0.16, 0.14, 0.16, GOLD, -8.8, -3.2, 7.1, lit);
  k.deco(0.2, 0.2, 0.2, K2, -8.9, -3.25, 7.2);
  k.deco(0.2, 0.2, 0.2, SEAM, -9.1, -3, 6.9);
}

export function mill(k: Kit) {
  mouth(k);
  stampHouse(k);
  sign(k);
  hoist(k);
  boiler(k);
  battery(k);
  camShaft(k);
  pier(k);
  waterWheel(k);
  wheelWater(k);
  oreChute(k);
}
