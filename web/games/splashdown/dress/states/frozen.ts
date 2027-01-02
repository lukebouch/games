// Mirror Lake frozen over, on a winter's day. It can be crossed on foot, though not stopped on in a hurry, and there is
// a rink swept in the middle of it, with music, penguins and somewhere to have a cocoa.
import type { Kit, Rect } from '../../../../engine/kit.ts';
import { word } from '../../../../engine/pieces/parts.ts';
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BULB,
  CREAM,
  GOLD,
  INK,
  NAVY,
  PINK,
  PLANK,
  RED,
  SKY,
  TEAL,
  TIMBER,
  WHITE,
  both,
  bulbs,
  disc,
  rod,
  turned,
  type P3,
} from '../../visitors/models/parts.ts';
import { chance, type Chance, type Ground, type State } from '../state.ts';
import { castTo } from '../../parklife/ground.ts';
import { RODS } from '../../parklife/stands.ts';
import { LAKE } from '../../places.ts';
import { scrape, waltz } from '../sounds.ts';

/**
 * The top of the ice, which is where the water was, and what of the lake has frozen: all that stands still. It keeps
 * clear of the river that runs in and the falls it leaves by.
 */
const ICE_TOP = 9.4;
const SNOW = '#f1f6fb';
const DRIFT = '#dce9f3';
const PALE = '#b4d8ea';
const CLEAR = '#8cc6e0';
const SWEPT = '#6fb4d6';
/** The rink: its middle, and how far it goes each way. */
const X = -68.5;
const Z = -6.6;
const RX = 12;
const RZ = 6.3;
/** The end of the pier on its south side, which the music has been set up on. */
const BAND: P3 = [-72, 10.55, 1.4];
const inRink = (x: number, z: number, more = 0) => {
  const u = (x - X) / (RX + more);
  const v = (z - Z) / (RZ + more);
  return u * u * u * u + v * v * v * v < 1;
};
/**
 * Holes in it: where somebody means to go in, and one under every place on the piers to fish from (parklife/stands.ts).
 */
const POOL = [-112, 4] as const;
const HOLES: readonly Rect[] = [
  [-114, 2, -110, 6],
  ...RODS.filter(r => r[4] === 'lake').map(([x, , z, yaw, , out]): Rect => {
    const f = castTo({ x, z, yaw, out });
    return [Math.floor(f.x - 1), Math.floor(f.z - 1), Math.ceil(f.x + 1), Math.ceil(f.z + 1)];
  }),
];
const BISON: P3 = [-88, ICE_TOP, -30];
const COCOA: P3 = [-50.5, ICE_TOP, -5];

/** Rough numbers from 0 to 1 that change slowly from one place to the next, for where the wind has left the snow. */
const lumps = (x: number, z: number) =>
  0.5 + 0.25 * Math.sin(x * 0.21 + Math.sin(z * 0.13) * 2.1) + 0.25 * Math.sin(z * 0.27 + Math.sin(x * 0.11 + 1) * 2.4);

/**
 * In squares 2 m wide, each clear, dusted or drifted over, and joined up into as few boxes as will do. It goes right
 * down to the bed, as nobody wants to find out what is under it.
 */
function ice(k: Kit, ground: Ground) {
  const colourAt = (x: number, z: number) => {
    if (inRink(x, z)) return inRink(x, z, -2) ? SWEPT : CLEAR;
    // A way swept from the cocoa to the rink.
    if (Math.abs(z + 6) < 1.1 && x > -58 && x < -53) return CLEAR;
    const n = lumps(x, z);
    if (n > 0.76) return SNOW;
    if (n > 0.6) return DRIFT;
    return n > 0.36 ? PALE : CLEAR;
  };
  for (const [x0, z0, x1, z1] of LAKE) {
    const wide = x1 - x0;
    const deep = z1 - z0;
    const cells: (string | null)[] = [];
    const panel = { x0, y0: 7.9, z0, x1, y1: ICE_TOP, z1 };
    // Colours go by squares of 2 m, but its edge follows the shore a metre at a time.
    for (let j = 0; j < deep; j++) {
      for (let i = 0; i < wide; i++) {
        const x = x0 + i + 0.5;
        const z = z0 + j + 0.5;
        cells.push(
          ground(x, z) >= ICE_TOP || HOLES.some(h => x > h[0] && x < h[2] && z > h[1] && z < h[3])
            ? null
            : colourAt(
                inRink(x, z, 1) ? x : Math.floor(x / 2) * 2 + 1,
                inRink(x, z, 1) ? z : Math.floor(z / 2) * 2 + 1,
              ),
        );
      }
    }
    for (let j = 0; j < deep; j++) {
      for (let i = 0; i < wide; i++) {
        const c = cells[j * wide + i];
        if (!c) continue;
        let across = 1;
        let down = 1;
        while (i + across < wide && cells[j * wide + i + across] === c) across++;
        for (let more = true; more && j + down < deep;) {
          for (let p = i; p < i + across; p++) {
            if (cells[(j + down) * wide + p] !== c) {
              more = false;
              break;
            }
          }
          if (more) down++;
        }
        for (let q = j; q < j + down; q++) {
          for (let p = i; p < i + across; p++) cells[q * wide + p] = null;
        }
        k.span(x0 + i, 7.9, z0 + j, x0 + i + across, ICE_TOP, z0 + j + down, c, { panel });
        k.boxes[k.boxes.length - 1].top = c;
      }
    }
  }
}

