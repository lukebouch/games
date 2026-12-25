// A golf cart, with two benches, a striped roof and somebody’s clubs.
import type { Rig } from '../../../../kit/three/rig.ts';
import { WHEELS } from '../craft.ts';
import { HORN } from '../drive.ts';
import {
  BLUE,
  BRASS,
  DARK,
  GREY,
  LAMP,
  RED,
  SIDES,
  STEEL,
  STOP,
  TAIL,
  WHITE,
  WOOD,
  cream,
  flag,
  helm,
  ink,
  wheel,
  yellow,
  type Look,
  type Wheel,
} from './parts.ts';

const [TRACK, FRONT, BACK] = WHEELS.cart!;
const TYRES: Wheel = { big: 0.27, wide: 0.18, hub: WHITE };
/** How far to the right and ahead each wheel is. */
const CORNERS = [
  [-TRACK, FRONT],
  [TRACK, FRONT],
  [-TRACK, BACK],
  [TRACK, BACK],
] as const;
/** How many tassels the fringe has down a side, and how many of those are drawn from further off. */
const TASSELS = 9;
const FEWER = 4;
/** What the heads of the clubs in each bag are made of. */
const BAGS = [
  [WOOD, STEEL, STEEL, yellow],
  [STEEL, WOOD, STEEL, yellow],
] as const;

