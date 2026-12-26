// The townsfolk and their toys all share one batch. +X is the direction
// of travel, +Y is up, and the origin sits at the road or water surface.
import { Vector3 } from 'three';
import type { Rig } from '../kit/three/rig.ts';

const ink = '#253446';
const cream = '#fff1c9';
const wood = '#a15532';
const skin = '#ffbe83';
const gold = '#ffbe30';
const sides = [-1, 1];

function contact(r: Rig, shade: Rig | undefined, width: number, depth: number) {
  if (!shade) return;
  shade.reset().m.set(r.m);
  shade.box(width, 0.004, depth, '#000', 0, 0.012);
}

/** A peg doll from the waist up, looking about as they go. */
function doll(r: Rig, coat: string, hat: string, glance: number, brim = false) {
  r.up(0.48, 0.64, 0.69, coat)
    .box(0.49, 0.12, 0.7, cream, 0, 0.54)
    .push()
    .move(0, 0.618, 0)
    .ry(glance)
    .rz(0.04 * Math.cos(5 * glance))
    .up(0.6, 0.57, 0.65, skin)
    .box(0.19, 0.42, 0.68, '#674130', -0.23, 0.34)
    .box(0.13, 0.11, 0.14, skin, 0.33, 0.2);
  for (const side of sides) r.box(0.04, 0.088, 0.073, ink, 0.3, 0.28, side * 0.17);
  r.box(brim ? 1.03 : 0.86, 0.095, brim ? 1.02 : 0.74, hat, brim ? 0 : 0.07, 0.565).box(
    0.66,
    0.22,
    0.72,
    hat,
    -0.03,
    0.7,
  );
  if (brim) r.box(0.68, 0.083, 0.74, coat, -0.03, 0.65);
  r.pop();
}

function driver(r: Rig, t: number, farmer: boolean) {
  doll(r, farmer ? '#356997' : '#0b847f', farmer ? gold : '#ea5739', 0.34 * Math.sin(t * 1.65), farmer);
  for (const side of sides) {
    const z = 0.35 * side;
    r.limb(0.04, 0.38, z, 0.56, 0.24, z, 0.22, farmer ? '#356997' : '#0b847f').box(
      0.22,
      0.21,
      0.21,
      skin,
      0.62,
      0.24,
      z,
    );
  }
  r.box(0.09, 0.1, 1, ink, 0.66, 0.25);
}

/** Broad tyres with a turning square hub and a painted pin. */
function axle(r: Rig, x: number, z: number, radius: number, s: number, steer = 0) {
  for (const side of sides) {
    r.push()
      .move(x, radius, side * z)
      .ry(steer)
      .scale(radius)
      .box(1.53, 2, 0.6, ink)
      .box(2, 1.53, 0.58, ink)
      .rz(-s / radius)
      .box(1.05, 1.05, 0.65, gold)
      .box(0.29, 0.29, 0.68, cream, 0.23, 0.23)
      .pop();
  }
}