/** A line cut into the ice by a blade, or run across it by the cold. */
function scratch(k: Kit, pts: readonly (readonly [number, number])[], c = '#ffffff', t = 0.07) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1];
    const [bx, bz] = pts[i];
    const l = Math.hypot(bx - ax, bz - az);
    k.deco(l + t, 0.014, t, c, (ax + bx) / 2, ICE_TOP, (az + bz) / 2, { ry: Math.atan2(az - bz, bx - ax) });
    k.boxes[k.boxes.length - 1].top = c;
  }
}

type Heap = { long: number; d: number; h: number; way: 'x' | 'z' | 1 | -1 };

/**
 * Swept or blown snow, `long` metres of it: from west to east, from north to south, or slantwise up (1) or down (-1) as
 * it goes east. It isn't to have more snow on it.
 */
function heap(k: Kit, x: number, z: number, { long, d, h, way }: Heap) {
  const n = k.boxes.length;
  const one = (x: number, z: number, w: number, d: number, h: number) => {
    k.off(w, h * 0.62, d, DRIFT, x, ICE_TOP, z);
    k.off(w * 0.78, h, d * 0.74, SNOW, x, ICE_TOP, z);
  };
  if (way === 'x') one(x, z, long, d, h);
  else if (way === 'z') one(x, z, d, long, h);
  else {
    for (let i = 0; i < 3; i++) {
      const u = (i - 1) * long * 0.27;
      one(x + u, z - way * u, long * 0.42, d, h - (i === 1 ? 0 : 0.14));
    }
  }
  const s = way === 'z' ? [d * 0.55, long * 0.3] : [long * 0.4, d * 0.6];
  k.deco(0.8, h * 0.4, 0.6, DRIFT, x + s[0], ICE_TOP, z + s[1], { ry: 0.6 });
  for (const b of k.boxes.slice(n)) b.top = SNOW;
}

type Paint = { c: string; band: string; stove?: boolean };

/** One of the huts for fishing out of, which has been dragged out here and faces its hole. */
function hut(k: Kit, x: number, z: number, turn: number, { c, band, stove }: Paint) {
  k.placed(x, ICE_TOP, z, turn, () => {
    for (const side of both) {
      k.off(0.14, 0.14, 2.9, TIMBER, side * 0.95, 0, 0);
      k.off(0.12, 2.1, 2.2, c, side * 1.04, 0.14, 0);
      k.deco(0.13, 0.22, 2.22, band, side * 1.045, 0.9, 0);
      k.deco(0.14, 0.5, 0.6, CREAM, side * 1.045, 1.3, 0);
      k.deco(0.15, 0.36, 0.46, '#ffcf73', side * 1.045, 1.37, 0, { glow: true });
      k.off(0.62, 2.1, 0.12, c, side * 0.79, 0.14, 1.04);
      k.deco(0.1, 0.3, 0.1, TIMBER, side * 0.95, 0.05, 1.5, { rx: -0.6 });
    }
    k.off(2.2, 2.1, 0.12, c, 0, 0.14, -1.04);
    k.off(0.96, 0.2, 0.12, c, 0, 2.04, 1.04);
    k.box(2.06, 0.14, 2.06, PLANK, 0, 0, 0);
    k.off(2.6, 0.12, 2.7, band, 0, 2.24, 0);
    k.off(1.7, 0.12, 2.6, band, 0, 2.36, 0);
    k.box(0.9, 0.42, 0.4, TIMBER, 0, 0.14, -0.75);
    if (stove) {
      k.off(0.2, 1.3, 0.2, INK, 0.6, 2.36, -0.5);
      k.deco(0.3, 0.1, 0.3, INK, 0.6, 3.6, -0.5, { emit: 'smoke' });
    }
    // The hole, what came out of it, and the rod left to get on with it.
    k.deco(0.9, 0.02, 0.9, '#2b5f7e', 0, 0, 2.6, { glow: false });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      k.deco(0.34, 0.12, 0.26, SNOW, Math.cos(a) * 0.62, 0, 2.6 + Math.sin(a) * 0.62, { ry: a });
    }
    k.deco(0.06, 0.55, 0.06, TIMBER, 0.75, 0, 2.2);
    rod(k, [0.85, 0.35, 2], [0.05, 1.05, 2.62], 0.05, PLANK);
    rod(k, [0.05, 1.05, 2.62], [0, 0.02, 2.6], 0.02, WHITE);
    k.deco(0.5, 0.4, 0.5, SKY, -0.85, 0, 2.2);
    for (let i = 0; i < 3; i++) {
      k.deco(0.12, 0.5, 0.2, i === 1 ? '#8fa7b5' : TEAL, -1 + i * 0.15, 0.2, 2.2, { rz: (i - 1) * 0.3 });
      k.deco(0.05, 0.16, 0.3, i === 1 ? '#8fa7b5' : TEAL, -1 + i * 0.15 - (i - 1) * 0.12, 0.66, 2.2, {
        rz: (i - 1) * 0.3,
      });
    }
  });
}

