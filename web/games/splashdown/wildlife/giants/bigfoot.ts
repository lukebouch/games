// Bigfoot, in a ranger's hat it found, and the logs it throws.
import type { Rig } from '../../../../kit/three/rig.ts';
import { SIDES } from '../bones.ts';
import { YIELD } from '../way.ts';
import { ape, fringe, gaze, type Ape, type Gaze } from './ape.ts';
import { type Big } from './parts.ts';

const FOOT = ['#7d4a2b', '#5e351f', '#9a6238'] as const;
const FACE = '#caa07c';
const EYES: Gaze = { x: 0.16, y: 0.38, z: -0.47, big: 0.11, brow: FOOT[1] };
const BIGFOOT: Ape = {
  fur: FOOT,
  skin: FACE,
  hip: 1.55,
  out: 0.42,
  shoulder: [0.86, 1.14, 0.02],
  arm: 1.95,
  size: [1.4, 2.1, 3.6],
  body: [
    [1.5, 0.75, 1, FOOT[0], 0, 0.92, 0.02],
    [1.3, 0.7, 0.92, FOOT[0], 0, 0.3, 0.02],
  ],
  trim: [
    [1.86, 0.44, 0.96, FOOT[1], 0, 1.2, 0.08],
    [0.9, 0.5, 0.1, FOOT[2], 0, 0.86, -0.5, 1],
    [0.7, 0.42, 0.08, FOOT[2], 0, 0.3, -0.46, 1],
    [1.24, 0.3, 0.86, FOOT[1], 0, -0.1, 0.04, 1],
    ...fringe(FOOT[1], { n: 7, wide: 1.5, y: 0.6, z: -0.5, long: 0.3 }),
    ...fringe(FOOT[1], { n: 7, wide: 1.5, y: 0.62, z: 0.54, long: 0.34 }),
    ...fringe(FOOT[1], { n: 6, wide: 1.26, y: -0.16, z: -0.44, long: 0.34 }),
    ...fringe(FOOT[1], { n: 6, wide: 1.26, y: -0.16, z: 0.48, long: 0.36 }),
    ...fringe(FOOT[0], { n: 8, wide: 1.84, y: 1.02, z: 0.56, long: 0.28 }),
    // What it has walked through.
    [0.2, 0.05, 0.16, '#7fb34a', 0.6, 1.44, 0.2, 0],
    [0.16, 0.05, 0.2, '#e3a83c', -0.5, 1.44, 0.34, 0],
    [0.05, 0.3, 0.05, '#8a6a45', -0.72, 1.5, 0.1, 0],
    [0.14, 0.12, 0.05, '#7fb34a', 0.4, 0.7, 0.58, 0],
    [0.14, 0.14, 0.05, '#e0632f', -0.3, 0.2, 0.52, 0],
  ],
  head(r, p, mouth) {
    r.up(0.86, 0.72, 0.8, FOOT[0], 0, -0.06, 0).up(0.62, 0.28, 0.6, FOOT[1], 0, 0.6, 0.06);
    if (p.far < 2) r.up(0.64, 0.46, 0.08, FACE, 0, 0.06, -0.42).up(0.92, 0.17, 0.14, FOOT[1], 0, 0.5, -0.42);
    // A ranger's hat it found, much too small for it, to know it by from any distance.
    if (!p.over || p.act === YIELD) {
      r.push()
        .move(0.08, 0.9, 0.02)
        .rz(-0.13)
        .rx(0.05)
        .up(0.86, 0.05, 0.86, '#c8a466')
        .up(0.44, 0.24, 0.44, '#d5b277', 0, 0.04, 0);
      if (!p.far) r.up(0.46, 0.07, 0.46, '#5b3a24', 0, 0.05, 0).box(0.1, 0.1, 0.03, '#ffd34d', 0, 0.13, -0.235);
      r.pop();
    }
    gaze(r, p, EYES);
    if (p.far) return;
    // A nose as wide as its face, a beard, and a mouth that opens to roar.
    r.box(0.24, 0.16, 0.14, '#a97a58', 0, 0.24, -0.5).up(0.76, 0.2, 0.3, FOOT[2], 0, -0.18 - mouth * 0.16, -0.32);
    r.box(0.38, 0.06 + mouth * 0.24, 0.06, '#4a1f22', 0, 0.06 - mouth * 0.08, -0.465);
    if (mouth > 0.2) {
      for (const s of SIDES) r.box(0.07, 0.09, 0.05, '#fff6e0', s * 0.12, 0.09, -0.49);
    }
    for (const s of SIDES) r.box(0.12, 0.2, 0.14, FACE, s * 0.47, 0.3, -0.04);
    for (let i = 0; i < 5; i++)
      r.up(0.13, i & 1 ? 0.16 : 0.24, 0.12, FOOT[2], (i - 2) * 0.15, -0.34 - mouth * 0.16 - (i & 1 ? 0 : 0.06), -0.34);
  },
  throws: (r, k) => log(r, k),
};
export const bigfoot = (r: Rig, p: Big) => ape(r, p, BIGFOOT);

/** A log with its bark on, for throwing. */
export function log(r: Rig, k: number) {
  r.push()
    .ry(Math.PI / 2)
    .box(0.62 * k, 0.62 * k, 2.3 * k, '#7a5638')
    .box(0.68 * k, 0.4 * k, 2.1 * k, '#8d6544')
    .box(0.4 * k, 0.68 * k, 2.1 * k, '#684730');
  for (const s of SIDES)
    r.box(0.5 * k, 0.5 * k, 0.04, '#e6c08c', 0, 0, s * 1.16 * k).box(
      0.24 * k,
      0.24 * k,
      0.06,
      '#c79860',
      0,
      0,
      s * 1.165 * k,
    );
  r.limb(0, 0.2 * k, 0.4 * k, 0.1 * k, 0.75 * k, 0.6 * k, 0.16 * k, '#7a5638')
    .box(0.3 * k, 0.2 * k, 0.3 * k, '#6fa24c', 0.1 * k, 0.85 * k, 0.65 * k)
    .pop();
}
