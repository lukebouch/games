// The little scene each kind of pal waits in until somebody comes along: a boat with nobody in it, a pond, a signpost
// with something on top, a scarf on a stick in the snow, a bin that rattles, a gate, a rock too high to jump off, and a
// picnic somebody has left. Each stands as its kind likes it, facing north, and is a little different once its animal
// has gone off with somebody.
import type { Rig } from '../../../kit/three/rig.ts';
import type { Post } from '../../../engine/world.ts';
import { TRIMS } from './coats.ts';
import { CRAB, DOG, DUCK, FOX, KID, PARROT, PIGLET, RACCOON } from './kinds.ts';
import { cup } from './crab.ts';

type Spot = readonly [x: number, y: number, z: number, yaw: number];
/** Where in its scene each waits, by kind, to the right, up and behind, and which way it faces there. */
export const SEATS: readonly Spot[] = [
  [-0.35, 0, -0.5, 0],
  [0.1, 0, 0.1, 1.45],
  [0, 2.32, 0.02, 0.3],
  [0, 0.07, 0.05, 0.35],
  [0, 0.5, 0.1, 0],
  [0.1, 0, 0.62, 0],
  [0, 1.72, 0.12, 0.2],
  [0.32, 0.02, -0.2, 0.3],
];
/** What of it is in people's way: to the right of the middle and behind, how wide to either side, and how tall. */
const SOLID: readonly (readonly (readonly [right: number, back: number, r: number, tall: number])[])[] = [
  [
    [1.35, -0.75, 0.42, 0.62],
    [1.45, 0.05, 0.52, 0.62],
    [1.55, 0.85, 0.46, 0.62],
  ],
  [[1.5, 0.35, 0.1, 1.5]],
  [[0, 0, 0.12, 2.2]],
  [],
  [[0, 0, 0.36, 0.8]],
  [
    [-0.8, 0, 0.13, 1.15],
    [1, 0, 0.13, 1.15],
    [-1.35, 0, 0.13, 0.9],
    [1.55, 0, 0.13, 0.9],
  ],
  [[0, 0.05, 0.72, 1.6]],
  [[-0.95, 0.75, 0.06, 2]],
];
/** How much room each takes to stand in, in metres all round. */
export const ROOM = [2.4, 1.9, 1.2, 1.3, 1.4, 2.1, 1.6, 1.6] as const;
const turned = (right: number, back: number, yaw: number): readonly [number, number] => [
  right * Math.cos(yaw) + back * Math.sin(yaw),
  back * Math.cos(yaw) - right * Math.sin(yaw),
];
/** Everything of one in people's way, its middle being at `x`, `y`, `z`. */
export const postsAt = (kind: number, x: number, y: number, z: number, yaw: number): Post[] =>
  SOLID[kind].map(([right, back, r, tall]) => {
    const [a, b] = turned(right, back, yaw);
    return { x: x + a, z: z + b, r, y0: y, y1: y + tall };
  });
export function seatIn(
  kind: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
): { x: number; y: number; z: number; yaw: number } {
  const [right, up, back, turn] = SEATS[kind];
  const [a, b] = turned(right, back, yaw);
  return { x: x + a, y: y + up, z: z + b, yaw: yaw + turn };
}

const WOOD = '#a9764a';
const PALE = '#c9955f';
const DARK = '#6f4c33';
const WHITE = '#fbfaf6';
const IRON = '#8b94a5';
const SHADE = '#6b7484';
const RED = '#e2473f';
/** A few things strewn about, the same each time. */
const some = (n: number, i: number) => (((Math.sin(n * 12.9898 + i * 78.233) * 43758.5453) % 1) + 1) % 1;
const SCENES: ((r: Rig, n: number, done: number, far: number, t: number) => void)[] = [];