export function cart(r: Rig, l: Look, c: string) {
  const { far } = l;
  wheels(r, l);
  body(r, c);
  if (far > 1) {
    r.up(1.44, 0.1, 2.3, WHITE, 0, 2.02, 0.05).up(1.1, 0.5, 0.12, cream, 0, 0.8, 0.4);
    for (const x of [-0.6, 0.6]) r.up(0.05, 1.1, 0.05, GREY, x, 0.9, -0.85).up(0.05, 1.3, 0.05, GREY, x, 0.7, 1);
    return;
  }
  nose(r, c);
  sides(r, c, l.gas < -0.1 && l.speed > 0.3);
  bench(r, c, 0.06, 0.34);
  bench(r, c, 0.86, 1.14);
  roof(r, c);
  fringe(r, l, c);
  r.push().move(-0.33, 1.03, -0.44);
  helm(r, l.steer, 0.6, 0.17);
  r.pop();
  if (far) return;
  dash(r);
  horn(r, l.on & HORN ? 1 + Math.sin(l.t * 40) * 0.12 : 1);
  clubs(r, -0.3, RED, 0);
  clubs(r, 0.3, BLUE, 1);
  r.push().move(0.64, 2.05, 1.12);
  flag(r, 0.7, c, l.speed, l.t);
  r.pop();
}
function wheels(r: Rig, l: Look) {
  CORNERS.forEach(([x, ahead], i) => {
    r.push().move(x, TYRES.big + l.drop[i], -ahead);
    wheel(r, TYRES, i < 2 ? l.steer * 0.5 : 0, l.spin / TYRES.big, l.far);
    r.pop();
  });
}
/** A flat floor, a rounded nose and a box of a back end. */
function body(r: Rig, c: string) {
  r.up(1.16, 0.1, 1.5, DARK, 0, 0.24, -0.28)
    .up(1.2, 0.3, 0.4, c, 0, 0.34, -1.16)
    .up(1.08, 0.22, 0.34, c, 0, 0.62, -1.08)
    .up(1.2, 0.42, 0.98, c, 0, 0.26, 0.72)
    .up(1.24, 0.06, 1.02, WHITE, 0, 0.6, 0.72);
}
function nose(r: Rig, c: string) {
  r.push().move(0, 0.92, -0.98).rx(0.5).box(1.04, 0.07, 0.42, c).box(0.3, 0.075, 0.43, WHITE).pop();
  r.up(1.24, 0.1, 0.09, STEEL, 0, 0.28, -1.4).up(1.24, 0.1, 0.09, STEEL, 0, 0.28, 1.4);
}
/** Its lamps, the arches over its wheels, and the posts for its roof and rails beside its seats. */
function sides(r: Rig, c: string, brakes: boolean) {
  for (const s of SIDES) {
    r.box(0.2, 0.17, 0.06, ink, s * 0.4, 0.52, -1.35)
      .box(0.15, 0.12, 0.07, LAMP, s * 0.4, 0.52, -1.36)
      .box(0.14, 0.09, 0.05, brakes ? STOP : TAIL, s * 0.48, 0.52, 1.22);
    // Arches over its wheels.
    r.up(0.12, 0.07, 0.62, c, s * 0.62, 0.56, -FRONT).up(0.12, 0.07, 0.62, c, s * 0.62, 0.57, -BACK);
    // Posts for the roof, raked at the front.
    r.limb(s * 0.56, 0.9, -1, s * 0.6, 2.02, -0.72, 0.045, GREY).limb(
      s * 0.58,
      0.62,
      1.12,
      s * 0.62,
      2.02,
      0.98,
      0.045,
      GREY,
    );
    r.up(0.05, 0.05, 0.44, GREY, s * 0.58, 0.98, 0.06).up(0.05, 0.05, 0.44, GREY, s * 0.58, 0.98, 0.86);
  }
}
/** In cream, with piping. `z` is where its seat is, and `back` its back. */
function bench(r: Rig, c: string, z: number, back: number) {
  r.up(1.1, 0.36, 0.44, c, 0, 0.3, z)
    .up(1.12, 0.12, 0.48, cream, 0, 0.68, z)
    .up(1.14, 0.03, 0.5, RED, 0, 0.66, z)
    .push()
    .move(0, 0.8, back)
    .rx(-0.12)
    .up(1.12, 0.4, 0.1, cream)
    .up(1.14, 0.05, 0.12, RED, 0, 0.4, 0)
    .pop();
}
function roof(r: Rig, c: string) {
  r.up(1.44, 0.07, 2.3, WHITE, 0, 2.02, 0.05);
  for (let i = 0; i < 4; i++) r.up(0.2, 0.05, 2.32, c, -0.54 + i * 0.36, 2.06, 0.05);
  r.up(0.8, 0.05, 1.5, WHITE, 0, 2.1, 0.05);
}
/** Round the edge of the roof, swinging. */
function fringe(r: Rig, l: Look, c: string) {
  const n = l.far ? FEWER : TASSELS;
  const across = Math.ceil(n * 0.62);
  const blow = Math.min(0.7, l.speed * 0.05);
  for (let i = 0; i < n; i++) {
    const along = (i + 0.5) / n - 0.5;
    const wide = 2.3 / n - 0.03;
    const colour = i & 1 ? c : WHITE;
    const wave = Math.sin(l.t * 7 + i * 1.7) * 0.05 * (1 + l.speed * 0.2);
    for (const s of SIDES)
      r.push()
        .move(s * 0.72, 2.04, 0.05 + along * 2.3)
        .rz(s * (0.08 + wave))
        .box(0.02, 0.15, wide, colour, 0, -0.075, 0)
        .pop();
    if (i >= n * 0.62) continue;
    const x = ((i + 0.5) / across - 0.5) * 1.44;
    const w = 1.44 / across - 0.03;
    r.push()
      .move(x, 2.04, 1.2)
      .rx(-blow - wave)
      .box(w, 0.15, 0.02, colour, 0, -0.075, 0)
      .pop()
      .push()
      .move(x, 2.04, -1.1)
      .rx(-blow * 0.4 + wave)
      .box(w, 0.15, 0.02, colour, 0, -0.075, 0)
      .pop();
  }
}
function dash(r: Rig) {
  r.limb(-0.33, 1, -0.46, -0.33, 0.7, -0.86, 0.05, ink).up(1, 0.05, 0.24, ink, 0, 0.88, -0.84);
  // A ball on a tee and a cup of something.
  r.up(0.03, 0.05, 0.03, WOOD, 0.1, 0.93, -0.84)
    .box(0.08, 0.08, 0.08, WHITE, 0.1, 1.02, -0.84)
    .up(0.1, 0.14, 0.1, WHITE, 0.4, 0.93, -0.84)
    .up(0.105, 0.05, 0.105, RED, 0.4, 0.97, -0.84);
}
/** In brass, by the wheel. It swells as it sounds. */
function horn(r: Rig, size: number) {
  r.push()
    .move(-0.62, 1.04, -0.86)
    .scale(size)
    .box(0.09, 0.09, 0.22, BRASS)
    .box(0.17, 0.17, 0.07, BRASS, 0, 0, -0.13)
    .box(0.12, 0.12, 0.03, DARK, 0, 0, -0.17)
    .box(0.12, 0.12, 0.12, ink, 0, 0, 0.16)
    .pop();
}
/** A bag of clubs strapped on behind, the `n`th. */
function clubs(r: Rig, x: number, bag: string, n: number) {
  r.push()
    .move(x, 0.62, 1.32)
    .rx(0.1)
    .up(0.3, 0.62, 0.26, bag)
    .up(0.32, 0.08, 0.28, WHITE, 0, 0.54, 0)
    .up(0.32, 0.06, 0.28, ink, 0, 0.14, 0)
    .up(0.14, 0.24, 0.05, WHITE, 0, 0.22, 0.14);
  const heads = BAGS[n];
  for (let i = 0; i < 4; i++) {
    const px = ((i % 2) - 0.5) * 0.15;
    const pz = (i > 1 ? 1 : -1) * 0.06;
    const h = 0.26 + ((i * 7 + n * 3) % 4) * 0.05;
    r.up(0.025, h, 0.025, GREY, px, 0.62, pz).box(0.06, 0.06, 0.13, heads[i], px, 0.64 + h, pz - 0.03);
  }
  r.pop();
}
