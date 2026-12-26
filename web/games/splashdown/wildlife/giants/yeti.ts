// The Yeti, in somebody's scarf, its snowballs, and the snowmen it leaves about.
import type { Rig } from '../../../../kit/three/rig.ts';
import { INK, SIDES, mix } from '../bones.ts';
import { CHARGE, YIELD } from '../way.ts';
import { ape, fringe, gaze, type Ape, type Gaze } from './ape.ts';
import { smooth, type Big } from './parts.ts';

const ICE = ['#f3f7fd', '#d3e0f0', '#ffffff'] as const;
const COLD = '#84aed8';
const WOOL = ['#d8443c', '#fff3dc'] as const;
const EYES: Gaze = { x: 0.19, y: 0.42, z: -0.5, big: 0.12, brow: ICE[1] };
const YETI: Ape = {
  fur: ICE,
  skin: COLD,
  hip: 1.4,
  out: 0.52,
  shoulder: [1.02, 1.16, 0.02],
  arm: 1.9,
  size: [1.7, 2.5, 3.7],
  body: [
    [1.86, 0.86, 1.2, ICE[0], 0, 0.94, 0.02],
    [2, 0.8, 1.3, ICE[0], 0, 0.24, 0.04],
  ],
  trim: [
    [2.2, 0.46, 1.1, ICE[2], 0, 1.24, 0.08],
    [1.1, 0.9, 0.1, ICE[1], 0, 0.34, -0.62, 1],
    [1.7, 0.3, 1.1, ICE[1], 0, -0.2, 0.04, 1],
    ...fringe(ICE[1], { n: 8, wide: 1.86, y: 0.6, z: -0.62, long: 0.32 }),
    ...fringe(ICE[1], { n: 8, wide: 1.9, y: 0.62, z: 0.66, long: 0.36 }),
    ...fringe(ICE[1], { n: 8, wide: 1.96, y: -0.1, z: -0.64, long: 0.4 }),
    ...fringe(ICE[1], { n: 8, wide: 1.96, y: -0.1, z: 0.7, long: 0.4 }),
    ...fringe(ICE[2], { n: 9, wide: 2.16, y: 1.06, z: 0.66, long: 0.3 }),
  ],
  extra(r, p) {
    // Somebody's scarf, streaming out behind it.
    if (p.far > 1) {
      r.box(1.86, 0.3, 1.24, WOOL[0], 0, 1.42, -0.06);
      return;
    }
    for (let i = 0; i < 6; i++) r.box(0.34, 0.3, 1.24, WOOL[i & 1], (i - 2.5) * 0.31, 1.42, -0.06);
    r.push()
      .move(0.5, 1.34, 0.62)
      .rx(0.5 + p.go * 0.7 + Math.sin(p.t * 3) * 0.08);
    for (let i = 0; i < (p.far ? 2 : 4); i++) r.box(0.36, 0.3, 0.09, WOOL[i & 1], 0, -0.15 - i * 0.3, 0);
    r.pop();
  },
  head(r, p, mouth) {
    r.up(1, 0.78, 0.86, ICE[0], 0, 0, 0).up(0.7, 0.2, 0.62, ICE[2], 0, 0.76, 0.06);
    if (p.far < 2) r.up(0.76, 0.5, 0.08, COLD, 0, 0.08, -0.45).up(1.04, 0.18, 0.16, ICE[2], 0, 0.56, -0.44);
    for (const s of SIDES)
      r.push()
        .move(s * 0.5, 0.66, -0.02)
        .rz(-s * 0.75)
        .up(0.2, 0.34, 0.2, '#e6d6b2')
        .move(0, 0.32, 0)
        .rz(s * 0.9)
        .up(0.13, 0.28, 0.13, '#cbb78c')
        .pop();
    gaze(r, p, EYES);
    if (p.far) return;
    r.box(0.2, 0.14, 0.14, '#4f7fb3', 0, 0.28, -0.54).box(
      0.5,
      0.07 + mouth * 0.28,
      0.06,
      '#27385c',
      0,
      0.1 - mouth * 0.08,
      -0.5,
    );
    for (const s of SIDES) r.up(0.1, 0.17, 0.06, '#ffffff', s * 0.17, 0.02 - mouth * 0.18, -0.53);
    // Icicles for a beard.
    for (let i = 0; i < 6; i++)
      r.box(
        0.11,
        0.2 + ((i * 7) % 3) * 0.09,
        0.11,
        i & 1 ? '#bfe3ff' : ICE[2],
        (i - 2.5) * 0.15,
        -0.1 - ((i * 7) % 3) * 0.04 - mouth * 0.14,
        -0.4,
      );
  },
  throws: (r, k) => snowball(r, 0.95 * k, 0),
};
/** A snowball `d` across, rolled over by `turn`. */
export function snowball(r: Rig, d: number, turn: number) {
  r.push()
    .rx(-turn)
    .box(d, d * 0.72, d * 0.72, ICE[0])
    .box(d * 0.72, d, d * 0.72, ICE[2])
    .box(d * 0.72, d * 0.72, d, ICE[1])
    .box(d * 0.88, d * 0.88, d * 0.5, ICE[0])
    .box(d * 0.5, d * 0.88, d * 0.88, ICE[2])
    .pop();
}
/** How far it has rolled itself up in a ball of snow, all but its hands and feet, to be away downhill. */
function curlOf(p: Big): number {
  if (!p.over) return 0;
  return p.act === YIELD ? smooth((p.at - 4) / 1) : 1;
}
export function yeti(r: Rig, p: Big) {
  const curl = curlOf(p);
  if (curl) {
    const d = mix(1.6, 2.9, curl);
    const turn = p.s / (d / 2);
    r.push().move(0, d / 2, 0);
    snowball(r, d, turn);
    r.rx(-turn);
    for (const s of SIDES) {
      r.box(0.4, 0.4, 0.8, COLD, s * 0.5, -d * 0.44, 0.5).box(0.4, 0.34, 0.5, COLD, s * 0.9, d * 0.36, -0.7);
      r.box(0.34, 0.3, 0.3, WOOL[0], s * 0.2, d * 0.5, 0.2);
    }
    r.pop();
    return;
  }
  if (p.act === CHARGE) {
    // On its belly, arms out in front, like a penguin.
    const k = smooth(p.at / 0.3);
    r.move(0, mix(0, 0.62, k), mix(0, 1.6, k))
      .rx(-k * 1.36)
      .rz(Math.sin(p.at * 11) * 0.05);
  }
  ape(r, p, YETI);
}
/** Somebody has been practising. */
export function snowman(r: Rig, n: number) {
  const k = 0.85 + ((n * 7) % 4) * 0.12;
  r.ry(n * 2.3).scale(k);
  r.up(1.1, 0.8, 1.1, ICE[0])
    .up(0.9, 0.9, 1.24, ICE[2], 0, -0.02, 0)
    .up(0.8, 0.62, 0.8, ICE[0], 0, 0.8, 0)
    .up(0.56, 0.5, 0.56, ICE[2], 0, 1.4, 0)
    .box(0.1, 0.1, 0.34, '#f08a3c', 0, 1.62, -0.42);
  for (const s of SIDES)
    r.box(0.08, 0.08, 0.04, INK, s * 0.13, 1.74, -0.28)
      .limb(s * 0.36, 1.2, 0, s * 0.95, 1.55 + s * 0.12, -0.1, 0.06, '#6b4a30')
      .limb(s * 0.8, 1.45, -0.08, s * 0.92, 1.8, -0.2, 0.04, '#6b4a30');
  for (let i = 0; i < 3; i++) r.box(0.08, 0.08, 0.05, INK, 0, 0.95 + i * 0.16, -0.41);
  if (n % 2) {
    r.up(0.7, 0.05, 0.7, '#3a3742', 0, 1.88, 0)
      .up(0.42, 0.36, 0.42, '#3a3742', 0, 1.9, 0)
      .up(0.44, 0.08, 0.44, '#d8443c', 0, 1.94, 0);
  } else {
    for (let i = 0; i < 4; i++) r.box(0.17, 0.14, 0.64, WOOL[i & 1], (i - 1.5) * 0.16, 1.42, 0);
  }
}
