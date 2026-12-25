// A speedboat for four, with an outboard and an arch full of speakers.
import type { Rig } from '../../../../kit/three/rig.ts';
import {
  BLUE,
  DARK,
  EIGHTH,
  GLASS,
  GREY,
  LAMP,
  RED,
  SIDES,
  STEEL,
  WHITE,
  WOOD,
  cream,
  flag,
  helm,
  ink,
  type Look,
} from './parts.ts';

/** The steps its bow narrows in: how wide each is, how far along, and how long. */
const BOW = [
  [2.16, -1, 0.62],
  [1.94, -1.5, 0.5],
  [1.6, -1.94, 0.42],
  [1.16, -2.32, 0.36],
  [0.62, -2.64, 0.3],
] as const;
/** Where its seats are, across and along. */
const ACROSS = [-0.45, 0.45];
const ALONG = [0.3, 1.5];
const CLEATS = [
  [-0.86, -1.1],
  [0.86, -1.1],
  [-1, 2.4],
  [1, 2.4],
] as const;

export function speedboat(r: Rig, l: Look, c: string) {
  const { far } = l;
  hull(r, c, far ? WHITE : WOOD);
  outboard(r, l, c);
  for (const x of ACROSS) {
    for (const z of ALONG) {
      if (far > 1) r.up(0.6, 0.8, 0.2, c, x, 0.1, z + 0.24);
      else seat(r, c, x, z);
    }
  }
  windscreen(r);
  if (far > 1) return;
  arch(r, c);
  if (far) return;
  dash(r, l);
  deck(r);
  r.push().move(0.9, 0.66, 2.6);
  flag(r, 0.9, c, l.speed, l.t);
  r.pop();
}
function hull(r: Rig, c: string, rail: string) {
  // The bottom, then the sides of the cockpit with a floor between them, and a bow in steps that come up as they
  // narrow.
  r.up(1.8, 0.4, 3.9, WHITE, 0, -0.42, 0.7)
    .up(1.2, 0.2, 3.7, c, 0, -0.52, 0.6)
    .up(1.96, 0.1, 3.4, WOOD, 0, -0.06, 0.95);
  for (const s of SIDES)
    r.up(0.16, 0.66, 3.5, WHITE, s * 1, -0.04, 0.96)
      .up(0.03, 0.2, 3.5, c, s * 1.09, 0.22, 0.96)
      .up(0.2, 0.05, 3.52, rail, s * 1, 0.62, 0.96);
  r.up(2.16, 0.66, 0.2, WHITE, 0, -0.04, 2.62).up(2.18, 0.2, 0.05, c, 0, 0.22, 2.72);
  BOW.forEach(([w, z, d], i) => {
    r.up(w, 0.68, d, WHITE, 0, -0.04 + i * 0.012, z)
      .up(w + 0.03, 0.2, d + 0.04, c, 0, 0.22 + i * 0.03, z)
      .up(w * 0.72, 0.34 - i * 0.05, d, WHITE, 0, -0.38 + i * 0.09, z);
  });
}
/** An outboard that turns with the wheel, its propeller going round. */
function outboard(r: Rig, l: Look, c: string) {
  r.push()
    .move(0, 0, 2.76)
    .ry(l.steer * 0.45)
    .up(0.54, 0.46, 0.5, c, 0, 0.56, 0.18)
    .up(0.5, 0.14, 0.46, WHITE, 0, 1, 0.18)
    .up(0.24, 1, 0.24, DARK, 0, -0.42, 0.18)
    .up(0.3, 0.05, 0.5, DARK, 0, -0.34, 0.24);
  if (!l.far) {
    r.up(0.56, 0.08, 0.52, WHITE, 0, 0.7, 0.18)
      .push()
      .move(0, -0.52, 0.46)
      .rz(l.spin * 3)
      .box(0.42, 0.09, 0.04, GREY)
      .box(0.09, 0.42, 0.04, GREY)
      .pop();
  }
  r.pop();
}
function seat(r: Rig, c: string, x: number, z: number) {
  r.up(0.36, 0.38, 0.34, GREY, x, 0.02, z)
    .up(0.62, 0.13, 0.52, cream, x, 0.38, z)
    .up(0.64, 0.04, 0.54, c, x, 0.36, z)
    .push()
    .move(x, 0.46, z + 0.28)
    .rx(-0.12)
    .up(0.62, 0.52, 0.11, cream)
    .up(0.64, 0.06, 0.13, c, 0, 0.5, 0)
    .up(0.06, 0.5, 0.12, c, 0, 0.02, 0)
    .pop();
}
/** Only as high as leaves whoever drives in sight. */
function windscreen(r: Rig) {
  r.push()
    .move(0, 0.64, -0.62)
    .rx(0.62)
    .up(1.9, 0.4, 0.05, GLASS)
    .up(1.96, 0.05, 0.07, GREY, 0, 0.38, 0)
    .up(0.05, 0.4, 0.07, GREY)
    .pop();
  for (const s of SIDES)
    r.push()
      .move(s * 0.98, 0.64, -0.4)
      .ry(s * 0.1)
      .up(0.05, 0.26, 0.6, GLASS)
      .pop();
}
/** An arch over the back, and chrome round the bow. */
function arch(r: Rig, c: string) {
  for (const s of SIDES)
    r.limb(s * 1, 0.62, 2.3, s * 0.86, 1.62, 1.98, 0.09, c)
      .limb(s * 0.98, 0.64, -0.86, s * 0.9, 0.96, -1.3, 0.04, GREY)
      .limb(s * 0.9, 0.96, -1.3, s * 0.5, 0.98, -2.3, 0.04, GREY)
      .limb(s * 0.5, 0.98, -2.3, 0, 0.98, -2.64, 0.04, GREY)
      .up(0.04, 0.3, 0.04, GREY, s * 0.72, 0.66, -1.8);
  r.box(1.8, 0.1, 0.12, c, 0, 1.64, 1.96);
}
/** Speakers and a lamp on the arch, and the dials, the wheel and the throttle. */
function dash(r: Rig, l: Look) {
  for (const s of SIDES)
    r.box(0.3, 0.26, 0.22, ink, s * 0.5, 1.5, 1.96)
      .box(0.2, 0.18, 0.23, GREY, s * 0.5, 1.5, 1.96)
      .box(0.09, 0.07, 0.24, ink, s * 0.5, 1.5, 1.96);
  r.box(0.3, 0.12, 0.12, LAMP, 0, 1.75, 1.94)
    .up(2, 0.24, 0.3, DARK, 0, 0.42, -0.62)
    .box(0.12, 0.12, 0.02, WHITE, 0.24, 0.6, -0.46)
    .box(0.12, 0.12, 0.02, WHITE, 0.66, 0.6, -0.46);
  r.push().move(0.45, 0.72, -0.24);
  helm(r, l.steer, 0.4, 0.17);
  r.pop();
  r.limb(0.45, 0.7, -0.26, 0.45, 0.6, -0.52, 0.05, ink)
    .push()
    .move(0.8, 0.62, -0.3)
    .rx(-l.gas * 0.5)
    .up(0.04, 0.18, 0.04, GREY)
    .box(0.07, 0.07, 0.07, RED, 0, 0.2, 0)
    .pop();
}
/** Planks and stripes on the foredeck, cleats, a ring to throw and fenders over the side. */
function deck(r: Rig) {
  r.up(1.1, 0.02, 1, WOOD, 0, 0.66, -1.42);
  for (let i = 0; i < 4; i++) r.up(0.03, 0.025, 1, WHITE, -0.33 + i * 0.22, 0.66, -1.42);
  for (const [x, z] of CLEATS) r.up(0.05, 0.05, 0.05, STEEL, x, 0.66, z).up(0.05, 0.04, 0.2, STEEL, x, 0.7, z);
  for (let i = 0; i < 8; i++)
    r.push()
      .move(-0.62, 0.72, 2.44)
      .rx(-0.3)
      .rz(i * EIGHTH)
      .box(0.16, 0.08, 0.08, i & 1 ? RED : WHITE, 0, 0.18, 0)
      .pop();
  for (const z of [0.2, 1.6]) r.up(0.12, 0.34, 0.12, BLUE, -1.16, 0.1, z).up(0.02, 0.2, 0.02, WHITE, -1.14, 0.44, z);
}
