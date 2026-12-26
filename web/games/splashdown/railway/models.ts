// The train in boxes, each car about the middle of its bed with the engine's way along -z, as cars.ts has them. What
// never moves on a car is drawn once and carried along with it, and what does is drawn every frame.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Boxes, Light } from '../../../kit/three/boxes.ts';
import { word } from '../toys/craft.ts';
import { bear, cow } from '../wildlife/beasts.ts';
import type { Pose } from '../wildlife/bones.ts';
import { BELL, CARS, FLOOR, LOADS, ROOF, SEATS, SIDE, WHISTLE, type Kind } from './cars.ts';

const { cos, sin, PI } = Math;
const both = [-1, 1];
const INK = '#2a2d38';
const SOOT = '#383c48';
const STEEL = '#aeb6c2';
const STEEL2 = '#6e7684';
const BRASS = '#e3ae45';
const BRASS2 = '#b98429';
const CREAM = '#fbf0d8';
const WOOD = '#a86f41';
const WOOD2 = '#8f5b34';
const PLANK = '#c08a55';
const COAL = '#23252d';
const ROPE = '#d9bd84';
/** What gives its own light: a lamp, and a lamp far brighter than what it lights. */
export const GLOW: Light = [0.55, 0.5, 0.4, 0];
export const BRIGHT: Light = [0.95, 0.9, 0.72, 0];
const LAMP = '#ffe9ad';
const PANE = '#a9dcec';
/**
 * What each livery is painted: the engine, its darker parts, its lining and wheels, then the coach and its roof, the
 * freight car and the caboose.
 */
export type Livery = {
  body: string;
  dark: string;
  line: string;
  wheel: string;
  coach: string;
  coach2: string;
  roof: string;
  freight: string;
  freight2: string;
  caboose: string;
  caboose2: string;
};
export const LIVERY: readonly Livery[] = [
  {
    body: '#2f7a55',
    dark: '#235c41',
    line: '#f0c04a',
    wheel: '#d8402f',
    coach: '#a83a34',
    coach2: '#84292a',
    roof: '#5a6472',
    freight: '#b5583a',
    freight2: '#94432c',
    caboose: '#e04a35',
    caboose2: '#b03526',
  },
  {
    body: '#d5402f',
    dark: '#a52c22',
    line: '#ffd35c',
    wheel: '#f2c14b',
    coach: '#2f7a55',
    coach2: '#235c41',
    roof: '#f0e4c6',
    freight: '#e0a13c',
    freight2: '#bd7f27',
    caboose: '#2f6fc0',
    caboose2: '#235394',
  },
  {
    body: '#2f6fc4',
    dark: '#23539a',
    line: '#ff6a4a',
    wheel: '#e04a35',
    coach: '#f0b83e',
    coach2: '#d09425',
    roof: '#4c6b8f',
    freight: '#6d8f55',
    freight2: '#54733f',
    caboose: '#e8573a',
    caboose2: '#b83f28',
  },
  {
    body: '#3a3e4c',
    dark: '#2a2d38',
    line: '#f0c04a',
    wheel: '#e04a35',
    coach: '#6a3f7d',
    coach2: '#51305f',
    roof: '#e8d8b4',
    freight: '#4b8f8c',
    freight2: '#38716f',
    caboose: '#f0b83e',
    caboose2: '#d09425',
  },
  {
    body: '#17a096',
    dark: '#107a73',
    line: '#fff0c9',
    wheel: '#ff8a3c',
    coach: '#ff8a3c',
    coach2: '#d96a22',
    roof: '#f6ecd4',
    freight: '#cf5a86',
    freight2: '#a8416a',
    caboose: '#17a096',
    caboose2: '#107a73',
  },
  {
    body: '#7a4a9c',
    dark: '#5d3679',
    line: '#ffcf4a',
    wheel: '#ffcf4a',
    coach: '#fbf0d8',
    coach2: '#d94e3c',
    roof: '#7a4a9c',
    freight: '#3f86c9',
    freight2: '#2f689e',
    caboose: '#4fa05a',
    caboose2: '#3b7d45',
  },
];

/** Something round lying along the car, `R` from its middle to its edge, eight-sided. */
function tube(r: Rig, R: number, l: number, c: string, x: number, y: number, z: number) {
  const w = 2 * R * 0.924;
  const h = 2 * R * 0.383;
  for (let i = 0; i < 4; i++)
    r.push()
      .move(x, y, z)
      .rz((i * PI) / 4 + PI / 8)
      .box(w - i * 0.004, h, l - i * 0.004, c)
      .pop();
}
/** The same standing up, from y to `y + h`. */
function post(r: Rig, R: number, h: number, c: string, x: number, y: number, z: number) {
  const w = 2 * R * 0.924;
  const t = 2 * R * 0.383;
  for (let i = 0; i < 4; i++)
    r.push()
      .move(x, y + h / 2, z)
      .ry((i * PI) / 4 + PI / 8)
      .box(w, h - i * 0.004, t, c)
      .pop();
}
/** A word on a car's side, to be read from outside it. */
function sign(r: Rig, text: string, s: number, x: number, y: number, z: number, dot: number, c: string) {
  r.push()
    .move(s * x, y, z)
    .ry((s * PI) / 2);
  word(r, text.replaceAll('N', 'n'), 0, 0, 0, dot, c);
  r.pop();
}
/**
 * A wheel on its edge, its middle at the rig: a tyre, spokes that stand out from it and a hub. `side` is which way is
 * out.
 */
