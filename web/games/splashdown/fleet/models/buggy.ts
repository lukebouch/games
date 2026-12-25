// A dune buggy: a cage of white bars on four fat tyres.
import type { Rig } from '../../../../kit/three/rig.ts';
import { WHEELS } from '../craft.ts';
import { BOOST } from '../drive.ts';
import {
  DARK,
  EIGHTH,
  GREY,
  LAMP,
  ORANGE,
  RED,
  SIDES,
  STEEL,
  STOP,
  TAIL,
  WHITE,
  flag,
  helm,
  ink,
  wheel,
  yellow,
  type Look,
  type Wheel,
} from './parts.ts';

const [TRACK, FRONT, BACK] = WHEELS.buggy!;
const FRONTS: Wheel = { big: 0.36, wide: 0.26, hub: yellow };
const BACKS: Wheel = { big: 0.43, wide: 0.38, hub: yellow };
const SPARE: Wheel = { big: 0.3, wide: 0.2, hub: yellow };
/** Each wheel, and how far to the right and ahead it is. */
const CORNERS = [
  [FRONTS, -TRACK, FRONT],
  [FRONTS, TRACK, FRONT],
  [BACKS, -TRACK, BACK],
  [BACKS, TRACK, BACK],
] as const;

export function buggy(r: Rig, l: Look, c: string) {
  const { far } = l;
  CORNERS.forEach(([tyre, x, ahead], i) => {
    const y = tyre.big + l.drop[i];
    const steer = i < 2 ? l.steer * 0.55 : 0;
    r.push().move(x, y, -ahead);
    wheel(r, tyre, steer, l.spin / tyre.big, far);
    r.pop();
    if (!far) spring(r, tyre, x, y, -ahead, steer, l.spin);
  });
  // It shivers while it is running.
  r.push().move(0, l.manned ? Math.sin(l.t * 60) * 0.004 : 0, 0);
  body(r, c);
  for (const s of SIDES) {
    r.up(0.2, 0.3, 0.9, c, s * 0.58, 0.42, 0.06).up(0.21, 0.06, 0.92, WHITE, s * 0.58, 0.58, 0.06);
    bars(r, s, far > 1 ? 0.08 : 0.065);
    if (far < 2) side(r, s, c, l.gas < -0.1);
  }
  top(r, c, far > 1 ? 0.08 : 0.065);
  // Its engine is out in the open at the back.
  r.up(0.62, 0.36, 0.56, STEEL, 0, 0.66, 1.1).up(0.3, 0.22, 0.4, RED, 0, 1, 1.08);
  if (far < 2) {
    for (const s of SIDES) pipe(r, l, s);
    r.push().move(-0.36, 1, -0.24);
    helm(r, l.steer, 0.5, 0.15);
    r.pop();
    lamps(r);
  }
  if (!far) trim(r, l);
  r.pop();
}
/** The knobbles on a tyre at `x`, `y`, `z`, and the arms and the spring that hold it. */
function spring(r: Rig, { big, wide }: Wheel, x: number, y: number, z: number, steer: number, spin: number) {
  const s = Math.sign(x);
  r.push()
    .move(x, y, z)
    .ry(-steer)
    .rx(-spin / big);
  for (let j = 0; j < 8; j++) r.rx(EIGHTH).box(wide * 1.04, 0.05, 0.1, '#20242c', 0, big * 0.96, 0);
  r.pop();
  r.limb(s * 0.4, 0.46, z - 0.14, x - s * wide * 0.5, y, z, 0.05, STEEL)
    .limb(s * 0.4, 0.46, z + 0.16, x - s * wide * 0.5, y, z, 0.05, STEEL)
    .limb(s * 0.46, 0.86, z, x - s * wide * 0.62, y + 0.05, z, 0.09, RED)
    .limb(s * 0.45, 0.88, z, x - s * wide * 0.55, y + 0.1, z, 0.045, GREY);
}
/** A tub and a nose that drops away. */
function body(r: Rig, c: string) {
  r.up(1.02, 0.32, 1.9, c, 0, 0.36, 0.12)
    .up(0.86, 0.3, 0.6, c, 0, 0.4, -1.1)
    .up(0.62, 0.2, 0.32, c, 0, 0.42, -1.5)
    .up(1.06, 0.07, 1.92, DARK, 0, 0.32, 0.12);
}
/** The cage over it, on one side. */
function bars(r: Rig, s: number, thick: number) {
  r.limb(s * 0.52, 0.66, -0.62, s * 0.47, 1.84, -0.16, thick, WHITE)
    .limb(s * 0.47, 1.84, -0.16, s * 0.47, 1.88, 0.66, thick, WHITE)
    .limb(s * 0.47, 1.88, 0.66, s * 0.56, 0.7, 1.24, thick, WHITE)
    .limb(s * 0.5, 1.3, 0.92, s * 0.54, 0.72, 0.28, thick, WHITE);
}
/** What is on one side near to: mudguards, lamps and a seat like a bucket. */
function side(r: Rig, s: number, c: string, brakes: boolean) {
  // Mudguards, front lamps, back lamps.
  r.push()
    .move(s * TRACK, 0.82, -FRONT)
    .rx(-0.12)
    .box(0.28, 0.04, 0.5, c)
    .pop()
    .push()
    .move(s * TRACK, 0.98, -BACK)
    .rx(0.1)
    .box(0.4, 0.04, 0.6, c)
    .pop();
  r.box(0.16, 0.16, 0.08, ink, s * 0.3, 0.7, -1.42)
    .box(0.12, 0.12, 0.09, LAMP, s * 0.3, 0.7, -1.43)
    .box(0.12, 0.08, 0.05, brakes ? STOP : TAIL, s * 0.42, 0.74, 1.42);
  // Seats like buckets.
  r.up(0.44, 0.12, 0.46, ink, s * 0.36, 0.54, 0.24)
    .push()
    .move(s * 0.36, 0.64, 0.5)
    .rx(-0.14)
    .up(0.44, 0.62, 0.1, ink)
    .up(0.1, 0.62, 0.11, RED)
    .up(0.26, 0.18, 0.09, ink, 0, 0.62, 0)
    .pop();
}
/** Its roof, and the bars that run across. */
function top(r: Rig, c: string, thick: number) {
  r.up(0.98, 0.05, 0.7, c, 0, 1.87, 0.24)
    .box(1, thick, thick, WHITE, 0, 1.84, -0.16)
    .box(1, thick, thick, WHITE, 0, 1.88, 0.66)
    .box(1.04, thick, thick, WHITE, 0, 1.3, 0.94);
}
/** An exhaust that spits when it boosts, and the fins of the engine beside it. */
function pipe(r: Rig, l: Look, s: number) {
  r.limb(s * 0.24, 0.84, 1.36, s * 0.3, 0.98, 1.56, 0.09, GREY)
    .limb(s * 0.3, 0.98, 1.56, s * 0.34, 1.34, 1.62, 0.1, GREY)
    .box(0.13, 0.05, 0.13, ink, s * 0.34, 1.38, 1.62);
  if (l.on & BOOST) {
    const f = 0.8 + Math.sin(l.t * 70 + s) * 0.3;
    r.push()
      .move(s * 0.34, 1.4, 1.64)
      .rx(0.5)
      .up(0.13, 0.3 * f, 0.13, ORANGE)
      .up(0.08, 0.46 * f, 0.08, yellow)
      .pop();
  }
  for (let i = 0; i < 3; i++) r.box(0.12, 0.03, 0.34, GREY, s * 0.36, 0.74 + i * 0.08, 1.1);
}
/** A row of them on the roof. */
function lamps(r: Rig) {
  for (let i = 0; i < 4; i++)
    r.box(0.17, 0.15, 0.08, ink, -0.36 + i * 0.24, 1.98, -0.12).box(
      0.12,
      0.1,
      0.09,
      LAMP,
      -0.36 + i * 0.24,
      1.98,
      -0.13,
    );
}
/** A bar on its nose, stripes, its number, a spare wheel, the dash and a flag. */
function trim(r: Rig, l: Look) {
  r.limb(-0.34, 0.42, -1.66, 0.34, 0.42, -1.66, 0.06, GREY)
    .limb(-0.34, 0.42, -1.66, -0.3, 0.76, -1.56, 0.06, GREY)
    .limb(0.34, 0.42, -1.66, 0.3, 0.76, -1.56, 0.06, GREY)
    .limb(-0.3, 0.76, -1.56, 0.3, 0.76, -1.56, 0.06, GREY);
  for (const x of [-0.13, 0.13]) r.up(0.1, 0.012, 0.6, WHITE, x, 0.7, -1.1).up(0.1, 0.012, 0.32, WHITE, x, 0.62, -1.5);
  for (const s of SIDES)
    r.box(0.012, 0.26, 0.3, WHITE, s * 0.686, 0.57, 0.06)
      .box(0.014, 0.05, 0.16, ink, s * 0.69, 0.65, 0.06)
      .box(0.014, 0.18, 0.05, ink, s * 0.69, 0.55, 0.06 - s * 0.05);
  // A spare wheel on the back.
  r.push().move(0, 1.12, 1.4).rx(0.2);
  wheel(r, SPARE, Math.PI / 2, 0.3, 1);
  r.pop();
  r.limb(-0.36, 0.98, -0.26, -0.36, 0.72, -0.6, 0.05, ink)
    .up(0.94, 0.14, 0.12, ink, 0, 0.68, -0.62)
    .box(0.1, 0.1, 0.02, WHITE, -0.36, 0.8, -0.56)
    .box(0.1, 0.1, 0.02, RED, 0.1, 0.78, -0.56);
  r.push().move(0.5, 0.7, 1.2);
  flag(r, 2.1, ORANGE, l.speed, l.t, yellow);
  r.pop();
}
