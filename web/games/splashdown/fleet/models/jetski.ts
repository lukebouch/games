// A jet ski.
import type { Rig } from '../../../../kit/three/rig.ts';
import { AGROUND } from '../drive.ts';
import { DARK, GLASS, GREY, LAMP, SIDES, STEEL, TEAL, WHITE, ink, type Look } from './parts.ts';

/** The steps of its nose, up out of the water: how wide each is, how far up, how high, how far along and how long. */
const NOSE = [
  [0.94, -0.18, 0.34, -0.86, 0.4],
  [0.72, -0.08, 0.32, -1.16, 0.3],
  [0.44, 0.04, 0.26, -1.38, 0.22],
] as const;
const MAT = '#4a5263';

export function jetski(r: Rig, l: Look, c: string) {
  const { far } = l;
  r.up(0.92, 0.3, 2.1, WHITE, 0, -0.26, 0.4)
    .up(1.04, 0.12, 2.3, c, 0, 0.02, 0.34)
    .up(0.6, 0.12, 2, DARK, 0, -0.36, 0.3);
  for (const [w, y, h, z, d] of NOSE) r.up(w, h, d, WHITE, 0, y, z).up(w + 0.05, 0.1, d, c, 0, y + h - 0.12, z);
  // The hood rises to the handlebars, and the saddle runs back from them.
  r.up(0.62, 0.3, 0.9, c, 0, 0.14, -0.66)
    .push()
    .move(0, 0.44, -0.62)
    .rx(0.34)
    .up(0.5, 0.24, 0.74, c, 0, -0.06, 0)
    .up(0.2, 0.26, 0.75, WHITE, 0, -0.06, 0)
    .pop();
  r.up(0.4, 0.44, 1.5, WHITE, 0, 0.12, 0.42)
    .up(0.36, 0.14, 0.64, ink, 0, 0.56, 0.1)
    .up(0.36, 0.2, 0.62, ink, 0, 0.56, 0.74)
    .up(0.42, 0.06, 1.42, c, 0, 0.5, 0.42);
  handlebars(r, l.steer, far);
  if (far > 1) return;
  for (const s of SIDES) {
    r.up(0.16, 0.06, 1.5, MAT, s * 0.4, 0.14, 0.5).box(0.12, 0.12, 0.06, LAMP, s * 0.18, 0.44, -1.02);
    if (!far) side(r, s, c);
  }
  r.up(0.8, 0.05, 0.42, MAT, 0, 0.12, 1.34)
    .up(0.3, 0.22, 0.2, DARK, 0, -0.24, 1.52)
    .push()
    .move(0, -0.13, 1.62)
    .ry(l.steer * 0.5)
    .box(0.18, 0.16, 0.16, STEEL)
    .pop();
  if (l.gas > 0.1 && !(l.on & AGROUND) && l.speed > 3) jet(r, l.t);
}
function handlebars(r: Rig, steer: number, far: number) {
  r.push()
    .move(0, 0.98, -0.4)
    .rx(-0.3)
    .ry(-steer * 0.5)
    .up(0.12, 0.2, 0.12, ink, 0, -0.2, 0)
    .box(0.66, 0.05, 0.05, GREY)
    .box(0.16, 0.07, 0.07, ink, -0.3, 0, 0)
    .box(0.16, 0.07, 0.07, ink, 0.3, 0, 0);
  if (!far) r.box(0.2, 0.12, 0.06, DARK, 0, 0.08, -0.04).box(0.12, 0.06, 0.07, TEAL, 0, 0.09, -0.04);
  r.pop();
}
/** A mirror and the stripes on one side. */
function side(r: Rig, s: number, c: string) {
  r.limb(s * 0.2, 0.58, -0.72, s * 0.32, 0.72, -0.72, 0.04, ink)
    .push()
    .move(s * 0.36, 0.76, -0.72)
    .ry(s * 0.2)
    .box(0.18, 0.11, 0.05, c)
    .box(0.14, 0.08, 0.055, GLASS)
    .pop();
  r.push().move(s * 0.5, -0.02, 0.2);
  for (let i = 0; i < 3; i++) r.box(0.035, 0.1, 0.34, i & 1 ? c : ink, 0, 0, -0.6 + i * 0.42);
  r.pop();
}
/** The tail of water it throws up. */
function jet(r: Rig, t: number) {
  for (let i = 0; i < 4; i++)
    r.box(
      0.12 + i * 0.05,
      0.1 + i * 0.03,
      0.2,
      i & 1 ? WHITE : '#d6faff',
      Math.sin(t * 31 + i * 2) * 0.05 * i,
      -0.06 + i * 0.13 - i * i * 0.02,
      1.76 + i * 0.24,
    );
}