function wheel(r: Rig, R: number, spin: number, c: string, side: number, near: boolean, spokes = 4) {
  const w = 2 * R * 0.924;
  const t = 2 * R * 0.383;
  r.push().rx(-spin);
  for (let i = 0; i < (near ? 4 : 2); i++)
    r.push()
      .rx(near ? (i * PI) / 4 + PI / 8 : (i * PI) / 4)
      .box(0.13 - i * 0.004, near ? w : w * 0.82, near ? t : w * 0.82, STEEL2)
      .pop();
  if (near) {
    for (let i = 0; i < 4; i++)
      r.push()
        .rx((i * PI) / 4 + PI / 8)
        .box(0.06, w * 0.84, t * 0.86, INK, side * 0.052)
        .pop();
    for (let i = 0; i < spokes; i++)
      r.push()
        .rx((i * PI) / spokes)
        .box(0.05, w * 0.84, R * 0.17, c, side * 0.075)
        .pop();
  }
  r.box(0.1, R * 0.5, R * 0.5, c, side * 0.075).pop();
}
/** A lantern on a bracket, lit. */
function lantern(b: Boxes, x: number, y: number, z: number, c = BRASS, big = 1) {
  const r = b.rig;
  const l = b.light;
  r.box(0.2 * big, 0.06 * big, 0.2 * big, c, x, y + 0.14 * big, z).box(
    0.2 * big,
    0.05 * big,
    0.2 * big,
    c,
    x,
    y - 0.13 * big,
    z,
  );
  b.light = GLOW;
  r.box(0.14 * big, 0.22 * big, 0.14 * big, LAMP, x, y, z);
  b.light = l;
}
/** The iron under a car that isn't the engine: sills, trusses and what its wheels hang in. */
function under(r: Rig, half: number, c: string, bogies: readonly number[]) {
  for (const s of both) {
    r.box(0.18, 0.34, 2 * half, c, s * (SIDE - 0.12), 0.86, 0).box(
      0.05,
      0.05,
      2 * half,
      BRASS2,
      s * (SIDE - 0.01),
      1,
      0,
    );
    r.limb(s * 0.7, 0.72, -half + 1.2, s * 0.7, 0.46, -0.6, 0.06, INK)
      .limb(s * 0.7, 0.46, -0.6, s * 0.7, 0.46, 0.6, 0.06, INK)
      .limb(s * 0.7, 0.46, 0.6, s * 0.7, 0.72, half - 1.2, 0.06, INK);
    for (const z of bogies) {
      r.box(0.12, 0.18, 1.5, SOOT, s * 0.93, 0.66, z)
        .box(0.16, 0.24, 0.3, INK, s * 0.94, 0.6, z - 0.52)
        .box(0.16, 0.24, 0.3, INK, s * 0.94, 0.6, z + 0.52)
        .box(0.16, 0.3, 0.36, STEEL2, s * 0.95, 0.68, z);
    }
  }
  r.box(1.7, 0.2, 2 * half - 0.3, INK, 0, 0.84, 0);
  for (const e of both) {
    r.box(2 * SIDE - 0.1, 0.3, 0.14, c, 0, 0.86, e * (half - 0.07));
    r.box(0.18, 0.16, 0.5, SOOT, 0, 0.7, e * (half + 0.2)).box(0.3, 0.26, 0.16, STEEL2, 0, 0.7, e * (half + 0.42));
  }
}
/** Steps up at the ends of a car, and the plate over to the next. */
function steps(r: Rig, half: number, c: string, ends: readonly number[] = both) {
  for (const e of both) r.box(1.1, 0.06, 1.3, STEEL2, 0, FLOOR - 0.016, e * half);
  for (const e of ends) {
    for (const s of both) {
      const z = e * (half - 0.525);
      r.box(0.42, 0.07, 0.96, WOOD, s * 1.39, 0.515, z)
        .box(0.44, 0.05, 0.05, BRASS, s * 1.4, 0.54, z - 0.46)
        .box(0.05, 0.6, 0.06, c, s * 1.3, 0.8, z - 0.48)
        .box(0.05, 0.6, 0.06, c, s * 1.3, 0.8, z + 0.48);
    }
  }
}
/** Boards along a floor. */
function boards(r: Rig, z0: number, z1: number, W = SIDE, c = PLANK, c2 = '#b37d4a') {
  const n = Math.max(1, Math.round((z1 - z0) / 0.55));
  const d = (z1 - z0) / n;
  for (let i = 0; i < n; i++) r.box(2 * W - 0.03, 0.08, d - 0.02, i % 2 ? c : c2, 0, FLOOR - 0.04, z0 + (i + 0.5) * d);
  r.box(2 * W - 0.06, 0.3, z1 - z0 - 0.02, WOOD2, 0, FLOOR - 0.22, (z0 + z1) / 2);
}
/** Iron rungs up the outside of something. */
function rungs(r: Rig, x: number, z: number, y0: number, y1: number, out: 'x' | 'z', s: number) {
  const wide = 0.42;
  for (let y = y0; y < y1; y += 0.32)
    r.box(
      out === 'x' ? 0.05 : wide,
      0.045,
      out === 'x' ? wide : 0.05,
      STEEL,
      x + (out === 'x' ? s * 0.05 : 0),
      y,
      z + (out === 'z' ? s * 0.05 : 0),
    );
  for (const e of both)
    r.box(
      0.045,
      y1 - y0 + 0.2,
      0.045,
      STEEL,
      x + (out === 'x' ? s * 0.05 : (e * wide) / 2),
      (y0 + y1) / 2,
      z + (out === 'x' ? (e * wide) / 2 : s * 0.05),
    );
}
/** A rail round an end platform, with a way through in the middle and at the steps. */
function railing(r: Rig, z: number, e: number, c: string, shut = false) {
  for (const s of both) {
    r.box(SIDE - 0.55, 0.06, 0.07, BRASS, (s * (SIDE + 0.55)) / 2, FLOOR + 0.9, z).box(
      SIDE - 0.55,
      0.05,
      0.05,
      c,
      (s * (SIDE + 0.55)) / 2,
      FLOOR + 0.12,
      z,
    );
    for (let i = 0; i < 4; i++) r.box(0.04, 0.86, 0.04, c, s * (0.6 + i * 0.21), FLOOR + 0.46, z);
    r.box(0.07, 0.98, 0.07, BRASS, s * 0.56, FLOOR + 0.48, z);
  }
  if (shut) {
    r.box(1.1, 0.06, 0.07, BRASS, 0, FLOOR + 0.9, z);
    for (let i = -2; i <= 2; i++) r.box(0.04, 0.86, 0.04, c, i * 0.19, FLOOR + 0.46, z);
  } else {
    r.limb(-0.52, FLOOR + 0.78, z, 0, FLOOR + 0.6, z + e * 0.02, 0.035, ROPE).limb(
      0,
      FLOOR + 0.6,
      z + e * 0.02,
      0.1,
      FLOOR + 0.61,
      z,
      0.035,
      ROPE,
    );
  }
}