export function van(r: Rig, paint: string, s: number, turn: number, camper: boolean, shade?: Rig) {
  // Short wheelbase for the hairpins. The camper takes the narrow mountain
  // roads, so its wheels cover more revolutions for the same distance.
  if (camper) {
    r.scale(0.86);
    s /= 0.86;
  }
  contact(r, shade, 6.3, 3.2);
  axle(r, -1.24, 0.94, 0.54, s);
  axle(r, 1.24, 0.94, 0.54, s, 1.58 * turn);
  r.move(0, 0.018 * Math.sin(s * 4), 0)
    .rx(0.135 * turn)
    .box(4.68, 0.36, 1.86, ink, 0, 0.77)
    .box(4.68, 0.72, 2, paint, 0, 1.29)
    .box(4.84, 0.15, 2.06, cream, 0, 1.54)
    .box(4.96, 0.2, 2.14, cream, 0, 0.81)
    .box(0.16, 0.34, 0.98, ink, 2.34, 1.15)
    .box(0.17, 0.075, 0.83, cream, 2.35, 1.16)
    .box(0.14, 1.16, 1.97, paint, 0.44, 2.16)
    .box(1.74, 0.18, 2.13, cream, 1.2, 2.82)
    .box(1.43, 0.11, 1.88, paint, 1.17, 2.96);
  for (const side of sides) {
    r.box(0.12, 1.25, 0.12, paint, 1.92, 2.2, side * 0.91)
      .box(0.28, 0.26, 0.32, '#ffed8f', 2.28, 1.21, side * 0.76)
      .box(0.17, 0.32, 0.23, '#da412f', -2.31, 1.22, side * 0.74)
      .box(0.34, 0.31, 0.19, ink, 1.82, 1.89, side * 1.1);
  }
  r.push().move(1.03, 1.48, 0).scale(0.87);
  driver(r, s * 0.22, false);
  r.pop();
  if (camper) {
    r.box(2.83, 1.22, 2, paint, -1, 2.17).box(2.9, 0.19, 2.12, cream, -1, 2.82);
    for (let i = 0; i < 3; i++) r.box(0.72, 0.82, 2.042, '#31627b', -1.89 + 0.89 * i, 2.18);
    r.box(2.4, 0.13, 1.38, ink, -0.88, 2.98)
      .box(1, 0.58, 1.28, '#2ca89e', -1.52, 3.32)
      .box(0.87, 0.41, 1.34, '#c36238', -0.44, 3.24);
    for (const x of [-1.52, -0.44]) r.box(0.11, x < -1 ? 0.62 : 0.48, 1.39, cream, x, x < -1 ? 3.33 : 3.24);
  } else {
    // A letter painted on either side of the post van.
    r.box(2.85, 1.75, 2.1, paint, -1, 2.35)
      .box(2.91, 0.16, 2.15, cream, -1, 3.29)
      .box(1.54, 0.94, 2.13, cream, -1, 2.38);
    for (const side of sides)
      r.push()
        .move(-1, 2.33, 0)
        .rz(side * 0.53)
        .box(0.86, 0.11, 2.16, '#df5433', side * 0.39)
        .pop();
  }
}

/** What a trailer carries, and how far back it is hitched. */
type Load = { hay: boolean; hitch: number };
const BALES: Load = { hay: true, hitch: -1.85 };
const CANVAS: Load = { hay: false, hitch: -1.42 };

/** A pinned drawbar. Aim the trailer's axle at a point on the track behind
 * the hitch rather than rotating the whole load rigidly with the tow vehicle. */
function wagon(r: Rig, paint: string, s: number, back: Vector3, { hay, hitch }: Load, shade?: Rig) {
  r.push().move(hitch, 0, 0);
  const dx = r.m[9] - back.x;
  const dz = r.m[11] - back.z;
  r.ry(Math.atan2(-dz, dx) - Math.atan2(-r.m[2], r.m[0])).move(-2.51, 0, 0);
  contact(r, shade, 4.4, 3.1);
  r.box(2.55, 0.19, 0.24, wood, 1.24, 0.71).box(2.65, 0.23, 1.86, wood, 0, 0.85).box(2.76, 0.38, 1.92, paint, 0, 1.12);
  axle(r, 0, 0.91, 0.56, s);
  if (hay) {
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.62;
      const y = i ? 1.73 : 2.57;
      r.box(1.17, 0.87, 1.73, i === 1 ? '#e79d32' : '#f4bd3b', x, y);
      for (const side of sides) r.box(1.2, 0.91, 0.1, '#ac6536', x, y, side * 0.52);
    }
  } else {
    for (const side of sides) r.box(2.64, 0.62, 0.17, wood, 0, 1.43, side * 0.86);
    r.box(2.18, 1.36, 1.76, cream, -0.21, 2.3).box(2.18, 0.37, 1.32, cream, -0.21, 3.07);
    for (const x of [-0.94, 0.48]) r.box(0.12, 1.89, 1.8, '#bb7239', x, 2.36);
    r.push().move(1.17, 1.56, 0);
    driver(r, s * 0.4, true);
    r.pop();
  }
  r.pop();
}

export function tractor(r: Rig, paint: string, t: number, s: number, turn: number, back: Vector3, shade?: Rig) {
  wagon(r, paint, s, back, BALES, shade);
  contact(r, shade, 5.5, 3.5);
  r.box(3.79, 0.41, 1.4, ink, 0, 0.81)
    .box(2.21, 1.15, 1.46, paint, 0.68, 1.48)
    .box(2.26, 0.14, 1.54, cream, 0.7, 1.89)
    .box(0.18, 0.75, 1, ink, 1.75, 1.43)
    .box(0.19, 1.42, 0.19, ink, 1.05, 2.56, 0.45)
    .box(0.32, 0.16, 0.3, ink, 1.03, 3.25, 0.45);
  for (const side of sides) {
    r.box(0.23, 0.25, 0.27, cream, 1.78, 1.82, side * 0.58).box(1.82, 0.18, 0.68, paint, -1, 1.86, side * 0.96);
  }
  axle(r, -1, 1, 0.86, s);
  axle(r, 1.25, 0.91, 0.55, s, 1.65 * turn);
  r.move(-1, 1.08, 0).box(0.22, 0.83, 1.04, ink, -0.41, 0.48).box(0.89, 0.22, 1, ink, 0, 0.22);
  r.move(0, 0.35 + 0.025 * Math.sin(7 * t), 0);
  driver(r, t, true);
}

