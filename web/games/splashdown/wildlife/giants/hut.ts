// A beach hut, striped, as it stands on the sand or on the back of the hermit crab (hermit.ts).
import type { Rig } from '../../../../kit/three/rig.ts';
import { SIDES, blocks, type Block, type Pose } from '../bones.ts';
import { coat } from '../splats.ts';

const STRIPE = ['#e4493f', '#fff6e4'] as const;
const HUT: readonly Block[] = [[3.7, 2.5, 3.5, STRIPE[1], 0, 1.25, 0]];
const FLOATS = ['#ffd34d', '#5fc06a', '#f08a3c'];
/**
 * A beach hut, its floor at the rig's place and its door to the front, `open` 0 to 1. `p` is whoever carries it about,
 * if anyone does.
 */
export function hut(r: Rig, p: Pose | null, far: number, open: number) {
  blocks(r, HUT, 0);
  stripes(r, far);
  r.box(3.9, 0.22, 3.7, '#a97c52', 0, 0.02, 0);
  for (const s of SIDES) roof(r, s, far);
  if (p && p.coat.length) coat(r, p, HUT, 0, [3.6, 3.7, 2.6], 0.55);
  if (far > 1) return;
  // The ridge of the roof, and a flag.
  r.box(0.3, 0.2, 4.2, '#fff6e4', 0, 3.86, 0)
    .push()
    .move(0, 3.9, -1.7)
    .up(0.08, 1.2, 0.08, '#d8d2c4')
    .box(0.03, 0.4, 0.7, '#ffd34d', 0, 1, 0.4 + Math.sin((p?.t ?? 0) * 4) * 0.03)
    .pop();
  door(r, far, open);
  if (!far) trimmings(r);
}
function stripes(r: Rig, far: number) {
  if (far > 1) {
    r.box(3.74, 2.4, 1.6, STRIPE[0], 0, 1.3, 0).box(1.6, 2.4, 3.54, STRIPE[0], 0, 1.3, 0);
    return;
  }
  for (const s of SIDES) {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.98;
      r.box(0.49, 2.5, 0.06, STRIPE[0], x, 1.25, s * 1.76);
      r.box(0.06, 2.5, 0.46, STRIPE[0], s * 1.86, 1.25, x * 0.94);
    }
  }
}
/** A gable end, and half of the roof. */
function roof(r: Rig, s: number, far: number) {
  if (far < 2) {
    for (let i = 0; i < 4; i++)
      r.box(3.5 - i * 0.95, 0.3, 0.08, i & 1 ? STRIPE[0] : STRIPE[1], 0, 2.62 + i * 0.29, s * 1.72);
  }
  r.push()
    .move(s * 1.02, 3.12, 0)
    .rz(-s * 0.62)
    .box(2.7, 0.18, 4.1, '#4a90b8')
    .box(2.72, 0.08, 4.14, '#fff6e4', 0, -0.1, 0);
  if (!far) {
    for (let i = 0; i < 4; i++) r.box(0.1, 0.05, 4.12, '#3b7a9f', (i - 1.5) * 0.62, 0.1, 0);
  }
  r.pop();
}
/** The door, and a round window over it. */
function door(r: Rig, far: number, open: number) {
  r.box(1.3, 1.95, 0.05, '#fff6e4', 0, 1.02, -1.8)
    .push()
    .move(-0.55, 1, -1.84)
    .ry(-open * 1.9)
    .box(1.1, 1.8, 0.08, '#2f82c4', 0.55, 0, 0);
  if (!far)
    r.box(0.1, 0.1, 0.1, '#ffd34d', 0.95, 0, -0.06)
      .box(0.5, 0.06, 0.03, '#256aa3', 0.55, 0.5, -0.05)
      .box(0.5, 0.06, 0.03, '#256aa3', 0.55, -0.4, -0.05);
  r.pop()
    .box(1.1, 1.8, 0.03, '#3a2a30', 0, 1, -1.8)
    .box(0.5, 0.5, 0.06, '#fff6e4', 0, 2.72, -1.8)
    .box(0.34, 0.34, 0.08, '#8fd0ec', 0, 2.72, -1.8);
}
/** A ring to throw, and a string of floats. */
function trimmings(r: Rig) {
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    r.push()
      .move(1.92, 1.5, 0.3)
      .rx(a)
      .box(0.12, 0.2, 0.32, i & 1 ? STRIPE[0] : '#ffffff', 0, 0.46, 0)
      .pop();
  }
  for (let i = 0; i < 5; i++)
    r.box(0.2, 0.2, 0.2, FLOATS[i % 3], -1.4 + i * 0.7, 2.44 - Math.sin((i / 4) * Math.PI) * 0.2, -1.88);
}