/** A bison in ice, half as large again as any there is, by somebody who has gone for a lie down. */
function bison(k: Kit) {
  const [x, y, z] = BISON;
  const A = '#c4e6f3';
  const B = '#aad8ea';
  const C = '#dff3fa';
  const n = k.boxes.length;
  k.placed(x, y, z, 1, () => {
    k.box(6.4, 0.5, 3.4, SNOW, 0, 0, 0);
    k.box(5.8, 0.3, 2.9, C, 0, 0.5, 0);
    for (const side of both) {
      k.off(0.66, 1.5, 0.66, B, -1.75, 0.8, side * 0.62);
      k.off(0.72, 1.5, 0.72, B, 1.1, 0.8, side * 0.66);
      k.deco(0.8, 0.28, 0.8, A, -1.7, 0.8, side * 0.62);
      k.deco(0.86, 0.28, 0.86, A, 1.15, 0.8, side * 0.66);
    }
    // From the rump up to the hump, which is flat enough to stand on, and down again to the head.
    k.box(1.3, 1.2, 1.5, A, -1.85, 2.1, 0);
    k.box(1.3, 1.6, 1.75, A, -0.7, 1.95, 0);
    k.box(1.2, 2.15, 2, A, 0.45, 1.8, 0);
    k.box(1.35, 2.7, 2.2, A, 1.5, 1.7, 0);
    k.off(1.5, 1.5, 2.36, C, 1.6, 1.45, 0);
    k.off(0.9, 0.5, 1.5, C, 1.7, 1, 0);
    k.off(1.05, 1.3, 1.25, B, 2.55, 1.6, 0);
    k.off(0.75, 0.7, 0.9, A, 3.2, 1.45, 0);
    k.deco(0.1, 0.22, 0.6, C, 3.56, 1.55, 0);
    k.deco(0.75, 0.42, 1.1, C, 2.6, 2.85, 0);
    k.off(0.5, 0.75, 0.6, C, 2.75, 0.95, 0);
    k.deco(0.3, 0.4, 0.34, C, 2.75, 0.62, 0);
    for (const side of both) {
      k.deco(0.34, 0.3, 0.6, C, 2.5, 2.45, side * 0.88);
      k.deco(0.28, 0.62, 0.26, C, 2.5, 2.5, side * 1.12);
      k.deco(0.2, 0.3, 0.2, WHITE, 2.55, 3.05, side * 1.04);
      k.deco(0.06, 0.2, 0.2, '#4c8bab', 3.09, 2.28, side * 0.45);
      k.deco(0.4, 0.14, 0.4, B, 2.25, 2.2, side * 0.8, { rx: side * 0.4 });
    }
    k.deco(0.16, 1.1, 0.16, B, -2.56, 1.9, 0.5, { rz: -0.22 });
    k.deco(0.28, 0.35, 0.28, C, -2.75, 1.6, 0.5);
    // Not a finished one.
    k.box(1.5, 0.75, 1.1, A, -3.6, 0, 1.4);
    k.deco(0.6, 0.35, 0.5, C, -3.2, 0, 2.3, { ry: 1 });
    for (let i = 0; i < 9; i++)
      k.deco(0.16 + (i % 3) * 0.1, 0.12, 0.2, i % 2 ? A : C, -2.6 + i * 0.62, 0, 2.05 + ((i * 7) % 4) * 0.24, {
        ry: i,
      });
    k.deco(0.1, 0.1, 0.9, PLANK, -3.7, 0.76, 1.3, { ry: 0.5 });
    k.deco(0.3, 0.26, 0.26, '#6d7480', -3.9, 0.72, 0.95, { ry: 0.5 });
    k.deco(0.7, 0.05, 0.12, '#8b909c', -3.2, 0.76, 1.6, { ry: -0.4 });
  });
  for (const b of k.boxes.slice(n)) {
    if (b.c === A || b.c === B || b.c === C) b.top = '#eef8fc';
  }
  k.ladder(x - 0.3, z - 2.5, ICE_TOP + 0.5, ICE_TOP + 3.3, 'n', PLANK);
}

