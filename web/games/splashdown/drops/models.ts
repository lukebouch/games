// A supply crate and the smoke that shows where it lands, out of boxes.
import type { Rig } from '../../../kit/three/rig.ts';
import { C } from '../../../engine/look.ts';

const { cream } = C;
const RED = '#f0503c';
const HIDE = '#7a4526';
const Q = Math.PI / 4;
export const ORANGE = '#ff8a1f';

/** A supply crate, its foot at the rig: shut, or fallen open where it landed, flat enough to walk over. */
export function crate(r: Rig, open: boolean) {
  const slats = (w: number) => {
    r.box(w, 0.08, w, HIDE);
    for (const s of [-1, 1])
      r.box(0.16, 0.1, w, ORANGE, s * (w / 2 - 0.08), 0.01, 0).box(w, 0.1, 0.16, ORANGE, 0, 0.012, s * (w / 2 - 0.08));
    r.box(0.5, 0.1, 0.16, cream, 0, 0.014, 0).box(0.16, 0.1, 0.5, cream, 0, 0.016, 0);
  };
  if (open) {
    r.push().move(0, 0.05, 0);
    slats(1.5);
    r.pop();
    // A side fallen out each way.
    for (let i = 0; i < 4; i++) {
      r.push()
        .ry((i * Math.PI) / 2 + Q)
        .move(0, 0.04, -1.5)
        .rx(0.02 + i * 0.01)
        .scale(0.9);
      slats(1.4);
      r.pop();
    }
    return;
  }
  r.up(1.5, 1.4, 1.5, HIDE);
  for (const [i, j] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    r.up(0.2, 1.5, 0.2, ORANGE, i * 0.7, -0.04, j * 0.7);
  for (const y of [-0.04, 1.3]) {
    for (const s of [-1, 1]) r.up(1.6, 0.18, 0.2, ORANGE, 0, y, s * 0.7).up(0.2, 0.18, 1.6, ORANGE, s * 0.7, y, 0);
  }
  for (let i = 0; i < 4; i++)
    r.push()
      .ry((i * Math.PI) / 2)
      .box(0.7, 0.22, 0.04, cream, 0, 0.72, -0.77)
      .box(0.22, 0.7, 0.04, cream, 0, 0.72, -0.775)
      .pop();
}
/**
 * Orange smoke from a flare at the rig, leaning on a wind that blows `wind` times as hard as a breeze, to see from
 * right across the island.
 */
const PUFFS = 16;
const TALL = 46;
export function smoke(r: Rig, t: number, wind = 1) {
  const lean = 0.34 * wind ** 0.7;
  r.push()
    .move(0, 0.12, 0)
    .rz(Math.PI / 2)
    .box(0.12, 0.4, 0.12, RED)
    .pop();
  for (let i = 0; i < PUFFS; i++) {
    const u = (i / PUFFS + t * 0.045) % 1;
    const up = u * TALL;
    const k = (1.3 + 4.6 * u) * Math.min(1, (1 - u) * 5);
    r.push()
      .move(up * lean + Math.sin(i * 2.4) * u * 1.6, 0.3 + up, Math.cos(i * 1.7) * u * 1.8)
      .ry(i * 1.3 + t * 0.2)
      .rx(i)
      .box(k, k * 0.85, k, i & 1 ? '#ff9d42' : '#ffb268')
      .pop();
  }
}