export function cart(r: Rig, paint: string, t: number, s: number, back: Vector3, shade?: Rig) {
  wagon(r, paint, s, back, CANVAS, shade);
  const step = 3.35 * s;
  contact(r, shade, 3.9, 1.9);
  for (const side of sides) {
    r.box(2, 0.13, 0.14, wood, -0.55, 0.79, side * 0.62);
    for (const pair of sides) {
      const stride = Math.sin(step + pair * 0.69) * side;
      r.push()
        .move(0.71 * pair, 1.07, 0.3 * side)
        .rz(0.37 * stride)
        .box(0.26, 0.78, 0.25, wood, 0, -0.32)
        .box(0.28, 0.23, 0.27, cream, 0, -0.81)
        .box(0.34, 0.21, 0.29, ink, 0.03, -0.963)
        .pop();
    }
  }
  r.move(0, 0.036 * Math.sin(2 * step), 0)
    .box(2.09, 0.92, 1, wood, 0, 1.32)
    .box(0.63, 1, 1.11, paint, -0.13, 1.37)
    .box(0.27, 1.04, 1.08, cream, 0.45, 1.35)
    .push()
    .move(-0.99, 1.72, 0)
    .rz(-0.6)
    .ry(0.23 * Math.sin(3 * t))
    .box(0.33, 1.16, 0.34, ink, 0, -0.51)
    .pop()
    .move(0.79, 1.61, 0)
    .rz(0.085 * Math.sin(step))
    .box(0.65, 1.38, 0.69, wood, 0.1, 0.35)
    .box(0.32, 1.19, 0.74, ink, -0.23, 0.51)
    .box(0.95, 0.72, 0.73, wood, 0.34, 1)
    .box(0.49, 0.52, 0.6, cream, 0.89, 0.87)
    .box(0.15, 0.14, 0.76, ink, 0.47, 1.09)
    .box(0.13, 0.76, 0.77, paint, 0.73, 1);
  for (const side of sides) r.box(0.23, 0.42, 0.2, wood, 0.05, 1.44, side * 0.25);
}

export function porter(r: Rig, paint: string, t: number, s: number, shade?: Rig) {
  const stride = s * 4.8;
  const sway = Math.sin(stride);
  contact(r, shade, 1.6, 1.3);
  for (const side of sides) {
    r.push()
      .move(0, 0.69, side * 0.175)
      .rz(side * sway * 0.46)
      .box(0.26, 0.56, 0.26, ink, 0, -0.26)
      .box(0.39, 0.18, 0.3, wood, 0.04, -0.59)
      .pop();
  }
  r.move(0, 0.67 + 0.025 * Math.cos(stride * 2), 0).rx(0.05 * sway);
  doll(r, paint, gold, 0.44 * Math.sin(0.8 * t), true);
  r.box(0.8, 0.2, 0.24, paint, 0, 0.42, 0.39)
    .box(0.2, 0.23, 0.25, skin, 0.46, 0.49, 0.39)
    .box(0.22, 0.65, 0.23, paint, 0.04, 0.21, -0.39)
    .box(0.24, 0.23, 0.25, skin, 0.04, -0.15, -0.39)
    .move(0, 0.55, 0.42)
    .rz(0.072 * Math.sin(stride * 2))
    .box(2.6, 0.09, 0.11, wood);
  for (const side of sides) {
    r.push()
      .move(1.1 * side, 0, 0)
      .rz(-0.12 * sway)
      .box(0.06, 0.62, 0.06, ink, 0, -0.31)
      .box(0.67, 0.46, 0.65, '#c77839', 0, -0.77)
      .box(0.72, 0.11, 0.7, gold, 0, -0.58)
      .box(0.38, 0.23, 0.45, '#69993a', 0, -0.49)
      .pop();
  }
}