function cocoa(k: Kit) {
  const [x, y, z] = COCOA;
  k.placed(x, y, z, 1, () => {
    for (const side of both) {
      k.off(3.6, 0.2, 0.2, TIMBER, 0, 0, side * 0.95);
      k.deco(0.5, 0.2, 0.2, TIMBER, 1.95, 0.12, side * 0.95, { rz: 0.5 });
      if (side < 0) {
        k.off(0.14, 2.3, 2.2, RED, -1.55, 0.2, 0);
        for (let i = 0; i < 3; i++) k.deco(0.15, 2.3, 0.3, CREAM, -1.555, 0.2, -0.75 + i * 0.75);
      }
    }
    // It is gone into by one end.
    k.off(0.14, 2.3, 0.6, RED, 1.55, 0.2, 0.8);
    k.off(0.14, 2.3, 0.34, CREAM, 1.55, 0.2, -0.93);
    k.off(0.14, 0.3, 2.2, RED, 1.55, 2.2, 0);
    k.box(3.2, 0.12, 2.2, PLANK, 0, 0.2, 0);
    k.off(3.2, 2.3, 0.14, RED, 0, 0.2, -1.05);
    k.off(3.2, 0.95, 0.14, CREAM, 0, 0.2, 1.05);
    k.off(3.4, 0.1, 0.62, PLANK, 0, 1.15, 1.15);
    k.off(3.7, 0.16, 3, SKY, 0, 2.5, 0.1);
    k.deco(3.2, 0.5, 0.12, NAVY, 0, 2.02, 1.12);
    word(k, 'COCOA', 0, 2.28, 1.2, 0.085, WHITE);
    for (let i = 0; i < 8; i++)
      k.deco(0.47, 0.3, 0.06, i % 2 ? RED : CREAM, -1.63 + i * 0.466, 2.3, 1.62, { breeze: [0.4, 0] });
    for (let i = 0; i < 4; i++) {
      const c = [TEAL, GOLD, PINK, SKY][i];
      k.deco(0.24, 0.26, 0.24, c, -1.1 + i * 0.5, 1.25, 1.2);
      k.deco(0.18, 0.06, 0.18, CREAM, -1.1 + i * 0.5, 1.48, 1.2);
    }
    k.deco(0.5, 0.5, 0.5, '#8b909c', 1.1, 1.25, 1.05);
    k.deco(0.12, 0.12, 0.12, INK, 1.1, 1.75, 1.05, { emit: 'smoke' });
    // The mug on the roof is what brings people. So is what floats in it.
    const mug = turned(
      k,
      0,
      2.66,
      0,
      [
        [0.95, 0.16, '#c23a30'],
        [1.05, 1.5, RED],
        [1.12, 0.16, CREAM],
      ],
      RED,
    );
    disc(k, 0, mug - 0.06, 0, 0.95, 0.1, '#6b4226', { deco: true });
    k.deco(1.62, 0.3, 2.13, CREAM, 0, 3.2, 0);
    k.deco(2.13, 0.3, 1.62, CREAM, 0, 3.2, 0);
    for (const [h, dy] of [
      [0.24, 3],
      [0.24, 3.9],
    ])
      k.off(0.6, h, 0.3, RED, 1.3, dy, 0);
    k.off(0.26, 1.1, 0.3, RED, 1.6, 3, 0);
    for (const [a, b, r] of [
      [-0.3, 0.25, 0.3],
      [0.32, 0.1, 0.9],
      [-0.05, -0.4, 0.1],
    ])
      k.deco(0.52, 0.42, 0.52, WHITE, a, mug - 0.06, b, { ry: r });
    k.deco(0.2, 0.05, 0.2, '#6b4226', 0.6, mug, -0.5, { emit: 'smoke' });
  });
  // Skis and a sledge left at the door.
  for (const side of both)
    k.deco(0.12, 1.9, 0.05, side > 0 ? GOLD : TEAL, x - 0.2 + side * 0.12, y, z + 2.25, { rz: side * 0.08, rx: -0.12 });
  k.box(0.7, 0.1, 1.6, PLANK, x + 2.4, y + 0.25, z + 2.6, { ry: 0.4, deco: true });
  for (const side of both) k.deco(0.08, 0.25, 1.7, RED, x + 2.4 + side * 0.3, y, z + 2.6 - side * 0.12, { ry: 0.4 });
}

/** Snow round the pool and the holes, and a ledge round the inside of each to climb out by. */
function edges(k: Kit) {
  const [x, z] = POOL;
  const n = k.boxes.length;
  for (const side of both) {
    k.deco(4.3, 0.1, 0.4, SNOW, x, ICE_TOP, z + side * 2.1);
    k.deco(0.4, 0.1, 4.3, SNOW, x + side * 2.1, ICE_TOP, z);
  }
  for (const [x0, z0, x1, z1] of HOLES) {
    for (const side of both) {
      k.box(x1 - x0, 0.75, 0.55, PALE, (x0 + x1) / 2, 7.95, side > 0 ? z1 - 0.275 : z0 + 0.275);
      k.box(0.55, 0.75, z1 - z0 - 1.1, PALE, side > 0 ? x1 - 0.275 : x0 + 0.275, 7.95, (z0 + z1) / 2);
    }
  }
  for (const [x0, z0, x1, z1] of HOLES.slice(1)) {
    for (const side of both) {
      k.deco(x1 - x0 + 0.2, 0.08, 0.24, SNOW, (x0 + x1) / 2, ICE_TOP, side > 0 ? z1 + 0.05 : z0 - 0.05);
      k.deco(0.24, 0.08, z1 - z0 + 0.2, SNOW, side > 0 ? x1 + 0.05 : x0 - 0.05, ICE_TOP, (z0 + z1) / 2);
    }
  }
  for (const b of k.boxes.slice(n)) b.top = SNOW;
}

