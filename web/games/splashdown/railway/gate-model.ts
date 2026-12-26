// A gate at a level crossing, in boxes.
import type { Boxes } from '../../../kit/three/boxes.ts';
import { BRASS, BRIGHT, CREAM, DARK_BRASS, INK, RED, SOOT } from './paint.ts';
import { both, post } from './parts.ts';

/** How long a gate's arm is. */
const ARM = 3.4;
/**
 * One gate at a level crossing, its foot at the rig and its arm out along x once it is `down`, 0 to 1. `lit` is which
 * of its two lamps shines, 3 for both, or 0.
 */
export function gate(b: Boxes, down: number, lit: number, bell: number, near: boolean) {
  const r = b.rig;
  const day = b.light;
  r.up(0.62, 0.24, 0.62, '#a29c90').up(0.2, 3.1, 0.2, CREAM);
  for (let i = 0; i < 3; i++) r.up(0.215, 0.3, 0.215, RED, 0, 0.5 + i * 0.6, 0);
  r.box(0.4, 0.44, 0.34, INK, 0, 1.12, 0);
  // Two boards crossed, two red lamps under them, and a bell on top.
  for (const s of both) {
    r.push()
      .move(0, 2.62, s * 0.13)
      .rz(s * 0.62)
      .box(1.5, 0.2, 0.04, CREAM)
      .box(1.4, 0.05, 0.05, RED, 0, 0.075)
      .box(1.4, 0.05, 0.05, RED, 0, -0.075)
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
  post(r, 0.17, 0.16, BRASS, [0, 0, 0]);
  post(r, 0.1, 0.07, DARK_BRASS, [0, 0.16, 0]);
  r.pop();
  r.push()
    .move(0, 1.12, 0.24)
    .rz((1 - down) * 1.42);
  r.box(0.5, 0.36, 0.12, SOOT, -0.42, 0, 0);
  for (let i = 0; i < 6; i++) r.box(ARM / 6, 0.14, 0.07, i % 2 ? CREAM : RED, 0.3 + ((i + 0.5) * ARM) / 6, 0, 0);
  if (near) {
    for (const u of [0.35, 0.65, 0.97]) {
      b.light = lit ? BRIGHT : day;
      r.box(0.1, 0.12, 0.1, '#ff3b28', 0.3 + u * ARM, 0.12, 0);
    }
  }
  b.light = day;
  r.pop();
}
