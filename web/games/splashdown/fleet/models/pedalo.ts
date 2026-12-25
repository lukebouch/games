// A swan to pedal about in.
import type { Rig } from '../../../../kit/three/rig.ts';
import { EIGHTH, GREY, ORANGE, RED, SIDES, STEEL, TEAL, WHITE, cream, ink, yellow, type Look } from './parts.ts';

/** Its neck: an S of blocks, each this high up, this far along and this wide. */
const NECK = [
  [0.5, -1.16, 0.44],
  [0.8, -1.3, 0.38],
  [1.1, -1.34, 0.32],
  [1.4, -1.28, 0.3],
  [1.68, -1.18, 0.3],
] as const;
/** The points of its crown. */
const POINTS = [
  [-0.13, -0.09],
  [0.13, -0.09],
  [-0.13, 0.17],
  [0.13, 0.17],
] as const;

export function pedalo(r: Rig, l: Look, c: string) {
  const { far } = l;
  const go = l.spin * 1.5;
  const shade = c === WHITE ? '#dfe6ee' : '#e8629a';
  hull(r, c, shade);
  for (const s of SIDES) wing(r, s, l, c, shade);
  for (let i = 0; i < 3; i++)
    r.push()
      .move(0, 0.2 + i * 0.2, 1.4 + i * 0.14)
      .rx(-0.5 - i * 0.12)
      .box(0.9 - i * 0.24, 0.12, 0.5, i & 1 ? shade : c)
      .pop();
  neck(r, l, c);
  if (far > 1) return;
  bench(r);
  pedals(r, l.steer, go);
  // The paddle wheel behind.
  r.push().move(0, -0.06, 1.72).rx(-go);
  for (let i = 0; i < 4; i++) r.rx(EIGHTH).box(0.62, 0.62, 0.05, i & 1 ? RED : WHITE);
  r.pop();
}
function hull(r: Rig, c: string, shade: string) {
  for (const s of SIDES)
    r.up(0.5, 0.46, 2.7, c, s * 0.66, -0.3, 0.05)
      .up(0.36, 0.34, 0.3, c, s * 0.66, -0.2, -1.42)
      .up(0.52, 0.06, 2.72, shade, s * 0.66, -0.02, 0.05);
  r.up(1.3, 0.12, 2.5, shade, 0, -0.06, 0.1).up(1.3, 0.34, 0.36, c, 0, 0.04, -1.06);
}
/** A wing down one side, which lifts as they pedal. */
function wing(r: Rig, s: number, l: Look, c: string, shade: string) {
  const flap = 0.1 + Math.abs(Math.sin(l.spin * 1.5 * 0.5)) * Math.min(0.35, l.speed * 0.12);
  r.push()
    .move(s * 0.86, 0.16, 0.1)
    .rz(-s * flap)
    .up(0.12, 0.5, 1.7, c)
    .up(0.13, 0.34, 0.5, c, 0, 0.18, 0.92)
    .up(0.1, 0.2, 0.4, c, 0, 0.4, 1.2);
  if (!l.far) {
    for (let i = 0; i < 4; i++) r.up(0.15, 0.05, 0.36, shade, 0, 0.1 + (i & 1) * 0.14, -0.6 + i * 0.44);
  }
  r.pop();
}
/** Its neck and its head, nodding along. */
function neck(r: Rig, l: Look, c: string) {
  const bob = Math.sin(l.spin * 1.5) * 0.05;
  NECK.forEach(([y, z, wide], i) => r.box(wide, 0.36, wide, c, 0, y, z - bob * i * 0.4));
  r.push()
    .move(0, 1.92, -1.24 - bob * 2)
    .rx(0.08 + bob)
    .box(0.42, 0.38, 0.52, c)
    .box(0.24, 0.16, 0.36, ORANGE, 0, -0.06, -0.4)
    .box(0.18, 0.08, 0.14, ink, 0, 0.04, -0.3);
  for (const s of SIDES)
    r.box(0.04, 0.13, 0.1, ink, s * 0.21, 0.06, -0.1).box(0.045, 0.04, 0.04, WHITE, s * 0.212, 0.09, -0.12);
  if (!l.far) {
    for (const s of SIDES) r.box(0.05, 0.03, 0.14, ink, s * 0.215, 0.14, -0.08);
  }
  // One in three is royal.
  if (l.n % 3 === 0) crown(r, l.far);
  else if (!l.far) r.box(0.3, 0.12, 0.1, l.n & 1 ? TEAL : RED, 0, 0.24, 0.1).box(0.09, 0.14, 0.12, WHITE, 0, 0.24, 0.1);
  r.pop();
}
function crown(r: Rig, far: number) {
  r.up(0.34, 0.1, 0.34, yellow, 0, 0.19, 0.04);
  for (const [x, z] of POINTS) r.up(0.08, 0.13, 0.08, yellow, x, 0.28, z);
  if (!far) r.box(0.08, 0.08, 0.03, RED, 0, 0.24, -0.14);
}
function bench(r: Rig) {
  r.up(1.36, 0.4, 0.44, TEAL, 0, 0.06, 0.38)
    .up(1.4, 0.12, 0.5, cream, 0, 0.44, 0.36)
    .push()
    .move(0, 0.54, 0.64)
    .rx(-0.14)
    .up(1.4, 0.44, 0.1, cream)
    .up(1.42, 0.05, 0.12, TEAL, 0, 0.42, 0)
    .pop();
}
/** Pedals that go round, and a lever to steer by. */
function pedals(r: Rig, steer: number, go: number) {
  for (const x of [-0.38, 0.38])
    r.push()
      .move(x, 0.2, -0.36)
      .rx(-go)
      .box(0.26, 0.04, 0.04, STEEL)
      .box(0.04, 0.3, 0.04, STEEL)
      .box(0.12, 0.04, 0.12, RED, -0.12, 0.15, 0)
      .box(0.12, 0.04, 0.12, RED, 0.12, -0.15, 0)
      .pop();
  r.push()
    .move(0, 0.3, 0.02)
    .rz(-steer * 0.4)
    .up(0.05, 0.5, 0.05, GREY)
    .box(0.12, 0.09, 0.09, RED, 0, 0.52, 0)
    .pop();
}