/** Drawn up on the sand, and nobody in it. */
SCENES[DOG] = (r, n, _, far) => {
  const paint = ['#2f8fd8', RED, '#3fb06a', '#ffc22e'][n % 4];
  r.push().move(1.45, 0.1, 0.05).ry(-0.12).rz(0.13);
  // Its keel, its sides, which come in to the bow, and the boards inside.
  r.box(0.12, 0.12, 2.5, DARK, 0, 0, 0).box(0.72, 0.06, 1.95, PALE, 0, 0.07, 0.1);
  for (const s of [-1, 1]) {
    r.push()
      .move(s * 0.46, 0.28, 0.25)
      .rz(-s * 0.28)
      .box(0.07, 0.44, 1.5, paint)
      .box(0.1, 0.07, 1.52, WHITE, 0, 0.23, 0)
      .box(0.076, 0.08, 1.5, WHITE, 0, -0.02, 0)
      .pop();
    r.push()
      .move(s * 0.29, 0.3, -0.83)
      .ry(-s * 0.52)
      .rz(-s * 0.2)
      .box(0.07, 0.46, 0.8, paint)
      .box(0.1, 0.07, 0.82, WHITE, 0, 0.24, 0)
      .box(0.076, 0.08, 0.8, WHITE, 0, -0.02, 0)
      .pop();
  }
  r.box(0.86, 0.44, 0.07, paint, 0, 0.29, 1)
    .box(0.9, 0.07, 0.1, WHITE, 0, 0.52, 1)
    .box(0.09, 0.62, 0.12, DARK, 0, 0.32, -1.2);
  r.box(0.92, 0.05, 0.24, PALE, 0, 0.38, 0.35);
  if (far < 2) r.box(0.8, 0.05, 0.22, PALE, 0, 0.38, -0.35);
  if (far < 2) {
    // One oar across it and one on the sand, a cap left on the seat, and a rope that goes nowhere.
    r.push()
      .move(0.15, 0.55, 0.05)
      .ry(1.25)
      .rz(0.05)
      .box(0.05, 0.05, 1.7, PALE)
      .box(0.17, 0.035, 0.42, WHITE, 0, 0, -0.95)
      .pop();
    if (!far)
      r.box(0.2, 0.05, 0.2, '#2f3c66', 0.1, 0.43, 0.35)
        .box(0.17, 0.08, 0.17, '#2f3c66', 0.1, 0.48, 0.37)
        .box(0.18, 0.02, 0.09, '#1c2440', 0.1, 0.42, 0.22)
        .box(0.05, 0.04, 0.02, '#ffc93f', 0.1, 0.47, 0.28);
  }
  r.pop();
  if (far > 1) return;
  r.push().move(0.75, 0.03, 1.05).ry(0.7).box(0.05, 0.04, 1.6, PALE).box(0.17, 0.03, 0.42, WHITE, 0, 0, -0.9).pop();
  if (!far) {
    for (let i = 0; i < 6; i++)
      r.push()
        .move(1.3 - i * 0.12 + 0.1 * Math.sin(i * 1.7), 0.02, -1.35 - i * 0.2)
        .ry(0.5 * Math.cos(i * 1.7))
        .box(0.05, 0.035, 0.24, '#e9d9b0')
        .pop();
  }
  // Boots went down to the water, and none came back.
  if (!far) {
    for (let i = 0; i < 7; i++)
      r.push()
        .move(0.35 + (i & 1 ? 0.12 : -0.12), 0.006, 0.9 - i * 0.48)
        .ry(0.08 * Math.sin(i * 3))
        .box(0.12, 0.012, 0.28, '#d3b779')
        .pop();
  }
};
/** At the water's edge, with a sign to say who has the right of way. */
SCENES[DUCK] = (r, n, _, far) => {
  r.up(0.09, 1.25, 0.09, WOOD, 1.5, 0, 0.35)
    .push()
    .move(1.5, 1.42, 0.3)
    .rz(Math.PI / 4)
    .box(0.52, 0.52, 0.05, '#ffd23f')
    .box(0.45, 0.45, 0.055, '#ffe27a')
    .pop();
  if (far > 1) return;
  // The duck on it, and three more after.
  r.push().move(1.5, 1.42, 0.265);
  r.box(0.17, 0.09, 0.02, '#2b2c38', 0.06, 0, 0)
    .box(0.07, 0.09, 0.02, '#2b2c38', 0.14, 0.08, 0)
    .box(0.05, 0.03, 0.02, '#e8483c', 0.19, 0.07, 0);
  for (let i = 0; i < 3; i++)
    r.box(0.05, 0.045, 0.02, '#2b2c38', -0.07 - i * 0.075, -0.02, 0).box(
      0.025,
      0.03,
      0.02,
      '#2b2c38',
      -0.05 - i * 0.075,
      0.015,
      0,
    );
  r.pop();
  for (let i = 0; i < 7; i++) {
    const x = -1.5 + some(n, i) * 0.8;
    const z = -0.5 + some(n, i + 9) * 1.4;
    const h = 0.9 + some(n, i + 20) * 0.5;
    r.push()
      .move(x, 0, z)
      .rz((some(n, i + 30) - 0.5) * 0.25)
      .up(0.03, h, 0.03, '#6f9a45');
    if (i % 2) r.up(0.075, 0.2, 0.075, '#7a4a2c', 0, h - 0.08, 0);
    else if (!far)
      r.push()
        .rz(0.5)
        .up(0.05, h * 0.6, 0.02, '#83b356')
        .pop();
    r.pop();
  }
  // Somebody's sandwich.
  if (!far) {
    r.push()
      .move(0.55, 0.02, 0.75)
      .ry(0.6)
      .box(0.24, 0.05, 0.22, '#f0cf96', 0, 0.02, 0)
      .box(0.25, 0.025, 0.23, '#8dc958', 0, 0.055, 0)
      .box(0.24, 0.05, 0.22, '#f0cf96', 0.02, 0.09, 0.01)
      .pop();
    for (let i = 0; i < 6; i++)
      r.box(0.035, 0.02, 0.035, '#f7e2b4', 0.2 + some(n, i + 50) * 0.7, 0.012, 0.35 + some(n, i + 60) * 0.7);
  }
};
/** It points everywhere, which is no help. */
SCENES[PARROT] = (r, n, _, far) => {
  r.up(0.14, 2.26, 0.14, WOOD).up(0.2, 0.06, 0.2, DARK, 0, 2.24, 0);
  if (far < 2) r.up(0.3, 0.1, 0.3, IRON).up(0.22, 0.16, 0.22, SHADE);
  for (let i = 0; i < 4; i++) {
    const c = [RED, '#2f8fd8', '#ffc22e', '#3fb06a'][(i + n) % 4];
    const l = 0.72 + some(n, i) * 0.2;
    r.push()
      .move(0, 2.05 - i * 0.27, 0)
      .ry(some(n, i + 5) * 6.28)
      .rz((some(n, i + 11) - 0.5) * 0.16)
      .box(l, 0.2, 0.05, c, l / 2 - 0.12, 0, -0.08)
      .push()
      .move(l - 0.14, 0, -0.08)
      .rz(Math.PI / 4)
      .box(0.142, 0.142, 0.05, c)
      .pop();
    if (!far) {
      for (let j = 0; j < 3; j++)
        r.box(0.1 + some(n, i * 3 + j) * 0.05, 0.035, 0.056, WHITE, 0.06 + j * 0.17, 0.02 * (j & 1 ? 1 : -1), -0.08);
    }
    r.pop();
  }
  // Seeds, under where it sits.
  if (!far) {
    for (let i = 0; i < 8; i++)
      r.box(
        0.035,
        0.018,
        0.022,
        i & 1 ? '#3a3440' : '#efe0c4',
        (some(n, i + 70) - 0.5) * 0.7,
        0.01,
        (some(n, i + 80) - 0.5) * 0.7,
      );
  }
};
/** A hollow in the snow, and a scarf on a stick, which the fox has once somebody has given it that. */
SCENES[FOX] = (r, n, done, far, t) => {
  const c = TRIMS[n % 6];
  const SNOW = '#ffffff';
  const BLUE = '#dfeaf5';
  for (let i = 0; i < 9; i++) {
    const a = 0.75 + i * 0.6;
    const w = 0.36 + some(n, i) * 0.2;
    r.push()
      .move(Math.sin(a) * 0.82, 0.04, Math.cos(a) * 0.74)
      .ry(a)
      .box(w, 0.16 + some(n, i + 9) * 0.14, 0.3, i % 3 ? SNOW : BLUE)
      .pop();
  }
  r.box(1.15, 0.05, 1, '#e8f0f8', 0, 0.03, 0.05);
  r.push().move(0.95, 0, 0.42).rz(-0.08).up(0.055, 1.55, 0.055, DARK);
  if (far < 2) r.push().move(0, 0.95, 0).rz(0.9).up(0.035, 0.32, 0.035, DARK).pop();
  if (!done) {
    r.box(0.13, 0.13, 0.13, c, 0, 1.4, 0).move(0, 1.42, 0).ry(-0.7);
    for (let i = 0; i < 4; i++) {
      r.ry(0.2 * Math.sin(t * 3.1 - i * 0.9)).rx(i ? 0.02 : -0.28);
      r.box(0.03, 0.17, 0.2, c, 0, 0, 0.12);
      if (far < 2) r.box(0.034, 0.174, 0.045, WHITE, 0, 0, 0.12);
      r.move(0, 0, 0.18);
    }
  }
  r.pop();
  if (far) return;
  for (let i = 0; i < 9; i++)
    r.box(0.075, 0.01, 0.085, '#cfdfee', -0.5 - i * 0.16 + (i & 1 ? 0.05 : -0.05), 0.006, -0.75 - i * 0.2);
};
/** It rattles, and the lid goes up and down. */
SCENES[RACCOON] = (r, n, done, far, t) => {
  const c = ['#8b94a5', '#6f9a6b', '#7f93b8'][n % 3];
  const lid = (r: Rig) => {
    r.box(0.74, 0.06, 0.6, c).box(0.6, 0.06, 0.74, c);
    if (far < 2)
      r.box(0.5, 0.05, 0.5, SHADE, 0, 0.045, 0)
        .box(0.2, 0.035, 0.05, '#4a5160', 0, 0.12, 0)
        .box(0.035, 0.07, 0.05, '#4a5160', -0.09, 0.09, 0)
        .box(0.035, 0.07, 0.05, '#4a5160', 0.09, 0.09, 0);
  };
  r.push();
  if (done)
    r.move(0.1, 0.32, 0.1)
      .ry(0.5)
      .rx(-Math.PI / 2 + 0.05)
      .move(0, -0.4, 0);
  // Round, near enough, with nothing in the middle.
  for (let i = 0; i < 8; i++)
    r.push()
      .ry((i * Math.PI) / 4)
      .move(0, 0.38, 0.3)
      .box(0.27, 0.72, 0.04, i & 1 ? c : '#9aa3b4')
      .box(0.28, 0.045, 0.055, SHADE, 0, 0.2, 0)
      .box(0.28, 0.045, 0.055, SHADE, 0, -0.18, 0)
      .box(0.285, 0.05, 0.06, '#aab3c3', 0, 0.355, 0)
      .pop();
  r.box(0.54, 0.05, 0.54, '#3a3f4b', 0, 0.04, 0);
  if (far < 2) {
    for (const s of [-1, 1]) r.box(0.04, 0.05, 0.2, '#4a5160', s * 0.36, 0.55, 0);
  }
  r.pop();
  if (done) {
    r.push().move(-0.75, 0.05, -0.25).rx(0.08).rz(-0.1);
    lid(r);
    r.pop();
  } else {
    const up =
      Math.max(0, Math.sin(t * 2.3)) * 0.14 + 0.02 * Math.abs(Math.sin(t * 21)) * (Math.sin(t * 2.3) < -0.4 ? 1 : 0);
    r.push()
      .move(0, 0.99 + up, 0.06)
      .rx(-0.2 - up)
      .rz(0.12 * Math.sin(t * 1.3));
    lid(r);
    r.pop();
  }
  if (far > 1) return;
  // Everything it didn't want.
  r.push()
    .move(0.72, 0.14, 0.3)
    .rz(0.2)
    .box(0.42, 0.3, 0.4, '#3d4350')
    .box(0.2, 0.1, 0.2, '#3d4350', 0.02, 0.19, 0)
    .pop();
  if (far) return;
  r.push()
    .move(-0.62, 0.03, 0.45)
    .ry(0.6)
    .box(0.36, 0.05, 0.36, '#e9dcc0')
    .rx(-0.9)
    .move(0, 0.16, -0.24)
    .box(0.36, 0.36, 0.03, '#e9dcc0')
    .box(0.2, 0.2, 0.035, RED)
    .pop();
  r.push().move(0.35, 0.03, -0.62).ry(1.1).box(0.22, 0.025, 0.025, WHITE);
  for (let i = 0; i < 3; i++) r.box(0.02, 0.025, 0.1, WHITE, -0.06 + i * 0.05, 0, 0);
  r.box(0.06, 0.03, 0.08, WHITE, 0.13, 0, 0).box(0.03, 0.03, 0.12, WHITE, -0.12, 0, 0).pop();
  r.push()
    .move(-0.35, 0.07, -0.6)
    .ry(0.4)
    .rz(1.5)
    .box(0.12, 0.17, 0.12, '#5fb56b')
    .box(0.125, 0.06, 0.125, WHITE)
    .pop()
    .push()
    .move(-0.9, 0.03, 0.05)
    .ry(2)
    .box(0.08, 0.04, 0.2, '#ffd23f')
    .rx(0.5)
    .box(0.06, 0.03, 0.14, '#ffe79a', 0, 0.02, 0.1)
    .pop();
};
/** A gate, with not much fence, a great deal of mud, and four small boots outside it. */
SCENES[PIGLET] = (r, n, done, far, t) => {
  for (const [x, h] of [
    [-0.8, 1.15],
    [1, 1.15],
    [-1.4, 0.9],
    [1.6, 0.9],
  ])
    r.up(0.13, h, 0.13, WOOD, x, 0, 0).up(0.17, 0.05, 0.17, PALE, x, h, 0);
  for (const s of [-1.1, 1.3]) {
    for (const y of [0.32, 0.66])
      r.push()
        .move(s, y, 0)
        .rz(s < 0 ? 0.05 : -0.06)
        .box(0.6, 0.1, 0.05, PALE)
        .pop();
  }
  r.push()
    .move(-0.72, 0, 0)
    .ry(1.75 * done + (done ? 0.03 * Math.sin(t * 1.1) : 0));
  for (const y of [0.22, 0.46, 0.7, 0.94]) r.box(1.58, 0.085, 0.045, WHITE, 0.8, y, 0);
  r.box(0.09, 0.86, 0.055, WHITE, 0.06, 0.58, 0).box(0.09, 0.86, 0.055, WHITE, 1.54, 0.58, 0);
  if (far < 2)
    r.push()
      .move(0.8, 0.58, -0.01)
      .rz(0.45)
      .box(1.62, 0.075, 0.05, WHITE)
      .pop()
      .box(0.1, 0.05, 0.12, IRON, 1.55, 0.78, 0);
  r.pop();
  const MUD = '#7a5338';
  const WET = '#8f6646';
  r.box(1.5, 0.02, 0.9, MUD, 0.1, 0.012, 1.05)
    .box(1, 0.02, 1.35, MUD, 0.15, 0.013, 1.05)
    .box(0.8, 0.02, 0.6, WET, 0.1, 0.018, 1.05);
  if (far) return;
  for (let i = 0; i < 6; i++)
    r.push()
      .move(-0.7 + some(n, i) * 1.7, 0.03, 0.55 + some(n, i + 7) * 1.1)
      .ry(some(n, i + 14) * 3)
      .box(0.14, 0.06, 0.12, MUD)
      .pop();
  if (!done) {
    for (let i = 0; i < 4; i++) {
      const c = TRIMS[n % 6];
      const x = -0.5 + i * 0.2;
      const z = -0.42 - 0.05 * (i & 1);
      r.push()
        .move(x, 0, z)
        .ry((some(n, i + 30) - 0.5) * 0.8);
      if (i === 2) r.rz(1.45).move(0.06, -0.06, 0);
      r.up(0.125, 0.15, 0.125, c)
        .up(0.13, 0.045, 0.19, c, 0, 0, -0.035)
        .up(0.132, 0.022, 0.132, WHITE, 0, 0.14, 0)
        .up(0.09, 0.006, 0.09, '#2b2c38', 0, 0.16, 0)
        .pop();
    }
  }
};
/** Easy enough to get up. */
SCENES[KID] = (r, n, _, far) => {
  const A = '#9a9ea8';
  const B = '#878b96';
  const C = '#b1b4bd';
  const MOSS = '#84a850';
  r.push()
    .ry(some(n, 1) * 0.6)
    .up(1.5, 0.75, 1.34, B, 0, 0, 0.05)
    .up(1.24, 0.62, 1.16, A, 0.07, 0.72, 0.02)
    .up(1.02, 0.38, 0.96, C, 0, 1.32, 0.08);
  if (far < 2)
    r.push()
      .move(-0.62, 0.3, -0.45)
      .ry(0.4)
      .rz(0.1)
      .box(0.6, 0.62, 0.55, A)
      .pop()
      .push()
      .move(0.66, 0.2, 0.5)
      .ry(0.7)
      .box(0.6, 0.42, 0.62, B)
      .pop();
  r.up(0.86, 0.03, 0.8, MOSS, 0, 1.695, 0.08);
  if (far > 1) {
    r.pop();
    return;
  }
  r.box(0.5, 0.05, 0.4, MOSS, 0.42, 1.34, -0.35)
    .box(0.42, 0.05, 0.3, MOSS, -0.45, 0.74, 0.5)
    .push()
    .move(-0.3, 1.02, -0.57)
    .rz(0.35)
    .box(0.5, 0.05, 0.02, B)
    .pop()
    .push()
    .move(0.3, 0.42, -0.63)
    .rz(-0.2)
    .box(0.62, 0.05, 0.02, '#6c717c')
    .pop();
  // It has eaten everything there was up there.
  if (!far) {
    for (let i = 0; i < 5; i++)
      r.push()
        .move((some(n, i) - 0.5) * 0.7, 1.72, 0.08 + (some(n, i + 5) - 0.5) * 0.6)
        .rz((some(n, i + 9) - 0.5) * 0.5)
        .up(0.022, 0.06 + some(n, i + 3) * 0.06, 0.022, '#6fa24c')
        .pop();
  }
  if (!far) {
    for (let i = 0; i < 4; i++) {
      const x = -1 + i * 0.62;
      const z = -0.95 + 0.3 * Math.sin(i * 2.4);
      r.up(0.02, 0.15, 0.02, '#6fa24c', x, 0, z)
        .up(0.09, 0.035, 0.09, WHITE, x, 0.15, z)
        .up(0.04, 0.045, 0.04, '#ffc93f', x, 0.15, z);
    }
  }
  r.pop();
};
/** Tea for two, and a cup that somebody lives in. */
SCENES[CRAB] = (r, n, _, far, t) => {
  const a = [RED, '#2f8fd8', '#3fb06a', '#e8748f'][n % 4];
  r.push();
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 4; j++) {
      if (far < 2)
        r.box(
          0.36,
          0.014,
          0.36,
          (i + j) & 1 ? a : WHITE,
          (i - 2) * 0.36,
          0.012 + ((i + j) & 1) * 0.002,
          (j - 1.5) * 0.36,
        );
    }
  }
  if (far > 1) r.box(1.8, 0.016, 1.44, a, 0, 0.012, 0);
  // To be seen from along the beach.
  r.push()
    .move(-0.95, 0, 0.75)
    .rz(-0.1)
    .rx(0.09 + 0.012 * Math.sin(t * 1.4))
    .up(0.045, 1.95, 0.045, WHITE)
    .move(0, 1.86, 0);
  for (let i = 0; i < 8; i++)
    r.push()
      .ry((i * Math.PI) / 4)
      .rx(0.42)
      .box(0.72, 0.028, 0.92, i & 1 ? a : WHITE, 0, 0.1 + (i & 1) * 0.004, -0.46)
      .pop();
  r.up(0.07, 0.14, 0.07, a, 0, 0.1, 0).pop();
  if (far > 1) {
    r.pop();
    return;
  }
  // A basket, a pot of tea and a cake with a slice gone.
  r.push().move(-0.48, 0, 0.36).ry(0.3).up(0.46, 0.25, 0.32, '#c98f4f').up(0.48, 0.045, 0.34, '#a9764a', 0, 0.23, 0);
  if (!far)
    r.box(0.03, 0.26, 0.03, '#a9764a', -0.2, 0.36, 0)
      .box(0.03, 0.26, 0.03, '#a9764a', 0.2, 0.36, 0)
      .box(0.42, 0.03, 0.03, '#a9764a', 0, 0.48, 0)
      .box(0.3, 0.03, 0.2, a, 0.02, 0.27, 0)
      .box(0.07, 0.2, 0.07, '#5fb56b', 0.12, 0.36, 0.02);
  r.pop();
  r.push()
    .move(-0.12, 0.02, 0)
    .ry(-0.7)
    .up(0.24, 0.18, 0.18, WHITE)
    .up(0.18, 0.18, 0.24, WHITE)
    .up(0.15, 0.03, 0.15, a, 0, 0.18, 0)
    .up(0.04, 0.04, 0.04, a, 0, 0.21, 0);
  if (!far)
    r.push()
      .move(0.15, 0.1, 0)
      .rz(-0.7)
      .box(0.05, 0.16, 0.05, WHITE)
      .pop()
      .box(0.03, 0.12, 0.03, WHITE, -0.17, 0.1, 0)
      .box(0.06, 0.03, 0.03, WHITE, -0.14, 0.16, 0)
      .box(0.06, 0.03, 0.03, WHITE, -0.14, 0.04, 0);
  r.pop();
  if (!far)
    r.push()
      .move(0.15, 0.02, 0.42)
      .up(0.36, 0.02, 0.36, WHITE)
      .up(0.26, 0.12, 0.13, '#ffd9b0', 0, 0.02, 0.065)
      .up(0.13, 0.12, 0.13, '#ffd9b0', -0.065, 0.02, -0.065)
      .up(0.262, 0.04, 0.132, '#f7a8c0', 0, 0.12, 0.065)
      .up(0.132, 0.04, 0.132, '#f7a8c0', -0.065, 0.12, -0.065)
      .up(0.045, 0.05, 0.045, RED, -0.06, 0.16, 0.06)
      .pop();
  r.up(0.3, 0.02, 0.3, WHITE, 0.32, 0.02, -0.2);
  if (!far) r.up(0.2, 0.012, 0.2, a, 0.32, 0.036, -0.2);
  // Its own cup, and one with some tea still in it.
  if (!far) {
    r.push().move(0.66, 0.02, 0.2).up(0.28, 0.02, 0.28, WHITE).move(0, 0.02, 0).ry(0.8).scale(0.8);
    cup(r, 0, far);
    r.pop();
    r.push()
      .move(0.52, 0.03, -0.05)
      .ry(0.5)
      .box(0.02, 0.012, 0.16, IRON)
      .box(0.045, 0.014, 0.055, IRON, 0, 0, -0.1)
      .pop();
  }
  r.pop();
};
/**
 * Draws the scene of one of the kinds. `n` is what makes it a little unlike another of its sort, `done` goes from 0 to
 * 1 once its animal has been taken along, and `t` is seconds.
 */
export const scene = (r: Rig, kind: number, n: number, done: number, far: number, t: number) =>
  SCENES[kind](r, n, done, far, t);
/** How far off its middle anything of one is, and how tall it is, to know whether it is in the picture. */
export const TALL = [1, 1.8, 2.8, 1.7, 1.4, 1.3, 2.4, 2.3] as const;