/** The smaller holes each have a flag by them, and what came out of them. */
function fishingFlags(k: Kit) {
  for (const [x0, , , z1] of HOLES.slice(1)) {
    k.deco(0.07, 1.5, 0.07, TIMBER, x0 - 0.35, ICE_TOP, z1 + 0.35);
    k.deco(0.6, 0.36, 0.04, RED, x0 - 0.02, ICE_TOP + 1.1, z1 + 0.35, { breeze: 0.5 });
    k.deco(0.55, 0.45, 0.55, '#cfe9f5', x0 - 0.5, ICE_TOP, z1 + 1, { ry: 0.5 });
  }
}

/** A ladder, a deckchair, a parasol, slippers, and the sign. */
function poolside(k: Kit) {
  const [x, z] = POOL;
  for (const side of both) {
    k.deco(0.07, 1.4, 0.07, WHITE, x + 1.95, ICE_TOP - 0.55, z + side * 0.3);
    k.deco(0.45, 0.07, 0.07, WHITE, x + 2.12, ICE_TOP + 0.8, z + side * 0.3);
    k.deco(0.07, 0.8, 0.07, WHITE, x + 2.32, ICE_TOP, z + side * 0.3);
  }
  for (const d of [-0.4, -0.1]) k.deco(0.07, 0.06, 0.6, WHITE, x + 1.95, ICE_TOP + d, z);
  k.placed(x + 4, ICE_TOP, z + 2.6, 3, () => {
    for (const side of both) {
      rod(k, [side * 0.4, 0, 0.7], [side * 0.4, 1.15, -0.6], 0.07, PLANK);
      rod(k, [side * 0.4, 0, -0.6], [side * 0.4, 0.6, 0.6], 0.07, PLANK);
    }
    for (let i = 0; i < 5; i++) k.deco(0.15, 0.05, 1.5, i % 2 ? WHITE : RED, -0.3 + i * 0.15, 0.55, 0, { rx: 0.72 });
  });
  k.off(0.1, 2.5, 0.1, WHITE, x + 4.6, ICE_TOP, z + 1);
  for (const [w, y] of [
    [2.9, 2.3],
    [2, 2.5],
    [1, 2.7],
  ]) {
    k.deco(w, 0.16, w * 0.4, GOLD, x + 4.6, ICE_TOP + y, z + 1);
    k.deco(w * 0.4, 0.17, w, WHITE, x + 4.6, ICE_TOP + y, z + 1);
    k.deco(w * 0.75, 0.15, w * 0.75, GOLD, x + 4.6, ICE_TOP + y, z + 1);
  }
  for (const side of both) k.deco(0.18, 0.1, 0.36, PINK, x + 3.1, ICE_TOP, z + 0.8 + side * 0.14, { ry: 1.4 });
  k.off(0.12, 2, 0.12, TIMBER, x - 2.9, ICE_TOP, z + 2.9);
  k.deco(1.9, 0.95, 0.1, WHITE, x - 2.9, ICE_TOP + 1.25, z + 3);
  k.deco(2, 1.05, 0.06, RED, x - 2.9, ICE_TOP + 1.2, z + 2.97);
  word(k, 'NO', x - 2.9, ICE_TOP + 1.98, z + 3.07, 0.07, RED);
  word(k, 'SWIMMING', x - 2.9, ICE_TOP + 1.52, z + 3.07, 0.05, RED);
}

/** Where a square has been sawn out for whoever can't be told. */
function pool(k: Kit) {
  edges(k);
  fishingFlags(k);
  poolside(k);
}

/** The places round the rink with no heap. */
const WAYS_IN: ReadonlySet<number> = new Set([0, 4, 5, 7, 11, 12, 13, 15]);
/** How far out the edge of a round with square shoulders is, that way. */
const squareness = (c: number, s: number) => 1 / Math.pow(c * c * c * c + s * s * s * s, 0.25);

/** Which way a heap lies by its edge, that far round. */
function alongRink(c: number, s: number, q: number): Heap['way'] {
  if (Math.abs(s * q) > 0.97) return 'x';
  if (Math.abs(c * q) > 0.97) return 'z';
  return c * s > 0 ? 1 : -1;
}

/** A line skated round there, or as much of one as from one angle to another. */
function ring(k: Kit, x: number, z: number, r: number, from = 0, to = 6.6) {
  scratch(
    k,
    Array.from({ length: 22 }, (_, i) => {
      const a = from + ((to - from) * i) / 21;
      return [x + Math.cos(a) * r, z + Math.sin(a) * r] as const;
    }),
    '#e4f5fb',
  );
}

