// The eyes and ears of animals.
import type { Rig } from '../../../kit/three/rig.ts';
import { GLINT, INK, SIDES, nowAndThen, type Pose } from './bones.ts';

/** A pair of eyes on the sides of a head `w` wide, closed now and then, with a brow down over them when it is angry. */
export function eyes(r: Rig, p: Pose, w: number, y: number, z: number, k: number, white = false) {
  if (p.far > 1) return;
  const shut = (p.lie > 0.8 && p.act === 6) || nowAndThen(p, 4.3, 0.13) > 0;
  for (const s of SIDES) {
    if (white && !shut) r.box(0.02, k * 1.5, k * 1.5, '#fff8ea', (s * w) / 2, y, z);
    r.box(0.035, shut ? k * 0.25 : k, k, INK, (s * w) / 2, y, z);
    if (!p.far && !shut) r.box(0.04, k * 0.36, k * 0.36, GLINT, (s * w) / 2, y + k * 0.22, z - k * 0.2);
    if (p.warn > 0.4 && !p.far)
      r.push()
        .move(s * (w / 2 + 0.005), y + k * 0.75, z)
        .rx(-0.5)
        .box(0.05, k * 0.5, k * 1.9, INK)
        .pop();
  }
}
/** Ears, or anything else there are two of. */
export type Ears = {
  /** Where the right one is joined on. */
  at: readonly [x: number, y: number, z: number];
  size: readonly [w: number, h: number, d: number];
  c: string;
  inner?: string;
  /** How far they stick out, in radians. */
  out: number;
};
/** Both of them, flicking now and then. `lay` lays them back. */
export function ears(r: Rig, p: Pose, { at: [x, y, z], size: [w, h, d], c, inner, out }: Ears, lay = 0) {
  if (p.far > 1) return;
  for (const s of SIDES) {
    r.push()
      .move(s * x, y, z)
      .rz(-s * (out + 0.3 * nowAndThen(p, 3.1 + s, 0.22, s)))
      .rx(-lay)
      .up(w, h, d, c);
    if (inner && !p.far) r.up(w * 0.55, h * 0.72, 0.02, inner, 0, h * 0.1, -d / 2);
    r.pop();
  }
}