// ---- The engine
/** Where its driving wheels turn, how big they are, and how far off their middles the rods hold them. */
export const DRIVERS = [-1.35, -0.25, 0.85] as const;
export const BIG = 0.46;
export const CRANK = 0.19;
export const AXLE = 0.31 + BIG;
/** Its little wheels in front, and how big those and every other car's are. */
const PILOT = -2.48;
const SMALL = 0.3;
/** Where smoke comes out, and steam from the cylinders, and where its fire is. */
export const STACK = { x: 0, y: 4.05, z: -2.32 };
export const COCKS = { x: 1.15, y: 0.55, z: -2.55 };
export const FIREBOX = { x: 0, y: 1.72, z: 1.32 };
export const HEADLAMP = { x: 0, y: 2.86, z: -2.98 };
function engine(b: Boxes, l: Livery, n: number) {
  const r = b.rig;
  // What it all stands on, and the beam in front.
  for (const s of both) {
    r.box(0.14, 0.42, 6.1, INK, s * 0.52, 1, 0.05);
    r.box(0.54, 0.07, 4.25, l.body, s * 1.03, 1.215, -0.95)
      .box(0.05, 0.12, 4.25, l.line, s * 1.29, 1.2, -0.95)
      .box(0.5, 0.02, 4.1, SOOT, s * 1.02, 1.255, -0.95);
  }
  r.box(2.5, 0.36, 0.2, l.wheel, 0, 0.98, -3.05)
    .box(2.56, 0.05, 0.24, l.line, 0, 1.18, -3.05)
    .box(0.62, 0.34, 0.05, INK, 0, 1, -3.17);
  word(r.push().move(0, 1, -3.2).ry(PI), String(n), 0, 0, 0, 0.054, l.line);
  r.pop();
  // The cowcatcher, slats out to a point.
  for (let i = -5; i <= 5; i++) {
    const u = Math.abs(i) / 5;
    r.limb(i * 0.17, 0.78, -3.14, i * 0.215, 0.16, -4.2 + u * 0.72, 0.07, i % 2 ? l.wheel : l.line);
  }
  for (const s of both)
    r.limb(0, 0.14, -4.24, s * 1.12, 0.14, -3.46, 0.11, l.wheel).limb(
      s * 1.12,
      0.14,
      -3.46,
      s * 1.02,
      0.86,
      -3.12,
      0.09,
      l.wheel,
    );
  // Cylinders, with their chests over them.
  for (const s of both) {
    tube(r, 0.27, 0.86, l.body, s * 1.05, AXLE, -2.45);
    tube(r, 0.285, 0.07, BRASS, s * 1.05, AXLE, -2.9);
    tube(r, 0.285, 0.07, BRASS, s * 1.05, AXLE, -2.0);
    r.box(0.4, 0.2, 0.74, l.dark, s * 1.02, 1.1, -2.45);
    r.box(0.2, 0.05, 1.2, STEEL2, s * 1.03, AXLE + 0.13, -1.45).box(
      0.2,
      0.05,
      1.2,
      STEEL2,
      s * 1.03,
      AXLE - 0.13,
      -1.45,
    );
  }
  // The boiler and its bands, and the smokebox with its door.
  tube(r, 0.66, 1.06, INK, 0, 1.92, -2.45);
  tube(r, 0.63, 3.2, l.body, 0, 1.92, -0.35);
  for (const z of [-1.9, -0.95, 0.05, 1.05]) tube(r, 0.655, 0.07, BRASS, 0, 1.92, z);
  tube(r, 0.6, 0.06, SOOT, 0, 1.92, -3);
  tube(r, 0.42, 0.08, INK, 0, 1.92, -3.03);
  tube(r, 0.13, 0.1, BRASS, 0, 1.92, -3.07);
  for (let i = 0; i < 8; i++)
    r.box(0.07, 0.07, 0.05, STEEL, 0.52 * cos((i * PI) / 4), 1.92 + 0.52 * sin((i * PI) / 4), -3.04);
  r.limb(-0.42, 1.68, -3.07, 0.42, 2.16, -3.07, 0.05, STEEL);
  r.box(0.62, 0.7, 2.4, l.dark, 0, 1.2, -1.2);
  r.box(1.36, 0.95, 1.1, l.dark, 0, 1.3, 0.72);
  // The stack: narrow, out to a great diamond, and in again.
  post(r, 0.27, 0.75, INK, 0, 2.45, STACK.z);
  post(r, 0.32, 0.1, BRASS, 0, 2.52, STACK.z);
  for (const [R, y, h] of [
    [0.33, 3.14, 0.12],
    [0.43, 3.25, 0.12],
    [0.52, 3.36, 0.16],
    [0.45, 3.52, 0.12],
    [0.37, 3.64, 0.12],
    [0.3, 3.76, 0.18],
  ])
    post(r, R, h, INK, 0, y, STACK.z);
  post(r, 0.34, 0.07, BRASS, 0, 3.92, STACK.z);
  post(r, 0.22, 0.02, '#15161b', 0, 3.99, STACK.z);
  // The lamp on its shelf, with somebody's idea of the mountains painted on its sides.
  r.box(0.6, 0.06, 0.6, l.dark, 0, 2.58, -2.75)
    .box(0.5, 0.52, 0.46, l.wheel, 0, 2.87, -2.72)
    .box(0.56, 0.07, 0.52, BRASS, 0, 3.15, -2.72)
    .box(0.3, 0.1, 0.3, BRASS, 0, 3.22, -2.72)
    .box(0.56, 0.05, 0.52, BRASS, 0, 2.62, -2.72);
  tube(r, 0.24, 0.05, BRASS, 0, 2.87, -2.95);
  for (const s of both)
    r.box(0.02, 0.14, 0.34, '#7fc0df', s * 0.255, 2.95, -2.72)
      .box(0.02, 0.12, 0.34, '#5da35a', s * 0.256, 2.82, -2.72)
      .box(0.022, 0.1, 0.12, CREAM, s * 0.256, 2.9, -2.74);
  b.light = BRIGHT;
  tube(r, 0.19, 0.03, '#fff6d6', 0, 2.87, -2.975);
  b.light = [0, 0, 0, 1];
  // Sand in one dome and steam in the other, where the whistle stands, and a frame for the bell.
  post(r, 0.29, 0.34, l.body, 0, 2.5, -0.35);
  post(r, 0.31, 0.07, BRASS, 0, 2.52, -0.35);
  post(r, 0.22, 0.12, l.body, 0, 2.84, -0.35);
  post(r, 0.1, 0.09, BRASS, 0, 2.96, -0.35);
  post(r, 0.25, 0.3, BRASS, 0, 2.5, 0.45);
  post(r, 0.18, 0.1, BRASS, 0, 2.8, 0.45);
  for (const s of both)
    r.box(0.06, 0.7, 0.1, STEEL2, s * 0.27, 2.86, BELL.z).box(0.1, 0.06, 0.24, l.line, s * 0.27, 3.22, BELL.z);
  r.box(0.54, 0.07, 0.24, STEEL2, 0, 2.55, BELL.z);
  post(r, 0.05, 0.42, BRASS2, WHISTLE.x, 2.5, WHISTLE.z);
  post(r, 0.085, 0.24, BRASS, WHISTLE.x, 2.96, WHISTLE.z);
  post(r, 0.06, 0.05, STEEL, WHISTLE.x, 2.9, WHISTLE.z);
  // Pipes and a rail along it, a pump to one side and a flag at each corner.
  for (const s of both) {
    r.limb(s * 0.72, 2.3, -2.9, s * 0.72, 2.3, 1.15, 0.045, BRASS);
    for (const z of [-2.7, -1.4, -0.1, 1]) r.box(0.12, 0.05, 0.05, BRASS, s * 0.67, 2.3, z);
    r.limb(s * 0.6, 1.66, -2, s * 0.6, 1.6, 1.1, 0.06, STEEL2);
    r.up(0.035, 0.62, 0.035, STEEL, s * 1.14, 1.2, -3.05);
    for (let i = 0; i < 3; i++)
      r.box(
        0.02,
        0.2 - i * 0.02,
        0.13,
        i % 2 ? CREAM : l.line,
        s * (1.14 + i * 0.015),
        1.7 - i * 0.02,
        -2.96 + i * 0.12,
      );
  }
  post(r, 0.15, 0.4, l.dark, -0.94, 1.27, -0.75);
  post(r, 0.12, 0.3, STEEL2, -0.94, 1.67, -0.75);
  post(r, 0.165, 0.05, BRASS, -0.94, 1.64, -0.75);
  r.limb(-0.94, 1.95, -0.75, -0.62, 2.1, -0.75, 0.05, BRASS2);
  // The cab: its floor and panels, windows all round, and a roof that curves a little.
  r.box(2 * SIDE, 0.12, 2.2, l.dark, 0, 1.13, 2.2);
  for (let i = 0; i < 4; i++) r.box(2 * SIDE - 0.1, 0.05, 0.5, i % 2 ? PLANK : '#b37d4a', 0, 1.225, 1.45 + i * 0.53);
  r.box(1.1, 0.06, 0.62, STEEL2, 0, 1.22, 3.5);
  for (const s of both) {
    r.box(0.1, 0.9, 1.15, l.body, s * (SIDE - 0.05), 1.7, 1.775)
      .box(0.02, 0.06, 1, l.line, s * (SIDE + 0.005), 2.04, 1.775)
      .box(0.02, 0.06, 1, l.line, s * (SIDE + 0.005), 1.34, 1.775)
      .box(0.16, 0.06, 1.2, WOOD, s * (SIDE - 0.05), 2.18, 1.775);
    sign(r, String(n), s, SIDE + 0.012, 1.69, 1.775, 0.09, l.line);
    r.box(0.1, 1.2, 0.12, l.body, s * (SIDE - 0.05), 2.75, 1.26)
      .box(0.1, 2.1, 0.1, l.body, s * (SIDE - 0.05), 2.3, 3.25)
      .box(0.1, 0.16, 2.05, l.body, s * (SIDE - 0.05), 3.27, 2.25);
    r.box(0.56, 1.05, 0.12, l.body, s * 1.02, 1.775, 1.2)
      .box(0.56, 0.05, 0.05, l.line, s * 1.02, 2.32, 1.14)
      .box(0.05, 1, 0.08, l.body, s * 0.77, 2.8, 1.2);
    r.box(0.4, 0.07, 0.96, WOOD, s * 1.4, 0.565, 2.8)
      .box(0.05, 0.66, 0.06, INK, s * 1.32, 0.9, 2.34)
      .box(0.05, 0.66, 0.06, INK, s * 1.32, 0.9, 3.26);
    r.limb(s * 1.33, 1.3, 2.4, s * 1.33, 2.1, 2.4, 0.04, BRASS).limb(
      s * 1.33,
      1.3,
      3.24,
      s * 1.33,
      2.5,
      3.24,
      0.04,
      BRASS,
    );
    r.box(0.34, 0.08, 0.36, WOOD, s * 0.98, 1.75, 2.02).up(0.06, 0.46, 0.06, INK, s * 0.98, 1.25, 2.02);
  }
  r.box(1.48, 0.85, 0.16, l.body, 0, 2.95, 1.155).box(1.5, 1.32, 0.08, l.dark, 0, 1.9, 1.21);
  r.box(2 * SIDE + 0.34, 0.1, 2.64, l.wheel, 0, 3.4, 2.25)
    .box(2 * SIDE + 0.1, 0.08, 2.6, l.wheel, 0, 3.465, 2.25)
    .box(2 * SIDE + 0.38, 0.05, 0.08, l.line, 0, 3.39, 0.95)
    .box(2 * SIDE + 0.38, 0.05, 0.08, l.line, 0, 3.39, 3.56)
    .box(2.36, 0.04, 2.3, '#c9b48c', 0, 3.32, 2.25);
  // The end of the boiler in there, with its gauges, levers and taps, round the fire door.
  tube(r, 0.6, 0.1, INK, 0, 1.95, 1.3);
  for (const [x, y, R] of [
    [-0.3, 2.3, 0.1],
    [0.02, 2.4, 0.13],
    [0.32, 2.28, 0.1],
  ]) {
    tube(r, R, 0.05, BRASS, x, y, 1.37);
    tube(r, R * 0.75, 0.03, CREAM, x, y, 1.39);
    r.push()
      .move(x, y, 1.41)
      .rz(0.7 + x * 3)
      .box(0.02, R * 0.7, 0.01, '#d8402f', 0, R * 0.25)
      .pop();
  }
  r.limb(-0.45, 2.02, 1.35, -0.7, 2.12, 1.75, 0.05, '#d8402f')
    .limb(0.36, 1.98, 1.34, 0.62, 1.9, 1.72, 0.05, STEEL)
    .limb(0.55, 1.25, 1.6, 0.5, 2, 1.8, 0.06, STEEL)
    .limb(-0.22, 2.1, 1.35, -0.22, 2, 1.55, 0.05, BRASS);
  r.box(0.09, 0.09, 0.09, INK, 0.5, 2.03, 1.8);
  r.limb(-0.7, 3.26, 1.3, -0.35, 3.26, 2.6, 0.03, ROPE);
  // A shovel, and a kettle that is never off the boil.
  r.limb(1.05, 1.28, 2.95, 1.12, 2.2, 3.1, 0.045, WOOD);
  r.box(0.26, 0.34, 0.05, STEEL2, 1.03, 1.42, 2.93);
  r.box(0.36, 0.04, 0.3, STEEL2, -0.5, 2.52, 1.36)
    .box(0.2, 0.16, 0.2, '#3f86c9', -0.5, 2.62, 1.36)
    .box(0.08, 0.05, 0.1, '#3f86c9', -0.5, 2.68, 1.5);
}
/**
 * What turns, shakes and glows on it: `spin` is how far its driving wheels have turned, `bell` how far that swings, and
 * `fire` how high it burns, 0 to 1.
 */
