// The engine in boxes: what of it never moves, and what turns, shakes and glows.
import type { Boxes } from '../../../kit/three/boxes.ts';
import type { Rig } from '../../../kit/three/rig.ts';
import { word } from '../toys/craft.ts';
import { BELL, SIDE, WHISTLE } from './cars.ts';
import {
  BRASS,
  BRIGHT,
  CREAM,
  DARK_BRASS,
  DARK_PLANK,
  DARK_STEEL,
  INK,
  PLANK,
  RED,
  ROPE,
  SOOT,
  STEEL,
  WOOD,
  type Livery,
} from './paint.ts';
import { both, post, sign, tube, wheel } from './parts.ts';

const { cos, sin, PI } = Math;
/** Where its driving wheels turn, how big they are, and how far off their middles the rods hold them. */
const DRIVERS = [-1.35, -0.25, 0.85] as const;
export const BIG = 0.46;
const CRANK = 0.19;
const AXLE = 0.31 + BIG;
/** Its little wheels in front, and how big those and every other car's are. */
const PILOT = -2.48;
export const SMALL = 0.3;
/** Where smoke comes out, and steam from the cylinders, and where its fire is. */
export const STACK = { x: 0, y: 4.05, z: -2.32 };
export const COCKS = { x: 1.15, y: 0.55, z: -2.55 };
const FIREBOX = { x: 0, y: 1.72, z: 1.32 };
export const HEADLAMP = { x: 0, y: 2.86, z: -2.98 };
/** All of it that never moves. */
export function engine(b: Boxes, paint: Livery, n: number) {
  const r = b.rig;
  frame(r, paint, n);
  cowcatcher(r, paint);
  cylinders(r, paint);
  boiler(r, paint);
  stack(r);
  headlamp(b, paint);
  domes(r, paint);
  fittings(r, paint);
  cab(r, paint, n);
  controls(r);
  clutter(r);
}
/** What it all stands on, and the beam in front. */
function frame(r: Rig, paint: Livery, n: number) {
  for (const s of both) {
    r.box(0.14, 0.42, 6.1, INK, s * 0.52, 1, 0.05);
    r.box(0.54, 0.07, 4.25, paint.body, s * 1.03, 1.215, -0.95)
      .box(0.05, 0.12, 4.25, paint.line, s * 1.29, 1.2, -0.95)
      .box(0.5, 0.02, 4.1, SOOT, s * 1.02, 1.255, -0.95);
  }
  r.box(2.5, 0.36, 0.2, paint.wheel, 0, 0.98, -3.05)
    .box(2.56, 0.05, 0.24, paint.line, 0, 1.18, -3.05)
    .box(0.62, 0.34, 0.05, INK, 0, 1, -3.17);
  word(r.push().move(0, 1, -3.2).ry(PI), String(n), 0, 0, 0, 0.054, paint.line);
  r.pop();
}
/** The cowcatcher, slats out to a point. */
function cowcatcher(r: Rig, paint: Livery) {
  for (let i = -5; i <= 5; i++) {
    const u = Math.abs(i) / 5;
    r.limb(i * 0.17, 0.78, -3.14, i * 0.215, 0.16, -4.2 + u * 0.72, 0.07, i % 2 ? paint.wheel : paint.line);
  }
  for (const s of both) {
    r.limb(0, 0.14, -4.24, s * 1.12, 0.14, -3.46, 0.11, paint.wheel);
    r.limb(s * 1.12, 0.14, -3.46, s * 1.02, 0.86, -3.12, 0.09, paint.wheel);
  }
}
/** Cylinders, with their chests over them. */
function cylinders(r: Rig, paint: Livery) {
  for (const s of both) {
    tube(r, 0.27, 0.86, paint.body, [s * 1.05, AXLE, -2.45]);
    tube(r, 0.285, 0.07, BRASS, [s * 1.05, AXLE, -2.9]);
    tube(r, 0.285, 0.07, BRASS, [s * 1.05, AXLE, -2.0]);
    r.box(0.4, 0.2, 0.74, paint.dark, s * 1.02, 1.1, -2.45);
    r.box(0.2, 0.05, 1.2, DARK_STEEL, s * 1.03, AXLE + 0.13, -1.45);
    r.box(0.2, 0.05, 1.2, DARK_STEEL, s * 1.03, AXLE - 0.13, -1.45);
  }
}
/** The boiler and its bands, and the smokebox with its door. */
function boiler(r: Rig, paint: Livery) {
  tube(r, 0.66, 1.06, INK, [0, 1.92, -2.45]);
  tube(r, 0.63, 3.2, paint.body, [0, 1.92, -0.35]);
  for (const z of [-1.9, -0.95, 0.05, 1.05]) tube(r, 0.655, 0.07, BRASS, [0, 1.92, z]);
  tube(r, 0.6, 0.06, SOOT, [0, 1.92, -3]);
  tube(r, 0.42, 0.08, INK, [0, 1.92, -3.03]);
  tube(r, 0.13, 0.1, BRASS, [0, 1.92, -3.07]);
  for (let i = 0; i < 8; i++)
    r.box(0.07, 0.07, 0.05, STEEL, 0.52 * cos((i * PI) / 4), 1.92 + 0.52 * sin((i * PI) / 4), -3.04);
  r.limb(-0.42, 1.68, -3.07, 0.42, 2.16, -3.07, 0.05, STEEL);
  r.box(0.62, 0.7, 2.4, paint.dark, 0, 1.2, -1.2);
  r.box(1.36, 0.95, 1.1, paint.dark, 0, 1.3, 0.72);
}
/** The stack: narrow, out to a great diamond, and in again. */
function stack(r: Rig) {
  post(r, 0.27, 0.75, INK, [0, 2.45, STACK.z]);
  post(r, 0.32, 0.1, BRASS, [0, 2.52, STACK.z]);
  for (const [R, y, h] of [
    [0.33, 3.14, 0.12],
    [0.43, 3.25, 0.12],
    [0.52, 3.36, 0.16],
    [0.45, 3.52, 0.12],
    [0.37, 3.64, 0.12],
    [0.3, 3.76, 0.18],
  ])
    post(r, R, h, INK, [0, y, STACK.z]);
  post(r, 0.34, 0.07, BRASS, [0, 3.92, STACK.z]);
  post(r, 0.22, 0.02, '#15161b', [0, 3.99, STACK.z]);
}
/** The lamp on its shelf, with somebody's idea of the mountains painted on its sides. */
function headlamp(b: Boxes, paint: Livery) {
  const r = b.rig;
  r.box(0.6, 0.06, 0.6, paint.dark, 0, 2.58, -2.75)
    .box(0.5, 0.52, 0.46, paint.wheel, 0, 2.87, -2.72)
    .box(0.56, 0.07, 0.52, BRASS, 0, 3.15, -2.72)
    .box(0.3, 0.1, 0.3, BRASS, 0, 3.22, -2.72)
    .box(0.56, 0.05, 0.52, BRASS, 0, 2.62, -2.72);
  tube(r, 0.24, 0.05, BRASS, [0, 2.87, -2.95]);
  for (const s of both)
    r.box(0.02, 0.14, 0.34, '#7fc0df', s * 0.255, 2.95, -2.72)
      .box(0.02, 0.12, 0.34, '#5da35a', s * 0.256, 2.82, -2.72)
      .box(0.022, 0.1, 0.12, CREAM, s * 0.256, 2.9, -2.74);
  b.light = BRIGHT;
  tube(r, 0.19, 0.03, '#fff6d6', [0, 2.87, -2.975]);
  b.light = [0, 0, 0, 1];
}
/** Sand in one dome and steam in the other, where the whistle stands, and a frame for the bell. */
function domes(r: Rig, paint: Livery) {
  post(r, 0.29, 0.34, paint.body, [0, 2.5, -0.35]);
  post(r, 0.31, 0.07, BRASS, [0, 2.52, -0.35]);
  post(r, 0.22, 0.12, paint.body, [0, 2.84, -0.35]);
  post(r, 0.1, 0.09, BRASS, [0, 2.96, -0.35]);
  post(r, 0.25, 0.3, BRASS, [0, 2.5, 0.45]);
  post(r, 0.18, 0.1, BRASS, [0, 2.8, 0.45]);
  for (const s of both)
    r.box(0.06, 0.7, 0.1, DARK_STEEL, s * 0.27, 2.86, BELL.z).box(0.1, 0.06, 0.24, paint.line, s * 0.27, 3.22, BELL.z);
  r.box(0.54, 0.07, 0.24, DARK_STEEL, 0, 2.55, BELL.z);
  post(r, 0.05, 0.42, DARK_BRASS, [WHISTLE.x, 2.5, WHISTLE.z]);
  post(r, 0.085, 0.24, BRASS, [WHISTLE.x, 2.96, WHISTLE.z]);
  post(r, 0.06, 0.05, STEEL, [WHISTLE.x, 2.9, WHISTLE.z]);
}
/** Pipes and a rail along it, a pump to one side and a flag at each corner. */
function fittings(r: Rig, paint: Livery) {
  for (const s of both) {
    r.limb(s * 0.72, 2.3, -2.9, s * 0.72, 2.3, 1.15, 0.045, BRASS);
    for (const z of [-2.7, -1.4, -0.1, 1]) r.box(0.12, 0.05, 0.05, BRASS, s * 0.67, 2.3, z);
    r.limb(s * 0.6, 1.66, -2, s * 0.6, 1.6, 1.1, 0.06, DARK_STEEL);
    r.up(0.035, 0.62, 0.035, STEEL, s * 1.14, 1.2, -3.05);
    for (let i = 0; i < 3; i++)
      r.box(
        0.02,
        0.2 - i * 0.02,
        0.13,
        i % 2 ? CREAM : paint.line,
        s * (1.14 + i * 0.015),
        1.7 - i * 0.02,
        -2.96 + i * 0.12,
      );
  }
  post(r, 0.15, 0.4, paint.dark, [-0.94, 1.27, -0.75]);
  post(r, 0.12, 0.3, DARK_STEEL, [-0.94, 1.67, -0.75]);
  post(r, 0.165, 0.05, BRASS, [-0.94, 1.64, -0.75]);
  r.limb(-0.94, 1.95, -0.75, -0.62, 2.1, -0.75, 0.05, DARK_BRASS);
}
/** The cab: its floor and panels, windows all round, and a roof that curves a little. */
function cab(r: Rig, paint: Livery, n: number) {
  r.box(2 * SIDE, 0.12, 2.2, paint.dark, 0, 1.13, 2.2);
  for (let i = 0; i < 4; i++) r.box(2 * SIDE - 0.1, 0.05, 0.5, i % 2 ? PLANK : DARK_PLANK, 0, 1.225, 1.45 + i * 0.53);
  r.box(1.1, 0.06, 0.62, DARK_STEEL, 0, 1.22, 3.5);
  for (const s of both) cabSide(r, paint, s, n);
  r.box(1.48, 0.85, 0.16, paint.body, 0, 2.95, 1.155).box(1.5, 1.32, 0.08, paint.dark, 0, 1.9, 1.21);
  r.box(2 * SIDE + 0.34, 0.1, 2.64, paint.wheel, 0, 3.4, 2.25)
    .box(2 * SIDE + 0.1, 0.08, 2.6, paint.wheel, 0, 3.465, 2.25)
    .box(2 * SIDE + 0.38, 0.05, 0.08, paint.line, 0, 3.39, 0.95)
    .box(2 * SIDE + 0.38, 0.05, 0.08, paint.line, 0, 3.39, 3.56)
    .box(2.36, 0.04, 2.3, '#c9b48c', 0, 3.32, 2.25);
}
/** One side of it: a panel with the engine's number, a window over that, the steps up and a seat. */
function cabSide(r: Rig, paint: Livery, s: number, n: number) {
  r.box(0.1, 0.9, 1.15, paint.body, s * (SIDE - 0.05), 1.7, 1.775)
    .box(0.02, 0.06, 1, paint.line, s * (SIDE + 0.005), 2.04, 1.775)
    .box(0.02, 0.06, 1, paint.line, s * (SIDE + 0.005), 1.34, 1.775)
    .box(0.16, 0.06, 1.2, WOOD, s * (SIDE - 0.05), 2.18, 1.775);
  sign(r, String(n), s, [SIDE + 0.012, 1.69, 1.775], 0.09, paint.line);
  r.box(0.1, 1.2, 0.12, paint.body, s * (SIDE - 0.05), 2.75, 1.26)
    .box(0.1, 2.1, 0.1, paint.body, s * (SIDE - 0.05), 2.3, 3.25)
    .box(0.1, 0.16, 2.05, paint.body, s * (SIDE - 0.05), 3.27, 2.25);
  r.box(0.56, 1.05, 0.12, paint.body, s * 1.02, 1.775, 1.2)
    .box(0.56, 0.05, 0.05, paint.line, s * 1.02, 2.32, 1.14)
    .box(0.05, 1, 0.08, paint.body, s * 0.77, 2.8, 1.2);
  r.box(0.4, 0.07, 0.96, WOOD, s * 1.4, 0.565, 2.8)
    .box(0.05, 0.66, 0.06, INK, s * 1.32, 0.9, 2.34)
    .box(0.05, 0.66, 0.06, INK, s * 1.32, 0.9, 3.26);
  r.limb(s * 1.33, 1.3, 2.4, s * 1.33, 2.1, 2.4, 0.04, BRASS);
  r.limb(s * 1.33, 1.3, 3.24, s * 1.33, 2.5, 3.24, 0.04, BRASS);
  r.box(0.34, 0.08, 0.36, WOOD, s * 0.98, 1.75, 2.02).up(0.06, 0.46, 0.06, INK, s * 0.98, 1.25, 2.02);
}
/** The end of the boiler in there, with its gauges, levers and taps, round the fire door. */
function controls(r: Rig) {
  tube(r, 0.6, 0.1, INK, [0, 1.95, 1.3]);
  for (const [x, y, R] of [
    [-0.3, 2.3, 0.1],
    [0.02, 2.4, 0.13],
    [0.32, 2.28, 0.1],
  ]) {
    tube(r, R, 0.05, BRASS, [x, y, 1.37]);
    tube(r, R * 0.75, 0.03, CREAM, [x, y, 1.39]);
    r.push()
      .move(x, y, 1.41)
      .rz(0.7 + x * 3)
      .box(0.02, R * 0.7, 0.01, RED, 0, R * 0.25)
      .pop();
  }
  r.limb(-0.45, 2.02, 1.35, -0.7, 2.12, 1.75, 0.05, RED)
    .limb(0.36, 1.98, 1.34, 0.62, 1.9, 1.72, 0.05, STEEL)
    .limb(0.55, 1.25, 1.6, 0.5, 2, 1.8, 0.06, STEEL)
    .limb(-0.22, 2.1, 1.35, -0.22, 2, 1.55, 0.05, BRASS);
  r.box(0.09, 0.09, 0.09, INK, 0.5, 2.03, 1.8);
  r.limb(-0.7, 3.26, 1.3, -0.35, 3.26, 2.6, 0.03, ROPE);
}
/** A shovel, and a kettle that is never off the boil. */
function clutter(r: Rig) {
  r.limb(1.05, 1.28, 2.95, 1.12, 2.2, 3.1, 0.045, WOOD);
  r.box(0.26, 0.34, 0.05, DARK_STEEL, 1.03, 1.42, 2.93);
  r.box(0.36, 0.04, 0.3, DARK_STEEL, -0.5, 2.52, 1.36)
    .box(0.2, 0.16, 0.2, '#3f86c9', -0.5, 2.62, 1.36)
    .box(0.08, 0.05, 0.1, '#3f86c9', -0.5, 2.68, 1.5);
}
/**
 * What turns, shakes and glows on it: how far its driving wheels have turned and its bell swings, how high its fire
 * burns, 0 to 1, and how that flickers.
 */