/** One of the three snowmen who hold up the scores. */
function judge(k: Kit, x: number, score: string, hat: string) {
  k.placed(x, ICE_TOP, Z - RZ - 1.4, 0, () => {
    const first = k.boxes.length;
    k.off(1.05, 0.85, 1.05, SNOW, 0, 0, 0);
    k.off(0.8, 0.68, 0.8, SNOW, 0, 0.8, 0);
    k.deco(0.6, 0.54, 0.6, SNOW, 0, 1.42, 0);
    for (const b of k.boxes.slice(first)) b.top = SNOW;
    k.deco(0.12, 0.12, 0.4, '#ff8a2e', 0, 1.62, 0.42);
    for (const side of both) {
      k.deco(0.09, 0.1, 0.04, INK, side * 0.14, 1.78, 0.31);
    }
    k.deco(0.84, 0.17, 0.84, hat, 0, 1.36, 0);
    k.deco(0.2, 0.55, 0.08, hat, 0.28, 0.9, 0.42);
    k.deco(0.72, 0.08, 0.72, INK, 0, 1.94, 0);
    k.deco(0.46, 0.4, 0.46, INK, 0, 1.98, 0);
    k.deco(0.48, 0.1, 0.48, hat, 0, 2.02, 0);
    rod(k, [0.36, 1.2, 0.1], [0.66, 1.75, 0.35], 0.07, TIMBER);
    k.deco(0.72, 0.72, 0.06, WHITE, 0.72, 1.7, 0.4);
    word(k, score, 0.72, 2.12, 0.45, 0.1, INK);
    rod(k, [-0.36, 1.2, 0.1], [-0.8, 1.05, 0.3], 0.07, TIMBER);
  });
}

/** What was swept off it lies round it in heaps, chest high, with ways in between. */
function sweptHeaps(k: Kit) {
  for (let i = 0; i < 16; i++) {
    if (WAYS_IN.has(i)) continue;
    const a = ((i + 0.5) * Math.PI) / 8;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const q = squareness(c, s);
    const x = X + c * q * (RX + 1.3);
    const z = Z + s * q * (RZ + 1.3);
    heap(k, x, z, { long: 2.7 + (i % 3) * 0.5, d: 1.25, h: 0.95 + (i % 4) * 0.16, way: alongRink(c, s, q) });
  }
}

/** Lights on poles all round, and across. */
function rinkLights(k: Kit) {
  const poles = Array.from({ length: 8 }, (_, i): P3 => {
    const a = (i * Math.PI) / 4 + 0.3;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const q = squareness(c, s);
    return [X + c * q * (RX + 2.4), ICE_TOP + 4.1, Z + s * q * (RZ + 2.4)];
  });
  poles.forEach((top, i) => {
    k.off(0.2, 4.2, 0.2, TIMBER, top[0], ICE_TOP, top[2]);
    for (let j = 0; j < 4; j++) k.deco(0.22, 0.24, 0.22, j % 2 ? RED : WHITE, top[0], ICE_TOP + 0.9 + j * 0.24, top[2]);
    k.deco(0.32, 0.12, 0.32, GOLD, top[0], ICE_TOP + 4.2, top[2]);
    bulbs(k, top, poles[(i + 1) % 8], 0.7, 1.05, [BULB, '#ff8f7a', '#8fe0ff', '#ffe08a']);
    if (i < 4) bulbs(k, top, poles[i + 4], 1.1, 1.3);
    if (i % 2)
      k.lamps.push({ x: top[0] * 0.8 + X * 0.2, y: ICE_TOP + 3.2, z: top[2] * 0.8 + Z * 0.2, i: 13, night: true });
  });
}

/** Rings and an eight, by the good ones, and a long line by one who couldn't turn. */
function skated(k: Kit) {
  ring(k, X - 4.6, Z, 2.9);
  ring(k, X + 1.2, Z, 2.9);
  ring(k, X, Z + 0.4, 5.2, 0.4, 5);
  ring(k, X + 7.4, Z - 1, 1.9);
  ring(k, X + 7.4, Z - 1, 1.5);
  ring(k, X - 4.2, Z, 2.6, 1, 5);
}

/** The music, on a table with a cloth. */
function music(k: Kit) {
  k.placed(BAND[0], BAND[1], BAND[2], 2, () => {
    k.off(1.3, 0.8, 1, NAVY, 0, 0, 0);
    k.deco(1.36, 0.1, 1.06, GOLD, 0, 0.72, 0);
    k.off(0.8, 0.34, 0.8, '#7a4a2c', 0, 0.82, 0);
    k.deco(0.66, 0.05, 0.66, INK, 0, 1.16, 0);
    k.deco(0.2, 0.06, 0.2, RED, 0, 1.17, 0);
    rod(k, [0.3, 1.16, -0.3], [0.1, 1.75, -0.35], 0.09, GOLD);
    for (const [r, d] of [
      [0.18, 0],
      [0.3, 0.16],
      [0.44, 0.32],
      [0.58, 0.46],
    ]) {
      k.deco(r * 1.5, r * 1.5, 0.18, GOLD, 0.05, 1.98 - r * 0.75 + d * 0.3, -0.3 + d);
      k.deco(r * 2, r * 0.84, 0.17, GOLD, 0.05, 1.98 - r * 0.42 + d * 0.3, -0.3 + d);
      k.deco(r * 0.84, r * 2, 0.17, GOLD, 0.05, 1.98 - r + d * 0.3, -0.3 + d);
    }
    k.deco(0.62, 0.62, 0.1, '#9a5f16', 0.05, 1.81, 0.22);
  });
}