export function engineLive(
  b: Boxes,
  l: Livery,
  spin: number,
  bell: number,
  fire: number,
  flicker: number,
  near: boolean,
) {
  const r = b.rig;
  const day = b.light;
  for (const s of both) {
    // A quarter turn on from the other side's, so that it can never stop where neither could start it.
    const a = spin + (s > 0 ? PI / 2 : 0);
    const py = AXLE + CRANK * cos(a);
    const dz = -CRANK * sin(a);
    const x = s * 0.97;
    for (const z of DRIVERS) {
      r.push().move(s * 0.77, AXLE, z);
      wheel(r, BIG, a, l.wheel, s, near, 5);
      if (near) {
        r.rx(-a)
          .box(0.05, 0.2, 0.52, l.wheel, s * 0.085, -0.24, 0)
          .box(0.16, 0.12, 0.12, STEEL, s * 0.13, CRANK, 0);
      }
      r.pop();
    }
    r.push().move(s * 0.74, 0.31 + SMALL, PILOT);
    wheel(r, SMALL, (spin * BIG) / SMALL, l.wheel, s, near);
    r.pop();
    // One rod along all three, and one from the crosshead, which slides to and fro.
    r.box(0.06, 0.11, DRIVERS[2] - DRIVERS[0] + 0.2, STEEL, x, py, dz + (DRIVERS[0] + DRIVERS[2]) / 2);
    for (const z of DRIVERS) r.box(0.08, 0.17, 0.17, near ? BRASS : STEEL, x, py, dz + z);
    const cross = DRIVERS[1] + dz - Math.sqrt(1.25 * 1.25 - (py - AXLE) ** 2);
    r.limb(s * 1.06, AXLE, cross, s * 1.06, py, DRIVERS[1] + dz, 0.09, STEEL);
    r.box(0.17, 0.2, 0.24, INK, s * 1.05, AXLE, cross);
    r.box(0.06, 0.06, Math.max(0.05, cross + 2), STEEL, s * 1.05, AXLE, (cross - 2) / 2);
    if (near) r.box(0.12, 0.13, 0.13, BRASS, s * 1.06, py, DRIVERS[1] + dz);
    if (near)
      r.limb(
        s * 1.09,
        AXLE + 0.22,
        -2.05,
        s * 1.08,
        AXLE + 0.06 + 0.08 * sin(a),
        DRIVERS[1] - 0.1 + 0.08 * cos(a),
        0.05,
        STEEL2,
      );
  }
  r.push()
    .move(BELL.x, BELL.y + 0.07, BELL.z)
    .rx(bell);
  post(r, 0.07, 0.08, BRASS2, 0, -0.06, 0);
  post(r, 0.13, 0.12, BRASS, 0, -0.17, 0);
  post(r, 0.18, 0.12, BRASS, 0, -0.29, 0);
  post(r, 0.22, 0.05, BRASS2, 0, -0.33, 0);
  r.push()
    .rx(-bell * 1.6)
    .box(0.05, 0.2, 0.05, INK, 0, -0.3, 0)
    .pop()
    .pop();
  // The fire door stands open a crack, or wide while there is steam to be made.
  if (fire > 0) {
    b.light = [0.5 + 0.35 * flicker * fire, 0.4 + 0.2 * flicker * fire, 0.2, 0];
    r.box(0.42, 0.3, 0.04, '#ff9a3c', FIREBOX.x, FIREBOX.y, FIREBOX.z + 0.035).box(
      0.26,
      0.16,
      0.05,
      '#ffd76a',
      FIREBOX.x,
      FIREBOX.y - 0.04,
      FIREBOX.z + 0.04,
    );
    b.light = day;
  } else {
    r.box(0.42, 0.3, 0.04, '#15161b', FIREBOX.x, FIREBOX.y, FIREBOX.z + 0.035);
  }
  for (const s of both)
    r.box(0.1 + 0.12 * (1 - fire), 0.36, 0.05, SOOT, s * (0.27 - 0.06 * (1 - fire)), FIREBOX.y, FIREBOX.z + 0.08);
}

function tender(b: Boxes, l: Livery) {
  const r = b.rig;
  under(r, 1.9, INK, [-0.95, 0.95]);
  r.box(1.1, 0.06, 1.2, STEEL2, 0, FLOOR - 0.03, -1.9).box(1.1, 0.06, 1.2, STEEL2, 0, FLOOR - 0.03, 2);
  r.box(2 * SIDE, 0.12, 3.8, l.dark, 0, FLOOR - 0.06, 0);
  r.box(2.46, 0.98, 3.06, l.body, 0, 1.59, 0.2);
  for (const s of both) {
    r.box(0.02, 0.05, 2.7, l.line, s * 1.24, 1.98, 0.2)
      .box(0.02, 0.05, 2.7, l.line, s * 1.24, 1.2, 0.2)
      .box(0.02, 0.82, 0.05, l.line, s * 1.24, 1.59, -1.13)
      .box(0.02, 0.82, 0.05, l.line, s * 1.24, 1.59, 1.53);
    sign(r, 'SPLASHDOWN', s, 1.25, 1.74, 0.2, 0.056, l.line);
    sign(r, 'ISLAND', s, 1.25, 1.38, 0.2, 0.062, l.line);
  }
  r.box(2.4, 0.05, 3, COAL, 0, 2.065, 0.2);
  for (const e of both)
    r.box(0.1, 0.17, 3.16, BRASS, e * 1.23, 2.1, 0.2).box(2.36, 0.17, 0.1, BRASS, 0, 2.1, 0.2 + e * 1.53);
  // Heaped with coal, big lumps at the bottom, and the way in for the water behind it.
  for (let i = 0; i < 46; i++) {
    const x = (((i * 0.618) % 1) - 0.5) * 2;
    const z = (((i * 0.382 + 0.1) % 1) - 0.5) * 2;
    const k = 0.3 + ((i * 0.27) % 0.24);
    const up = 0.2 * (1 - x * x) * (1 - z * z);
    r.push()
      .move(x * 1.02, 2.1 + up, -0.05 + z * 1.12)
      .ry(i * 1.7)
      .rx(((i * 0.9) % 0.6) - 0.3)
      .box(k, 0.2, k * 0.9, i % 6 === 0 ? '#4a4f5e' : i % 2 ? COAL : '#333744')
      .pop();
  }
  for (const s of both) {
    rungs(r, s * 0.95, -1.36, 1.25, 2, 'z', -1);
    rungs(r, s * 0.95, 1.77, 1.25, 2, 'z', 1);
  }
  post(r, 0.24, 0.12, l.body, 0, 2.08, 1.44);
  r.box(0.34, 0.03, 0.07, STEEL, 0, 2.21, 1.44);
}

// ---- What it pulls
/**
 * Walls of a car with windows in them, from `z0` to `z1` along both sides: a panel under them, a board over them and a
 * post at each of `posts`.
 */