type Track = { at(distance: number, out: Vector3): Vector3 };

export function boat(r: Rig, paint: string, t: number, s: number, turn: number, path: Track) {
  const water = r.m[10];
  hull(r, paint, t, turn);
  r.push().move(0.37, 1.62, 0);
  driver(r, t, false);
  r.pop();
  angler(r, t, water);
  wake(r, t, s, path);
}
function hull(r: Rig, paint: string, t: number, turn: number) {
  r.move(0, 0.067 * Math.sin(t * 1.57), 0)
    .rx(0.049 * Math.sin(t * 2.1) + 0.48 * turn)
    .rz(0.03 * Math.cos(t * 1.63))
    .box(5.76, 1.34, 2.45, paint, 0, 0.34)
    .box(5.86, 0.2, 2.54, cream, 0, 0.85)
    .box(1, 1.24, 1.82, paint, 3, 0.47)
    .box(1.05, 0.24, 1.91, cream, 3, 0.97)
    .box(0.59, 1.29, 1.1, paint, 3.65, 0.58)
    .box(0.63, 0.25, 1.15, cream, 3.65, 1.09)
    .box(5.46, 0.16, 2.24, '#df9650', 0, 1.07)
    .box(0.67, 0.83, 0.71, ink, -3.03, 0.7)
    .box(1.96, 0.56, 2.22, cream, 0.41, 1.38)
    .box(2.6, 0.22, 2.7, cream, 0.31, 3.23)
    .box(2.38, 0.19, 2.49, paint, 0.31, 3.42)
    .box(0.12, 1.33, 0.12, wood, 0.27, 4.02)
    .push()
    .move(0.27, 4.38, 0)
    .ry(0.23 * Math.sin(5 * t))
    .box(1, 0.54, 0.1, gold, -0.54)
    .pop();
  for (const side of sides) {
    for (const x of [-0.56, 1.35]) r.box(0.13, 1.6, 0.13, wood, x, 2.4, side * 0.99);
    for (const x of [-1.72, 1.62])
      r.box(0.36, 0.91, 0.32, cream, x, 0.83, side * 1.28).box(0.38, 0.28, 0.34, '#f67432', x, 0.8, side * 1.28);
  }
}
/** A fisherman trailing a long rod off the stern. */
function angler(r: Rig, t: number, water: number) {
  const tug = 0.14 * Math.sin(2.3 * t) + 0.06 * Math.sin(7 * t);
  r.box(0.92, 0.54, 0.9, wood, -1.72, 1.41)
    .move(-1.72, 1.68, 0)
    .ry(Math.PI)
    .rz(-tug * 0.46);
  doll(r, '#225c88', gold, 0.24 * Math.sin(t), true);
  for (const side of sides)
    r.box(0.73, 0.22, 0.23, '#225c88', 0.24, 0.42, side * 0.39).box(0.23, 0.2, 0.23, skin, 0.64, 0.42, side * 0.39);
  r.move(0.65, 0.42, 0.39)
    .rz(0.37 + tug)
    .box(3.09, 0.075, 0.075, wood, 1.49)
    .move(3, 0, 0)
    .rz(-0.37 - tug);
  const drop = (water - r.m[10] - r.m[1] * 1.78) / r.m[4];
  r.limb(0, 0, 0, 1.78, drop, 0, 0.035, '#d7eeea')
    .move(1.78, drop, 0)
    .box(0.19, 0.18, 0.2, '#ef522e', 0, 0.12)
    .box(0.21, 0.12, 0.21, cream);
}
const from = new Vector3();
const to = new Vector3();
/** Trails that follow where the hull was, including into a turn. */
function wake(r: Rig, t: number, s: number, path: Track) {
  for (let j = 0; j < 6; j++) {
    const d = (j + ((1.8 * t) % 1)) / 6;
    if (d === 0) continue;
    path.at(s - 2.8 - 9.2 * d, from);
    path.at(s - 1.9 - 9.2 * d, to);
    r.reset()
      .move(from.x, from.y + 0.038, from.z)
      .ry(Math.atan2(from.z - to.z, to.x - from.x));
    for (const side of sides)
      r.push()
        .move(0, 0, side * (1.03 + 2.32 * d))
        .ry(side * 0.24)
        .scale(Math.sin(Math.PI * d))
        .box(1.96, 0.062, 0.31, j < 3 ? '#d3fff6' : '#8fcfda')
        .pop();
  }
}