/** The rink and all that is round it, with three snowmen to say how it was skated. */
function rink(k: Kit) {
  sweptHeaps(k);
  rinkLights(k);
  skated(k);
  music(k);
  judge(k, X - 3.4, '9', RED);
  judge(k, X - 1.2, '9', TEAL);
  judge(k, X + 1, '2', '#7a57b8');
}

/** Where the cold has run across it. */
function cracks(k: Kit, rnd: Chance) {
  for (const [x, z, a, n] of [
    [-128, -46, 0.5, 9],
    [-150, -30, 0.2, 8],
    [-100, 14, 2.6, 7],
    [-78, -40, 1.9, 8],
    [-50, 8, 3.6, 6],
    [-140, 18, 5.6, 8],
  ]) {
    let x0 = x;
    let z0 = z;
    let d = a;
    const pts: [number, number][] = [[x0, z0]];
    for (let i = 0; i < n; i++) {
      d += rnd(-0.6, 0.6);
      const l = rnd(1.8, 4.2);
      x0 += Math.cos(d) * l;
      z0 += Math.sin(d) * l;
      pts.push([x0, z0]);
      if (i % 3 === 1)
        scratch(
          k,
          [
            [x0, z0],
            [x0 + Math.cos(d + 1) * l * 0.7, z0 + Math.sin(d + 1) * l * 0.7],
          ],
          '#f6fcff',
          0.1,
        );
    }
    scratch(k, pts, '#f6fcff', 0.13);
  }
}

/** Drifts to get behind on the way across. */
function drifts(k: Kit) {
  for (const [x, z, w, way] of [
    [-95, -36, 4.4, 1],
    [-124, -44, 4, 'z'],
    [-141, -24, 4.6, -1],
    [-110, 12, 3.6, 'x'],
    [-151, -12, 4.2, 'z'],
    [-76, -27, 4.2, 1],
    [-52, 4, 3.4, -1],
    [-128, 1, 4, 1],
    [-96, 9, 3.8, 'x'],
    [-122, -12, 3.6, 'z'],
  ] as const)
    heap(k, x, z, { long: w, d: 1.7, h: 1.15, way });
}

/** A step up from the ice to each of the piers. */
function steps(k: Kit) {
  for (const [x, z, w, d] of [
    [-57.9, -17, 1.2, 2.4],
    [-85.4, -8, 2.4, 1.4],
    [-74, 5, 1.4, 2.4],
    [-83.9, -44, 1.4, 2.4],
  ]) {
    k.box(w, 0.6, d, SNOW, x, ICE_TOP, z);
    k.boxes[k.boxes.length - 1].top = SNOW;
  }
}

function build(k: Kit, ground: Ground) {
  const rnd = chance(1907);
  ice(k, ground);
  rink(k);
  bison(k);
  cocoa(k);
  pool(k);
  hut(k, -118, -31, 0, { c: TEAL, band: CREAM, stove: true });
  hut(k, -106.5, -43, 3, { c: RED, band: WHITE });
  hut(k, -132, -14, 1, { c: GOLD, band: TIMBER, stove: true });
  hut(k, -134, 12, 2, { c: SKY, band: CREAM });
  cracks(k, rnd);
  drifts(k);
  steps(k);
}

/** Which way round the rink, and how far from its middle, so many turns on. */
const lap = (u: number, r: number): [number, number, number] => {
  const a = u * Math.PI * 2;
  const x = Math.cos(a) * RX * r;
  const z = Math.sin(a) * RZ * r;
  return [X + x, Z + z, Math.atan2(Math.sin(a) * RX, -Math.cos(a) * RZ)];
};

/**
 * A penguin, feet at the rig, looking along -z. `flat` is 1 once it has given up on its feet, and `flap` how far its
 * wings are out.
 */
function penguin(r: Rig, flat: number, flap: number, lean: number, scarf: string, near: boolean) {
  r.push()
    .move(0, 0.05 + flat * 0.12, flat * 0.35)
    .rx(-flat * 1.45)
    .rz(lean)
    .up(0.46, 0.72, 0.42, INK, 0, 0.05, 0)
    .up(0.34, 0.6, 0.1, WHITE, 0, 0.08, -0.19)
    .up(0.36, 0.3, 0.36, INK, 0, 0.76, 0)
    .up(0.12, 0.08, 0.2, '#ff9a2e', 0, 0.84, -0.24)
    .up(0.42, 0.12, 0.42, scarf, 0, 0.7, 0);
  if (near) {
    for (const side of both)
      r.up(0.07, 0.08, 0.04, WHITE, side * 0.1, 0.93, -0.18).up(0.04, 0.05, 0.045, INK, side * 0.1, 0.94, -0.185);
    r.up(0.12, 0.34, 0.05, scarf, 0.14, 0.42, 0.22);
  }
  for (const side of both)
    r.push()
      .move(side * 0.23, 0.66, 0)
      .rz(side * (0.25 + flap))
      .up(0.07, 0.46, 0.22, INK, 0, -0.44, 0)
      .pop()
      .up(0.17, 0.08, 0.3, '#ff9a2e', side * 0.12, -0.03, -0.06)
      .up(0.04, 0.06, 0.36, '#c9ced6', side * 0.12, -0.08, -0.06);
  r.pop();
}