function windowed(
  r: Rig,
  z0: number,
  z1: number,
  sill: number,
  head: number,
  posts: readonly number[],
  c: string,
  c2: string,
  line: string,
) {
  const mid = (z0 + z1) / 2;
  const l = z1 - z0;
  const top = ROOF - 0.1;
  for (const s of both) {
    const x = s * (SIDE - 0.06);
    r.box(0.12, sill - FLOOR + 0.2, l, c, x, (sill + FLOOR - 0.2) / 2, mid)
      .box(0.12, top - head, l, c, x, (top + head) / 2, mid)
      .box(0.18, 0.06, l, line, x, sill, mid)
      .box(0.02, 0.05, l - 0.1, line, s * (SIDE + 0.006), FLOOR + 0.03, mid);
    for (const z of posts) r.box(0.12, head - sill, 0.18, c, x, (head + sill) / 2, z);
    for (let i = 1; i < posts.length; i++) {
      const a = posts[i - 1];
      const b = posts[i];
      const w = b - a - 0.18;
      const m = (a + b) / 2;
      r.box(0.05, 0.05, w, WOOD2, x, head - 0.03, m).box(
        0.04,
        0.16,
        w,
        i % 3 ? CREAM : line,
        x - s * 0.05,
        head - 0.1,
        m,
      );
      r.box(0.02, sill - FLOOR - 0.24, w - 0.08, c2, s * (SIDE + 0.004), (sill + FLOOR) / 2 + 0.02, m);
    }
  }
}
/** A wall across a car with a doorway in it. */
function bulkhead(r: Rig, z: number, c: string, line: string, W = SIDE, door = 0.55) {
  for (const s of both) {
    const w = W - door;
    const x = (s * (W + door)) / 2;
    r.box(w, ROOF - 0.1 - FLOOR, 0.12, c, x, (ROOF - 0.1 + FLOOR) / 2, z).box(
      0.07,
      2.02,
      0.16,
      line,
      s * (door + 0.02),
      FLOOR + 1.01,
      z,
    );
    r.box(w * 0.6, 0.6, 0.14, PANE, x, FLOOR + 1.35, z).box(w * 0.6, 0.05, 0.16, line, x, FLOOR + 1.03, z);
  }
  r.box(2 * door, ROOF - 0.1 - FLOOR - 2.02, 0.12, c, 0, (ROOF - 0.1 + FLOOR + 2.02) / 2, z).box(
    2 * door + 0.1,
    0.06,
    0.16,
    line,
    0,
    FLOOR + 2.03,
    z,
  );
}
function coach(b: Boxes, l: Livery) {
  const r = b.rig;
  const posts = [-3.23, -2.1, -0.95, 0.2, 1.35, 2.5, 3.23];
  under(r, 4.4, l.coach2, [-3, 3]);
  steps(r, 4.4, l.coach2);
  boards(r, -4.4, 4.4);
  windowed(r, -3.32, 3.32, FLOOR + 0.85, FLOOR + 1.7, posts, l.coach, l.coach2, l.line);
  for (const e of both) {
    bulkhead(r, e * 3.32, l.coach, l.line);
    railing(r, e * 4.36, e, INK);
  }
  for (const s of both) {
    sign(r, 'SPLASHDOWN ISLAND', s, SIDE + 0.012, 3, 0, 0.05, l.line);
    for (const e of both) {
      r.box(0.07, 2.05, 0.07, BRASS, s * (SIDE - 0.05), FLOOR + 1.02, e * 4.32);
      r.limb(s * (SIDE + 0.03), FLOOR + 0.2, e * 3.42, s * (SIDE + 0.03), FLOOR + 1.1, e * 3.42, 0.04, BRASS);
    }
  }
  // The roof, open at one corner of each end for the ladder, with a second one down the middle that lets light in.
  r.box(2 * SIDE + 0.24, 0.1, 6.72, l.roof, 0, ROOF - 0.05, 0)
    .box(2 * SIDE + 0.3, 0.06, 6.72, l.line, 0, ROOF - 0.09, 0)
    .box(1.2, 0.16, 6.8, l.coach2, 0, ROOF + 0.08, 0)
    .box(1.3, 0.05, 6.9, l.roof, 0, ROOF + 0.185, 0);
  for (const s of both) {
    for (let i = 0; i < 9; i++) r.box(0.03, 0.1, 0.5, PANE, s * 0.605, ROOF + 0.09, (i - 4) * 0.72);
  }
  for (const e of both) {
    const w = SIDE + 0.57;
    const x = -e * (SIDE + 0.12 - w / 2);
    r.box(w, 0.1, 1.04, l.roof, x, ROOF - 0.05, e * 3.88).box(w, 0.12, 0.06, l.line, x, ROOF - 0.06, e * 4.4);
    rungs(r, e * 0.9, e * 3.38, FLOOR + 0.3, ROOF, 'z', e);
    post(r, 0.12, 0.26, SOOT, -e * 0.2, ROOF + 0.2, e * 1.9);
    post(r, 0.17, 0.05, SOOT, -e * 0.2, ROOF + 0.44, e * 1.9);
  }
  // Seats two by two, a luggage rack with somebody's hat box on it, and lamps.
  const plush = l.coach === '#a83a34' ? '#3f7f63' : '#b5383a';
  for (const s of both) {
    for (const z of SEATS) {
      r.box(0.68, 0.14, 0.48, plush, s * 0.84, FLOOR + 0.36, z + 0.24)
        .box(0.62, 0.3, 0.4, WOOD2, s * 0.84, FLOOR + 0.15, z + 0.24)
        .box(0.68, 0.6, 0.09, plush, s * 0.84, FLOOR + 0.68, z + 0.44)
        .box(0.72, 0.05, 0.12, BRASS, s * 0.84, FLOOR + 1, z + 0.44)
        .box(0.05, 0.22, 0.44, WOOD, s * 0.51, FLOOR + 0.52, z + 0.24);
    }
    r.box(0.34, 0.03, 6.2, BRASS2, s * 1.0, FLOOR + 1.78, 0);
    for (let i = 0; i < 4; i++)
      r.box(
        0.3,
        0.2 + ((i * 3 + (s > 0 ? 1 : 0)) % 3) * 0.04,
        0.42 + (i % 2) * 0.14,
        ['#8c5a3a', '#3f6f86', '#c9a24a', '#a8416a'][(i + (s > 0 ? 1 : 0)) % 4],
        s * 1,
        FLOOR + 1.91,
        -2.6 + i * 1.6 + s * 0.3,
      );
  }
  r.box(2 * SIDE - 0.3, 0.03, 6.5, CREAM, 0, ROOF - 0.12, 0);
  for (const z of [-2.2, 0, 2.2]) lantern(b, 0, ROOF - 0.23, z, BRASS, 0.62);
  r.box(0.8, 0.012, 6.5, l.coach2, 0, FLOOR + 0.004, 0);
  for (const e of both) lantern(b, e * 0.9, ROOF - 0.36, e * -3.5, BRASS, 0.9);
}
function wagon(b: Boxes, l: Livery, load: string) {
  const r = b.rig;
  const c = l.freight;
  under(r, 3.3, l.freight2, [-2.1, 2.1]);
  steps(r, 3.3, l.freight2);
  boards(r, -3.3, 3.3);
  for (const s of both) {
    for (let i = 0; i < 2; i++) r.box(0.1, 0.27, 4.5, i ? c : l.freight2, s * (SIDE - 0.05), FLOOR + 0.14 + i * 0.3, 0);
    r.box(0.14, 0.05, 4.5, l.line, s * (SIDE - 0.05), FLOOR + 0.6, 0);
    for (let i = 0; i < 5; i++) r.box(0.1, 0.78, 0.12, INK, s * (SIDE + 0.03), FLOOR + 0.24, -2.1 + i * 1.05);
    sign(r, 'SIRR', s, SIDE + 0.012, FLOOR + 0.3, 0.525, 0.05, CREAM);
    for (const e of both) {
      r.box(0.07, 0.95, 0.07, BRASS, s * (SIDE - 0.06), FLOOR + 0.47, e * 2.3).limb(
        s * (SIDE - 0.06),
        FLOOR + 0.9,
        e * 2.3,
        s * (SIDE - 0.06),
        FLOOR + 0.4,
        e * 3.2,
        0.04,
        BRASS,
      );
    }
  }
  LOAD[load]?.(b, l);
}
const straw = (r: Rig, x: number, y: number, z: number, w: number, h: number, d: number) => {
  r.box(w, h, d, '#e2bd55', x, y + h / 2, z).box(w * 0.86, h + 0.03, d * 0.9, '#d2a741', x, y + h / 2, z);
  for (const s of both) r.box(w + 0.03, h + 0.04, 0.05, '#a8703a', x, y + h / 2, z + s * d * 0.25);
  for (let i = 0; i < 8; i++)
    r.push()
      .move(x + sin(i * 2.4) * w * 0.45, y + h, z + cos(i * 2.4) * d * 0.45)
      .ry(i)
      .rz(0.5)
      .box(0.18, 0.02, 0.03, '#f0d684')
      .pop();
};
const log = (r: Rig, x: number, y: number, z: number, l: number, R: number) => {
  tube(r, R, l, '#7a4d2f', x, y, z);
  for (const e of both) {
    tube(r, R * 0.86, 0.02, '#e0b47c', x, y, z + e * (l / 2 + 0.005));
    tube(r, R * 0.4, 0.02, '#c08a55', x, y, z + e * (l / 2 + 0.012));
  }
};
const crate = (r: Rig, x: number, y: number, z: number, w: number, h: number, d: number, c = '#c99a5b', text = '') => {
  r.box(w, h, d, c, x, y + h / 2, z);
  for (const e of both) {
    for (const v of both)
      r.box(w + 0.05, 0.1, 0.1, WOOD2, x, y + h / 2 + v * (h / 2 - 0.05), z + e * (d / 2 - 0.02)).box(
        0.1,
        h + 0.02,
        0.1,
        WOOD2,
        x + v * (w / 2 - 0.02),
        y + h / 2,
        z + e * (d / 2 - 0.02),
      );
    if (text) {
      r.push().move(x, y + h * 0.72, z);
      sign(r, text, e, w / 2 + 0.03, 0, 0, 0.042, '#7a3b24');
      r.pop();
    }
    r.push()
      .move(x + e * (w / 2 + 0.01), y + h / 2, z)
      .rx(e * 0.75)
      .box(0.03, 0.09, Math.hypot(h, d) * 0.72, WOOD2)
      .pop();
  }
};
/** What lies on the wagon, where cars.ts LOADS says it is solid. */
const LOAD: Record<string, (b: Boxes, l: Livery) => void> = {
  hay(b) {
    const r = b.rig;
    const F = FLOOR;
    straw(r, -0.375, F, -1.15, 1.45, 0.75, 1.5);
    straw(r, 0.375, F, 1.25, 1.45, 0.75, 1.5);
    straw(r, -0.7, F + 0.75, -1.1, 0.8, 0.7, 0.8);
    r.limb(0.1, F + 0.75, 1.1, 0.5, F + 1.7, 0.9, 0.045, WOOD);
    for (let i = -1; i <= 1; i++) r.limb(0.46 + i * 0.09, F + 1.6, 0.92, 0.56 + i * 0.12, F + 1.95, 0.86, 0.03, STEEL);
    for (let i = 0; i < 26; i++)
      r.push()
        .move(sin(i * 2.4) * 1.1, F + 0.012, cos(i * 1.7) * 2.7)
        .ry(i)
        .box(0.3, 0.02, 0.05, i % 2 ? '#e2bd55' : '#f0d684')
        .pop();
  },
  logs(b) {
    const r = b.rig;
    const F = FLOOR;
    for (const [x, y] of [
      [-0.83, 0.27],
      [-0.36, 0.27],
      [-0.86, 0.79],
    ])
      log(r, x, F + y, 0.15 + x * 0.05, 3.62, 0.26);
    for (const z of [-1, 1.3]) {
      r.box(0.09, 0.8, 0.12, WOOD2, -0.05, F + 0.4, z + 0.12).box(0.09, 1.2, 0.12, WOOD2, -1.15, F + 0.6, z + 0.12);
      r.limb(-1.13, F + 0.8, z, -1, F + 1.07, z, 0.05, STEEL2)
        .limb(-1, F + 1.07, z, -0.7, F + 1.07, z, 0.05, STEEL2)
        .limb(-0.7, F + 1.07, z, -0.22, F + 0.56, z, 0.05, STEEL2)
        .limb(-0.22, F + 0.56, z, -0.06, F + 0.32, z, 0.05, STEEL2);
    }
    r.box(0.34, 0.05, 0.12, STEEL, -0.35, F + 0.58, 0.2).limb(
      -0.35,
      F + 0.58,
      0.2,
      0.3,
      F + 0.86,
      0.35,
      0.05,
      '#c8553d',
    );
  },
  crates(b) {
    const r = b.rig;
    const F = FLOOR;
    crate(r, -0.525, F, -1.375, 1.05, 1, 1.05, '#c99a5b', 'WATER');
    crate(r, 0.6, F, 1.1, 1, 1, 1, '#b98550', 'WATER');
    crate(r, -0.7, F, 1.25, 0.7, 0.7, 0.7, '#d8ab6b');
    r.box(0.5, 0.05, 0.5, '#e2483d', 0.6, F + 1.02, 1.1)
      .box(0.2, 0.2, 0.2, '#e2483d', -0.8, F + 1.1, -1.5)
      .box(0.2, 0.2, 0.2, '#2f7de0', -0.5, F + 1.1, -1.2)
      .box(0.2, 0.2, 0.2, '#ffcf3f', -0.75, F + 1.1, -1.12);
  },
  circus(b) {
    const r = b.rig;
    const F = FLOOR;
    const RED = '#d8402f';
    const GOLD = '#ffcf4a';
    r.box(2.05, 0.28, 3.24, RED, 0, F + 0.42, 0)
      .box(2.1, 0.06, 3.3, GOLD, 0, F + 0.57, 0)
      .box(2.12, 0.18, 3.32, RED, 0, F + 2, 0)
      .box(2.18, 0.06, 3.38, GOLD, 0, F + 1.92, 0)
      .box(1.6, 0.16, 2.8, '#fbf0d8', 0, F + 2.17, 0)
      .box(1, 0.14, 2.2, RED, 0, F + 2.32, 0);
    for (const s of both) {
      for (let i = 0; i < 13; i++) r.box(0.045, 1.34, 0.045, i % 6 ? STEEL : GOLD, s * 0.97, F + 1.24, -1.5 + i * 0.25);
      for (let i = 0; i < 8; i++) r.box(0.045, 1.34, 0.045, STEEL, -0.85 + i * 0.243, F + 1.24, s * 1.56);
      for (const e of both) {
        r.box(0.14, 1.4, 0.14, GOLD, s * 0.97, F + 1.24, e * 1.54);
        r.push().move(s * 1.02, F + 0.34, e * 1.05);
        for (let i = 0; i < 4; i++)
          r.push()
            .rx((i * PI) / 4)
            .box(0.08, 0.66, 0.09, i % 2 ? GOLD : RED)
            .pop();
        tube2(r, 0.34, GOLD);
        r.pop();
      }
      for (let i = 0; i < 11; i++) r.box(0.03, 0.16, 0.28, i % 2 ? CREAM : RED, s * 1.09, F + 1.86, -1.5 + i * 0.3);
      sign(r, 'BRUTUS', s, 1.035, F + 0.42, 0, 0.038, GOLD);
    }
    r.box(1.7, 0.05, 2.9, '#e2bd55', 0, F + 0.6, 0);
  },
  boat(b) {
    const r = b.rig;
    const F = FLOOR;
    const HULL = '#c0703a';
    for (const z of [-1.1, 1.2])
      r.box(1.9, 0.28, 0.16, WOOD2, 0, F + 0.14, z)
        .box(0.2, 0.34, 0.18, WOOD2, -0.75, F + 0.36, z)
        .box(0.2, 0.34, 0.18, WOOD2, 0.75, F + 0.36, z);
    // Planks from each rib to the next, three deep, round in the belly and drawn in at the bow.
    const ribs: readonly (readonly [z: number, w: number])[] = [
      [-1.98, 0.04],
      [-1.62, 0.36],
      [-1.1, 0.6],
      [-0.4, 0.76],
      [0.5, 0.82],
      [1.4, 0.78],
      [2, 0.7],
    ];
    for (let i = 1; i < ribs.length; i++) {
      for (const s of both) {
        for (const [k, y, h, lean, c] of [
          [1, 0.8, 0.34, 0.12, HULL],
          [0.86, 0.52, 0.3, 0.45, CREAM],
          [0.52, 0.36, 0.42, 1.2, '#e8dcbc'],
        ] as const) {
          const [z0, w0] = ribs[i - 1];
          const [z1, w1] = ribs[i];
          const dx = (w1 - w0) * k;
          const dz = z1 - z0;
          r.push()
            .move(((s * (w0 + w1)) / 2) * k, F + y, (z0 + z1) / 2)
            .ry(s * Math.atan2(dx, dz))
            .rz(-s * lean)
            .box(0.08, h, Math.hypot(dx, dz) + 0.05, c);
          if (c === HULL) r.box(0.14, 0.07, Math.hypot(dx, dz) + 0.06, '#2f7a55', 0, 0.18, 0);
          r.pop();
        }
      }
    }
    r.box(0.3, 0.1, 3.4, WOOD2, 0, F + 0.3, 0.2);
    r.box(0.12, 0.78, 0.14, WOOD2, 0, F + 0.72, -2.02)
      .box(1.36, 0.44, 0.1, HULL, 0, F + 0.8, 2)
      .box(0.9, 0.24, 0.1, CREAM, 0, F + 0.48, 2);
    for (const z of [-0.6, 0.5, 1.4]) r.box(1.5, 0.06, 0.3, PLANK, 0, F + 0.86, z);
    word(r.push().move(0, F + 0.78, 2.06), 'DUCKY', 0, 0, 0, 0.055, CREAM);
    r.pop();
    for (const s of both)
      r.limb(s * 0.35, F + 1, -1.2, s * 0.5, F + 1.02, 1.6, 0.05, '#e0b47c').box(
        0.16,
        0.03,
        0.5,
        '#e2483d',
        s * 0.5,
        F + 1.03,
        1.7,
      );
    r.limb(0.9, F + 0.1, -0.2, -0.9, F + 1.06, -0.2, 0.04, ROPE).limb(
      -0.9,
      F + 0.1,
      0.4,
      0.9,
      F + 1.06,
      0.4,
      0.04,
      ROPE,
    );
  },
  piano(b) {
    const r = b.rig;
    const F = FLOOR;
    const BLACK = '#33272b';
    r.box(1.25, 0.14, 1.7, WOOD2, -0.425, F + 0.07, -0.35)
      .box(0.62, 0.92, 1.6, BLACK, -0.72, F + 0.58, -0.35)
      .box(0.68, 0.06, 1.7, '#4b3a3f', -0.72, F + 1.04, -0.35)
      .box(0.5, 0.12, 1.6, BLACK, -0.18, F + 0.62, -0.35)
      .box(0.34, 0.04, 1.44, '#fffaf0', -0.13, F + 0.7, -0.35);
    for (let i = 0; i < 14; i++) {
      if (i % 7 !== 2 && i % 7 !== 6) r.box(0.2, 0.05, 0.055, '#1c1c22', -0.2, F + 0.72, -1.02 + i * 0.103);
    }
    for (const s of both)
      r.box(0.08, 0.52, 0.08, BLACK, 0.02, F + 0.33, -0.35 + s * 0.72).box(
        0.5,
        0.26,
        0.05,
        BLACK,
        -0.18,
        F + 0.72,
        -0.35 + s * 0.79,
      );
    r.box(0.02, 0.3, 0.6, '#fbf3df', -0.4, F + 0.88, -0.35)
      .box(0.03, 0.02, 0.5, BRASS, -0.38, F + 0.75, -0.35)
      .box(0.05, 0.1, 0.05, BRASS, -0.36, F + 0.9, -1)
      .box(0.05, 0.1, 0.05, BRASS, -0.36, F + 0.9, 0.3);
    r.box(0.44, 0.1, 0.44, '#a8332c', 0.7, F + 0.46, -0.35)
      .up(0.1, 0.42, 0.1, BLACK, 0.7, F, -0.35)
      .box(0.4, 0.06, 0.4, BLACK, 0.7, F + 0.03, -0.35);
    r.limb(-1.1, F + 0.02, 0.5, 0.25, F + 1.1, 0.42, 0.04, ROPE);
    crate(r, 0.75, F, 1.6, 0.5, 0.42, 0.6);
  },
  cow(b) {
    const r = b.rig;
    const F = FLOOR;
    for (let i = 0; i < 30; i++)
      r.push()
        .move(sin(i * 2.4) * 1.05, F + 0.015, cos(i * 1.7) * 2)
        .ry(i)
        .box(0.4, 0.02, 0.07, i % 2 ? '#e2bd55' : '#f0d684')
        .pop();
    for (const e of both) {
      for (let i = 0; i < 2; i++) r.box(2.3, 0.09, 0.07, WOOD, 0, F + 0.55 + i * 0.35, e * 2.22);
    }
    r.box(0.5, 0.34, 0.36, STEEL2, 0.85, F + 0.17, -1.85).box(0.42, 0.04, 0.28, '#6ec4e8', 0.85, F + 0.33, -1.85);
  },
};
/** A flat ring for a wheel, its middle at the rig. */
function tube2(r: Rig, R: number, c: string) {
  for (let i = 0; i < 8; i++)
    r.push()
      .rx((i * PI) / 4)
      .box(0.1, 0.07, R * 0.8, c, 0, R - 0.04, 0)
      .pop();
}

