// A little yellow submarine with a bubble on top.
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BLUE,
  BRASS,
  DARK,
  EIGHTH,
  GLASS,
  GREY,
  LAMP,
  RED,
  SIDES,
  TEAL,
  flag,
  helm,
  yellow,
  type Look,
} from './parts.ts';

const TRIM = RED;
/** The lower ribs of its bubble: from how far out and how high, to how far out and how high. */
const RIBS = [
  [0.74, 0.28, 0.72, 0.8],
  [0.66, 0.8, 0.5, 1.14],
] as const;

/** `glass` draws the bubble, which is see-through. */
export function sub(r: Rig, l: Look, c: string, glass: Rig | null) {
  const { far } = l;
  hull(r, c);
  propeller(r, l);
  bubble(r, glass);
  // Two big lamps for the dark.
  for (const s of SIDES)
    r.box(0.36, 0.36, 0.3, DARK, s * 0.72, 0.02, -1.42).box(0.27, 0.27, 0.32, LAMP, s * 0.72, 0.02, -1.44);
  if (far > 1) return;
  // Round windows down its sides, and a periscope that looks about.
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++)
      r.box(0.05, 0.44, 0.3, BRASS, s * 1.01, -0.36, -0.7 + i * 0.78)
        .box(0.052, 0.3, 0.44, BRASS, s * 1.01, -0.36, -0.7 + i * 0.78)
        .box(0.07, 0.28, 0.28, GLASS, s * 1.01, -0.36, -0.7 + i * 0.78);
  }
  r.push()
    .move(0.3, 0.2, 0.92)
    .ry(Math.sin(l.t * 0.6) * 0.9)
    .up(0.11, 0.98, 0.11, GREY)
    .box(0.17, 0.17, 0.3, GREY, 0, 1.02, -0.08)
    .box(0.12, 0.12, 0.05, BLUE, 0, 1.02, -0.24)
    .pop();
  if (far) return;
  cabin(r, l);
}
function hull(r: Rig, c: string) {
  // Fat and round: three boxes across each other, tapering at both ends.
  r.box(2, 0.9, 3, c, 0, -0.42, 0.24).box(1.5, 1.24, 3, c, 0, -0.42, 0.24).box(1.76, 1.08, 2.9, c, 0, -0.42, 0.24);
  r.box(1.6, 0.9, 0.4, c, 0, -0.42, -1.44)
    .box(1.1, 0.62, 0.3, c, 0, -0.42, -1.74)
    .box(1.5, 0.92, 0.36, c, 0, -0.4, 1.9)
    .box(1, 0.66, 0.34, c, 0, -0.38, 2.2);
  r.box(2.04, 0.3, 0.2, TRIM, 0, -0.42, 1.1)
    .box(1.54, 1.28, 0.2, TRIM, 0, -0.42, 1.1)
    .box(1.8, 1.12, 0.2, TRIM, 0, -0.42, 1.1);
  // Fins like a cross.
  r.box(0.1, 1.5, 0.5, TRIM, 0, -0.3, 2.2).box(1.9, 0.1, 0.5, TRIM, 0, -0.38, 2.2);
}
/** In a ring. */
function propeller(r: Rig, l: Look) {
  r.push()
    .move(0, -0.38, 2.48)
    .rz(l.spin * 2.4);
  for (let i = 0; i < 2; i++) r.rz(EIGHTH * 2).box(0.72, 0.16, 0.06, BRASS);
  r.box(0.16, 0.16, 0.16, BRASS).pop();
  if (l.far < 2) {
    for (let i = 0; i < 8; i++)
      r.push()
        .move(0, -0.38, 2.48)
        .rz(i * EIGHTH)
        .box(0.4, 0.06, 0.18, GREY, 0, 0.46, 0)
        .pop();
  }
}
/** The rim of the bubble, its ribs and its hatch. */
function bubble(r: Rig, glass: Rig | null) {
  r.box(1.7, 0.1, 1.9, BRASS, 0, 0.24, -0.45).box(1.56, 0.11, 1.76, DARK, 0, 0.245, -0.45);
  for (const s of SIDES) {
    for (const e of SIDES) {
      for (const [x, y, x1, y1] of RIBS)
        r.limb(s * x, y, -0.45 + e * (x + 0.08), s * x1, y1, -0.45 + e * (x1 + 0.06), 0.05, BRASS);
    }
  }
  for (const s of SIDES) {
    for (const e of SIDES) r.limb(s * 0.5, 1.14, -0.45 + e * 0.56, s * 0.18, 1.28, -0.45 + e * 0.18, 0.05, BRASS);
  }
  r.box(0.4, 0.09, 0.4, BRASS, 0, 1.3, -0.45).box(0.18, 0.08, 0.18, TRIM, 0, 1.37, -0.45);
  if (glass) glass.box(1.5, 0.62, 1.66, GLASS, 0, 0.58, -0.45).box(1.16, 0.3, 1.3, GLASS, 0, 1.04, -0.45);
}
/** Pipes, rivets, the dials, the wheel and a flag. */
function cabin(r: Rig, l: Look) {
  for (const s of SIDES) {
    r.box(0.09, 0.09, 1.2, GREY, s * 0.62, 0.24, 1.2).box(0.14, 0.2, 0.14, GREY, s * 0.62, 0.2, 0.64);
    for (let i = 0; i < 6; i++) r.box(0.05, 0.05, 0.05, BRASS, s * 0.78, 0.13, -1 + i * 0.5);
  }
  r.box(0.7, 0.42, 0.42, DARK, 0, 0.36, -0.98)
    .box(0.12, 0.12, 0.05, TEAL, -0.2, 0.5, -0.76)
    .box(0.12, 0.12, 0.05, yellow, 0, 0.5, -0.76)
    .box(0.12, 0.12, 0.05, RED, 0.2, 0.5, -0.76);
  r.push().move(-0.36, 0.3, -0.86);
  helm(r, l.steer, 0.3, 0.15);
  r.pop();
  r.push().move(-0.5, 0.2, 1.5);
  flag(r, 0.7, RED, l.speed, l.t);
  r.pop();
}
