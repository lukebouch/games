import type { Rig } from '../../../kit/three/rig.ts';
import { C, STEEL } from '../../look.ts';

const { ink, cream, yellow, lens } = C;
/** Where its feet are, from between them. */
const LEGS = [
  [0, -0.42],
  [-0.36, 0.3],
  [0.36, 0.3],
];
/** A gun on three legs. Feet at the rig. `yaw` is the way its legs face and `aim` the way its head does. */
export function sentry(r: Rig, c: string, yaw: number, aim: number, pitch: number) {
  r.push().ry(yaw);
  for (const [x, z] of LEGS) r.limb(0, 0.6, 0, x, 0.05, z, 0.07, STEEL).box(0.15, 0.04, 0.15, ink, x, 0.02, z);
  r.box(0.18, 0.14, 0.18, ink, 0, 0.63, 0);
  r.pop();
  r.push().move(0, 0.85, 0).ry(aim).box(0.42, 0.04, 0.16, ink, 0, -0.15, 0.02);
  for (const s of [-1, 1]) r.box(0.04, 0.2, 0.14, ink, s * 0.19, -0.06, 0.02);
  r.rx(pitch);
  r.box(0.08, 0.08, 0.36, STEEL, 0, 0, -0.52)
    .box(0.1, 0.1, 0.06, c, 0, 0, -0.71)
    .box(0.14, 0.14, 0.16, ink, 0, 0, -0.3);
  r.box(0.3, 0.22, 0.44, c).box(0.31, 0.05, 0.2, cream, 0, -0.02, 0.06).box(0.07, 0.07, 0.02, lens, 0.1, 0.04, -0.225);
  r.box(0.2, 0.14, 0.22, yellow, 0, 0.18, 0.06).box(0.2, 0.14, 0.06, ink, 0, 0, 0.25);
  r.pop();
}