function freight(b: Boxes, l: Livery, n: number) {
  const r = b.rig;
  const c = l.freight;
  const c2 = l.freight2;
  const H = ROOF - 0.1;
  under(r, 3.3, c2, [-2.1, 2.1]);
  steps(r, 3.3, c2);
  boards(r, -3.3, 3.3);
  for (const s of both) {
    for (const e of both) {
      for (let i = 0; i < 6; i++) {
        const z = e * (0.85 + (i + 0.5) * 0.398);
        r.box(0.1, H - 0.8, 0.385, i % 2 ? c : c2, s * (SIDE - 0.05), (H + 0.8) / 2, z);
      }
    }
    r.box(0.1, H - FLOOR - 2.05, 1.7, c2, s * (SIDE - 0.05), (H + FLOOR + 2.05) / 2, 0)
      .box(0.09, 0.1, 5, INK, s * (SIDE + 0.03), FLOOR + 2.08, 0.75)
      .box(0.08, 0.08, 5, INK, s * (SIDE + 0.03), FLOOR - 0.02, 0.75);
    // The door stands back along its rail, with a lamp by it.
    r.box(0.08, 2, 1.66, l.line, s * (SIDE + 0.08), FLOOR + 1.02, 1.72)
      .box(0.1, 0.12, 1.6, c2, s * (SIDE + 0.09), FLOOR + 0.12, 1.72)
      .box(0.1, 0.12, 1.6, c2, s * (SIDE + 0.09), FLOOR + 1.9, 1.72);
    r.push()
      .move(s * (SIDE + 0.09), FLOOR + 1.02, 1.72)
      .rx(s * 0.83)
      .box(0.1, 0.12, 2.3, c2)
      .pop();
    r.box(0.12, 0.3, 0.06, STEEL, s * (SIDE + 0.13), FLOOR + 1.1, 1);
    for (const z of [-0.86, 0.86]) r.box(0.13, 2.1, 0.1, INK, s * (SIDE - 0.05), FLOOR + 1.05, z);
    sign(r, 'SIRR', s, SIDE + 0.012, 2.55, -1.72, 0.092, CREAM);
    sign(r, String(((n * 37) % 900) + 100), s, SIDE + 0.012, 1.9, -1.72, 0.07, CREAM);
    for (const e of both) rungs(r, s * SIDE, e * 2.75, 0.75, ROOF, 'x', s);
  }
  for (const e of both) {
    bulkhead(r, e * 3.24, c, l.line);
    r.box(0.07, 0.07, 0.4, BRASS, e * 0.9, ROOF + 0.05, e * 3.2);
  }
  r.box(2 * SIDE + 0.06, 0.1, 6.72, l.roof, 0, ROOF - 0.05, 0);
  for (let i = 0; i < 12; i++) r.box(2 * SIDE + 0.1, 0.02, 0.06, c2, 0, ROOF + 0.005, -3.08 + i * 0.56);
  for (let i = 0; i < 9; i++) r.box(0.6, 0.05, 0.7, i % 2 ? PLANK : '#b37d4a', 0, ROOF + 0.035, -2.96 + i * 0.74);
  // Inside: posts, somebody's packing, and a lantern that swings from a hook.
  for (const s of both) {
    for (const z of [-2.2, -1.2, 1.2, 2.2]) r.box(0.06, H - FLOOR, 0.1, WOOD2, s * (SIDE - 0.13), (H + FLOOR) / 2, z);
    for (const y of [0.7, 1.4]) {
      for (const e of both) r.box(0.03, 0.12, 2.3, PLANK, s * (SIDE - 0.15), FLOOR + y, e * 2.02);
    }
  }
  lantern(b, 0, H - 0.17, 0.05, BRASS, 0.7);
  r.box(2.3, 0.02, 6.4, WOOD2, 0, H - 0.01, 0);
}
function caboose(b: Boxes, l: Livery, n: number) {
  const r = b.rig;
  const c = l.caboose;
  const c2 = l.caboose2;
  under(r, 3, c2, [-1.8, 1.8]);
  steps(r, 3, c2);
  boards(r, -3, 3);
  windowed(r, -2.94, 1.92, FLOOR + 0.9, FLOOR + 1.6, [-2.85, -1.9, -1.1, 0.1, 0.9, 1.83], c, c2, l.line);
  bulkhead(r, -2.94, c, l.line);
  bulkhead(r, 1.92, c, l.line);
  railing(r, 2.96, 1, INK, true);
  for (const s of both) {
    r.box(0.05, 0.7, 0.62, c, s * (SIDE - 0.05), FLOOR + 1.25, -1.5).box(
      0.05,
      0.7,
      1,
      c,
      s * (SIDE - 0.05),
      FLOOR + 1.25,
      -0.5,
    );
    sign(r, 'SIRR', s, SIDE + 0.012, FLOOR + 1.26, -0.5, 0.06, CREAM);
    r.box(0.07, 2.05, 0.07, BRASS, s * (SIDE - 0.05), FLOOR + 1.02, 2.93);
  }
  r.box(2 * SIDE + 0.24, 0.1, 5.02, l.roof, 0, ROOF - 0.05, -0.55).box(
    2 * SIDE + 0.3,
    0.06,
    5.02,
    l.line,
    0,
    ROOF - 0.09,
    -0.55,
  );
  {
    const w = SIDE + 0.57;
    r.box(w, 0.1, 1.1, l.roof, -(SIDE + 0.12 - w / 2), ROOF - 0.05, 2.51).box(
      w,
      0.12,
      0.06,
      l.line,
      -(SIDE + 0.12 - w / 2),
      ROOF - 0.06,
      3.05,
    );
  }
  // The lookout on top, with windows all round.
  const mid = -0.5;
  r.box(1.56, 0.3, 1.7, c, 0, ROOF + 0.15, mid)
    .box(1.72, 0.09, 1.9, l.roof, 0, ROOF + 0.82, mid)
    .box(1.6, 0.06, 1.74, l.line, 0, ROOF + 0.31, mid)
    .box(1.5, 0.4, 1.64, '#6b8590', 0, ROOF + 0.55, mid);
  for (const s of both) {
    for (const e of both) r.box(0.1, 0.5, 0.1, c, s * 0.73, ROOF + 0.55, mid + e * 0.8);
  }
  for (const s of both) {
    r.box(0.09, 0.46, 0.09, c, s * 0.74, ROOF + 0.54, mid).box(0.09, 0.46, 0.09, c, 0, ROOF + 0.54, mid + s * 0.81);
  }
  for (const s of both) sign(r, String(n), s, 0.8, ROOF + 0.16, mid, 0.036, CREAM);
  rungs(r, 0.9, 1.98, FLOOR + 0.3, ROOF, 'z', 1);
  // Someone lives in here: a stove with its pipe, a bunk, a table and a pot of coffee.
  post(r, 0.24, 0.62, INK, -0.92, FLOOR + 0.06, -2.45);
  post(r, 0.27, 0.05, SOOT, -0.92, FLOOR + 0.68, -2.45);
  post(r, 0.07, 2.1, SOOT, -0.92, FLOOR + 0.7, -2.45);
  post(r, 0.16, 0.05, SOOT, -0.92, ROOF + 0.55, -2.45);
  r.box(0.16, 0.16, 0.16, '#3f86c9', -0.92, FLOOR + 0.8, -2.45);
  b.light = GLOW;
  r.box(0.16, 0.1, 0.03, '#ff9a3c', -0.92, FLOOR + 0.3, -2.2);
  b.light = [0, 0, 0, 1];
  r.box(0.56, 0.3, 1.8, WOOD2, 0.9, FLOOR + 0.15, 0)
    .box(0.54, 0.14, 1.78, '#3f7f63', 0.9, FLOOR + 0.36, 0)
    .box(0.5, 0.12, 0.36, CREAM, 0.9, FLOOR + 0.48, -0.66)
    .box(0.55, 0.05, 0.7, '#e2483d', 0.9, FLOOR + 0.45, 0.45);
  lantern(b, -0.4, ROOF - 0.34, -0.6);
  // Red lamps at the very back, to be seen from behind.
  for (const s of both) {
    r.box(0.2, 0.28, 0.2, INK, s * 1.34, ROOF - 0.42, 2.02).box(0.1, 0.06, 0.1, BRASS, s * 1.34, ROOF - 0.25, 2.02);
    b.light = BRIGHT;
    r.box(0.12, 0.16, 0.05, '#ff4a36', s * 1.34, ROOF - 0.43, 2.13).box(
      0.05,
      0.16,
      0.12,
      '#6dff9a',
      s * 1.45,
      ROOF - 0.43,
      2.02,
    );
    b.light = [0, 0, 0, 1];
  }
}
/** The wheels of a car that isn't the engine. */
const BOGIES: Record<Kind, readonly number[]> = {
  engine: [],
  tender: [-0.95, 0.95],
  coach: [-3, 3],
  wagon: [-2.1, 2.1],
  freight: [-2.1, 2.1],
  caboose: [-1.8, 1.8],
};
export function wheels(b: Boxes, kind: Kind, spin: number, near: boolean) {
  const r = b.rig;
  for (const z of BOGIES[kind]) {
    for (const e of both) {
      for (const s of both) {
        r.push().move(s * 0.75, 0.31 + SMALL, z + e * 0.45);
        wheel(r, SMALL, (spin * BIG) / SMALL, INK, s, near, 3);
        r.pop();
      }
      if (near) r.box(1.4, 0.08, 0.08, STEEL2, 0, 0.31 + SMALL, z + e * 0.45);
    }
  }
}