const SCARVES = [RED, TEAL, GOLD, PINK, SKY, '#7a57b8'];
export const frozen: State = {
  id: 'frozen',
  on: d => (d.season === 'winter' ? 3 : 0),
  at: [-100, ICE_TOP, -15],
  r: 82,
  build,
  floors: LAKE.map(([x0, z0, x1, z1]) => ({ x0, y0: 7.9, z0, x1, y1: ICE_TOP, z1, slick: 0.16 })),
  dries: q =>
    q.y > 9 &&
    q.y < 9.8 &&
    !q.flow &&
    LAKE.some(([x0, z0, x1, z1]) => q.x0 === x0 && q.z0 === z0 && q.x1 === x1 && q.z1 === z1),
  wets: HOLES.map(([x0, z0, x1, z1]) => ({ x0, z0, x1, z1, y: ICE_TOP - 0.05 })),
  finds: [
    [-118, ICE_TOP + 0.14, -31, ['hook', 'smoke', 'pad']],
    [-132, ICE_TOP + 0.14, -14, ['fins', 'tent', 'grenades']],
    [BISON[0], ICE_TOP + 4.4, BISON[2] + 1.5, ['sniper', 'boots', 'climbers'], 'up'],
    [COCOA[0], ICE_TOP + 0.32, COCOA[2], ['smock', 'bubbles', 'jets']],
  ],
  answers: [{ at: [BAND[0], BAND[1] + 1.5, BAND[2]], r: 1.2, sound: scrape, lasts: 2.4 }],
  hums: [{ at: [BAND[0], BAND[1] + 1.6, BAND[2]], every: [6.6, 6.6], far: 52, loud: 0.8, sound: waltz }],
  draw(r, t, since, [ex, , ez]) {
    const near = Math.hypot(ex - X, ez - Z) < 40;
    const hush = since(0) < 2.4;
    // Round and round, one in every few of them on its front, and each off its feet now and then.
    for (let i = 0; i < 9; i++) {
      const u = i / 9 + t * 0.028 * (1 + (i % 3) * 0.02);
      const wide = 0.62 + 0.24 * ((i * 0.618) % 1);
      const [x, z, yaw] = lap(u, wide);
      const slip = Math.max(0, Math.min(1, Math.sin(t * 0.31 + i * 2.1) * 6 - 4.6));
      r.push()
        .move(x, ICE_TOP + 0.08, z)
        .ry(yaw + Math.sin(t * 2.2 + i) * 0.22);
      penguin(
        r,
        slip,
        0.35 + 0.3 * Math.sin(t * 2.2 + i * 1.7) + slip * 0.7,
        Math.sin(t * 2.2 + i) * 0.14,
        SCARVES[i % 6],
        near,
      );
      r.pop();
    }
    // One in the middle that can really do it, till the music stops.
    r.push()
      .move(X - 1.8, ICE_TOP + 0.08, Z)
      .ry(hush ? 1 : t * 7);
    penguin(r, hush ? 1 : 0, hush ? 1.2 : 1.9, 0, GOLD, near);
    r.pop();
    // Whoever is in the pool comes up to see, and goes down again.
    const up = Math.max(0, Math.min(1, Math.sin(t * 0.7) * 3 + 1));
    r.push()
      .move(POOL[0] - 0.4, ICE_TOP - 0.5 - 1.05 * (1 - up), POOL[1])
      .ry(Math.sin(t * 0.45) * 1.2)
      .up(0.62, 0.8, 0.62, '#8b909c', 0, 0, 0)
      .up(0.5, 0.42, 0.5, '#9aa0ac', 0, 0.75, -0.06)
      .up(0.34, 0.2, 0.24, '#c9ced6', 0, 0.78, -0.34)
      .up(0.12, 0.09, 0.06, INK, 0, 0.92, -0.47)
      .up(0.68, 0.12, 0.6, PINK, 0, 1.1, -0.04)
      .up(0.1, 0.1, 0.05, INK, -0.14, 1.0, -0.32)
      .up(0.1, 0.1, 0.05, INK, 0.14, 1.0, -0.32)
      .pop();
    // The record goes round.
    r.push()
      .move(BAND[0], BAND[1] + 1.2, BAND[2])
      .ry(hush ? 0 : t * 5)
      .box(0.5, 0.02, 0.06, '#5a5f70', 0, 0.02, 0)
      .pop();
  },
};
