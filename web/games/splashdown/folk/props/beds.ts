// The beds some of the island's people have brought, for the night.
import type { Rig } from '../../../../kit/three/rig.ts';
import { DOLLY, FINCHES, HETTY, NORMAN, OOMPAH, OTTOLINE } from '../people.ts';
import { BRASS, DEAL, GILT, IRON } from '../things.ts';
import type { Setting } from './setting.ts';

const LINEN = '#f7f3ea';
/** What a quilt is, and the two colours of its patches. */
type Quilt = readonly [string, string, string];
const QUILTS: Readonly<Record<number, Quilt>> = {
  [DOLLY]: ['#e0637c', '#fff4de', '#f1c23c'],
  [FINCHES]: ['#4a6a8c', '#b0843a', '#efe3c8'],
  [OTTOLINE]: ['#a48fd0', '#e2513f', '#f1c23c'],
  [NORMAN]: ['#2fb0a8', '#f08a3a', '#fff4de'],
  [HETTY]: ['#c2453b', '#f4ecd6', '#6b86a8'],
  [OOMPAH]: ['#9c3a44', '#e6bd5a', '#24304a'],
};
/** Out in the open, and made up properly. The rig is at its middle, its foot to -z, and `two` is for two. */
export function bed(r: Rig, who: number, { far, t }: Setting, asleep: boolean, two: boolean) {
  const wide = two ? 1.95 : 1.2;
  const quilt = QUILTS[who] ?? QUILTS[NORMAN];
  r.push().move(two ? 0.42 : 0, 0, 0);
  frame(r, wide, far);
  for (const s of two ? [-1, 1] : [0]) {
    r.up(two ? 0.8 : 0.9, 0.16, 0.42, '#ffffff', s * 0.45, 0.55, 0.8);
    if (asleep)
      r.push()
        .move(s * 0.45, 0.68, 0.76)
        .rx(-PROPPED)
        .box(two ? 0.78 : 0.88, 0.28, 0.5, '#fbf8f2')
        .pop();
  }
  // Turned down at the top, and over whoever is under it, higher at their end than at their feet.
  const up = asleep ? 0.38 + Math.sin(t * 1.6) * 0.02 : 0.1;
  r.up(wide + 0.16, 0.38, 1.2, quilt[0], 0, 0.2, -0.44)
    .push()
    .move(0, 0.55, -1.04)
    .rx(asleep ? -0.2 : 0);
  r.up(wide + 0.1, up + 0.3, 1.24, quilt[0], 0, -0.3, 0.62);
  r.up(wide + 0.12, up + 0.33, 0.2, LINEN, 0, -0.3, 1.2);
  if (far < 2) patches(r, quilt, two, up, far);
  r.pop();
  if (!far) {
    r.up(0.34, 0.4, 0.34, DEAL, wide / 2 + 0.3, 0, 0.9);
    slippers(r, wide, quilt[2]);
  }
  r.pop();
}
/** Brass, with a mattress on it. */
function frame(r: Rig, wide: number, far: number) {
  for (const s of [-1, 1]) {
    for (const [z, h] of [
      [1.1, 1.3],
      [-1.1, 0.85],
    ])
      r.up(0.08, h, 0.08, BRASS, (s * wide) / 2, 0, z).up(0.13, 0.13, 0.13, GILT, (s * wide) / 2, h, z);
  }
  r.box(wide, 0.07, 0.07, BRASS, 0, 1.2, 1.1)
    .box(wide, 0.07, 0.07, BRASS, 0, 0.78, -1.1)
    .up(wide - 0.04, 0.2, 2.16, IRON, 0, 0.2, 0)
    .up(wide, 0.18, 2.12, LINEN, 0, 0.38, 0);
  if (far) return;
  for (let x = -wide / 2 + 0.2; x < wide / 2 - 0.1; x += 0.2)
    r.up(0.035, 0.7, 0.035, BRASS, x, 0.5, 1.1).up(0.035, 0.3, 0.035, BRASS, x, 0.5, -1.1);
}
/** Every other square of the quilt, and near by a few that don't belong, `up` over the bed. */
function patches(r: Rig, [, b, c]: Quilt, two: boolean, up: number, far: number) {
  const wide = two ? 1.95 : 1.2;
  const across = two ? 5 : 3;
  for (let i = 0; i < across * 4; i++) {
    const row = Math.floor(i / across);
    if ((i + row) % 2 === 0 && (far || i % 5)) continue;
    const x = -wide / 2 + (((i % across) + 0.5) * wide) / across;
    r.up(wide / across - 0.06, 0.03, 0.24, i % 3 ? b : c, x, up - 0.005, 0.16 + row * 0.29);
  }
}
function slippers(r: Rig, wide: number, c: string) {
  for (const s of [-1, 1])
    r.push()
      .move(-wide / 2 - 0.25 + s * 0.09, 0, 0.2)
      .ry(0.3)
      .up(0.13, 0.06, 0.26, c)
      .up(0.14, 0.09, 0.13, c, 0, 0, -0.07)
      .pop();
}
/** How far up on their pillows they sleep, so that there is a face to see from the foot of the bed. */
const PROPPED = 0.52;
/**
 * The rig is at the middle of a bed: leaves it at the feet of whoever lies there on their back, the second of two if
 * `n`.
 */
export const lie = (r: Rig, n: number) =>
  r
    .move(n ? 0.86 : 0, 0.5, -0.74)
    .rx(Math.PI / 2 - PROPPED)
    .scale(0.92);
/** Up from whoever is asleep. */
export function snores(r: Rig, t: number, seed: number) {
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.28 + i / 2 + seed) % 1;
    const k = 0.1 + u * 0.13;
    r.push()
      .move(Math.sin(u * 5) * 0.14 + u * 0.2, u * 1.1, 0)
      .rz(Math.sin(u * 4) * 0.2)
      .box(k * 2, k * 0.42, k * 0.4, '#ffffff', 0, k * 0.8, 0)
      .box(k * 2, k * 0.42, k * 0.4, '#ffffff', 0, -k * 0.8, 0)
      .push()
      .rz(0.75)
      .box(k * 1.9, k * 0.42, k * 0.4, '#ffffff')
      .pop()
      .pop();
  }
}