/** All of a car that never moves on it. */
export function car(b: Boxes, i: number, livery: number, load: number, n: number) {
  const l = LIVERY[livery % LIVERY.length];
  const { kind } = CARS[i];
  b.rig.reset();
  b.light = [0, 0, 0, 1];
  if (kind === 'engine') engine(b, l, n);
  else if (kind === 'tender') tender(b, l);
  else if (kind === 'coach') coach(b, l);
  else if (kind === 'wagon') wagon(b, l, LOADS[load].is);
  else if (kind === 'freight') freight(b, l, n);
  else caboose(b, l, n);
}

// ---- Beside the line
/** How long a gate's arm is. */
export const ARM = 3.4;
/**
 * One gate at a level crossing, its foot at the rig and its arm out along x once it is `down`, 0 to 1. `lit` is which
 * of its two lamps shines, 3 for both, or 0.
 */
export function gate(b: Boxes, down: number, lit: number, bell: number, near: boolean) {
  const r = b.rig;
  const day = b.light;
  r.up(0.62, 0.24, 0.62, '#a29c90').up(0.2, 3.1, 0.2, CREAM);
  for (let i = 0; i < 3; i++) r.up(0.215, 0.3, 0.215, '#d8402f', 0, 0.5 + i * 0.6, 0);
  r.box(0.4, 0.44, 0.34, INK, 0, 1.12, 0);
  // Two boards crossed, two red lamps under them, and a bell on top.
  for (const s of both) {
    r.push()
      .move(0, 2.62, s * 0.13)
      .rz(s * 0.62)
      .box(1.5, 0.2, 0.04, CREAM)
      .box(1.4, 0.05, 0.05, '#d8402f', 0, 0.075)
      .box(1.4, 0.05, 0.05, '#d8402f', 0, -0.075)
      .pop();
    r.push()
      .move(0, 2.62, s * 0.15)
      .rz(-s * 0.62)
      .box(1.5, 0.2, 0.04, CREAM)
      .pop();
  }
  r.box(1.1, 0.08, 0.08, INK, 0, 2.1, 0);
  for (const s of both) {
    r.box(0.36, 0.36, 0.14, INK, s * 0.42, 2.1, 0).box(0.42, 0.06, 0.34, INK, s * 0.42, 2.3, 0);
    const on = lit === 3 || lit === (s < 0 ? 1 : 2);
    if (on) b.light = BRIGHT;
    r.box(0.24, 0.24, 0.17, on ? '#ff3b28' : '#6d2420', s * 0.42, 2.1, 0);
    b.light = day;
  }
  r.push().move(0, 3.14, 0).rz(bell);
  post(r, 0.17, 0.16, BRASS, 0, 0, 0);
  post(r, 0.1, 0.07, BRASS2, 0, 0.16, 0);
  r.pop();
  r.push()
    .move(0, 1.12, 0.24)
    .rz((1 - down) * 1.42);
  r.box(0.5, 0.36, 0.12, SOOT, -0.42, 0, 0);
  for (let i = 0; i < 6; i++) r.box(ARM / 6, 0.14, 0.07, i % 2 ? CREAM : '#d8402f', 0.3 + ((i + 0.5) * ARM) / 6, 0, 0);
  if (near) {
    for (const u of [0.35, 0.65, 0.97]) {
      b.light = lit ? BRIGHT : day;
      r.box(0.1, 0.12, 0.1, '#ff3b28', 0.3 + u * ARM, 0.12, 0);
    }
  }
  b.light = day;
  r.pop();
}
const LODGER: Pose = {
  n: 3,
  look: 0,
  act: 0,
  rest: 9,
  v: 0,
  s: 0,
  off: 0,
  t: 0,
  gait: 0,
  go: 0,
  down: 0,
  lie: 0,
  alert: 0,
  warn: 0,
  spread: 0,
  turn: 0,
  lean: 0,
  climb: 0,
  floor: () => 0,
  wet: 0,
  coat: [],
  paint: () => CREAM,
  load: null,
  far: 0,
};
/**
 * Whoever travels on the wagon: a cow that looks about and grazes on the straw, or Brutus, who sleeps the whole way
 * round. Up on their toes, or awake, when somebody soaks them, `fret` 0 to 1.
 */
export function lodger(b: Boxes, load: string, t: number, fret: number, near: boolean) {
  const p = LODGER;
  const r = b.rig;
  p.t = t;
  p.alert = fret;
  p.far = near ? 0 : 1;
  p.n = 3;
  p.act = 0;
  p.lie = 0;
  p.warn = 0;
  p.turn = 0.7 * sin(t * 0.31) + 0.25 * sin(t * 0.83);
  p.down = Math.max(0, sin(t * 0.17)) ** 6 * 0.8 * (1 - fret);
  if (load === 'cow') {
    r.push().move(0, FLOOR + 0.05 * fret * Math.abs(sin(t * 14)), 0.05);
    cow(r, p);
    r.pop();
  } else if (load === 'circus') {
    p.n = 4;
    p.act = 6;
    p.lie = 1 - fret;
    p.warn = fret > 0.6 ? 1 : 0;
    p.turn = 0.25 * sin(t * 0.2) * (1 - fret);
    p.down = 0;
    r.push()
      .move(0, FLOOR + 0.63, 0.1)
      .scale(0.76);
    bear(r, p);
    r.pop();
  }
}