export type Running = { spin: number; bell: number; fire: number; flicker: number; near: boolean };
export function engineLive(b: Boxes, paint: Livery, { spin, bell, fire, flicker, near }: Running) {
  for (const s of both) runningGear(b.rig, paint, s, spin, near);
  swingingBell(b.rig, bell);
  fireDoor(b, fire, flicker);
}
/** The wheels and rods of one side. */
function runningGear(r: Rig, paint: Livery, s: number, spin: number, near: boolean) {
  // A quarter turn on from the other side's, so that it can never stop where neither could start it.
  const a = spin + (s > 0 ? PI / 2 : 0);
  const py = AXLE + CRANK * cos(a);
  const dz = -CRANK * sin(a);
  const x = s * 0.97;
  for (const z of DRIVERS) {
    r.push().move(s * 0.77, AXLE, z);
    wheel(r, BIG, a, paint.wheel, s, near, 5);
    if (near) {
      r.rx(-a)
        .box(0.05, 0.2, 0.52, paint.wheel, s * 0.085, -0.24, 0)
        .box(0.16, 0.12, 0.12, STEEL, s * 0.13, CRANK, 0);
    }
    r.pop();
  }
  r.push().move(s * 0.74, 0.31 + SMALL, PILOT);
  wheel(r, SMALL, (spin * BIG) / SMALL, paint.wheel, s, near);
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
      DARK_STEEL,
    );
}
function swingingBell(r: Rig, bell: number) {
  r.push()
    .move(BELL.x, BELL.y + 0.07, BELL.z)
    .rx(bell);
  post(r, 0.07, 0.08, DARK_BRASS, [0, -0.06, 0]);
  post(r, 0.13, 0.12, BRASS, [0, -0.17, 0]);
  post(r, 0.18, 0.12, BRASS, [0, -0.29, 0]);
  post(r, 0.22, 0.05, DARK_BRASS, [0, -0.33, 0]);
  r.push()
    .rx(-bell * 1.6)
    .box(0.05, 0.2, 0.05, INK, 0, -0.3, 0)
    .pop()
    .pop();
}
/** It stands open a crack, or wide while there is steam to be made. */
function fireDoor(b: Boxes, fire: number, flicker: number) {
  const r = b.rig;
  const day = b.light;
  if (fire > 0) {
    b.light = [0.5 + 0.35 * flicker * fire, 0.4 + 0.2 * flicker * fire, 0.2, 0];
    r.box(0.42, 0.3, 0.04, '#ff9a3c', FIREBOX.x, FIREBOX.y, FIREBOX.z + 0.035);
    r.box(0.26, 0.16, 0.05, '#ffd76a', FIREBOX.x, FIREBOX.y - 0.04, FIREBOX.z + 0.04);
    b.light = day;
  } else {
    r.box(0.42, 0.3, 0.04, '#15161b', FIREBOX.x, FIREBOX.y, FIREBOX.z + 0.035);
  }
  for (const s of both)
    r.box(0.1 + 0.12 * (1 - fire), 0.36, 0.05, SOOT, s * (0.27 - 0.06 * (1 - fire)), FIREBOX.y, FIREBOX.z + 0.08);
}
