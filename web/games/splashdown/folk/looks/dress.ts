// What more than one of the island's people is dressed with, or holds things by.
import type { Rig } from '../../../../kit/three/rig.ts';
import { HAIL, HOVER, NAP, OFF, PACK, RISE } from '../act.ts';
import { LEAN, LL, RL, type Pose } from '../doll.ts';

/** Turns the rig in somebody's hand upright, whatever their arm is doing. */
export const upright = (r: Rig, p: Pose, s: number) => {
  const l = s < 0 ? LL : RL;
  return r
    .rx(-p.j[l] - p.j[l + 2])
    .rz(-s * p.j[l + 1])
    .rx(p.j[LEAN]);
};
/** Their hands are wanted for something else, so nothing they usually carry is in them. */
export const full = (p: Pose) =>
  p.act === OFF || p.act === PACK || p.act === HOVER || p.act === RISE || p.act === NAP || p.act === HAIL;
/** A leg in trousers, and a boot. */
export const leg = (r: Rig, hip: number, c: string, boot: string, w = 0.2, up = 0.16) =>
  r
    .box(w, hip - up + 0.02, w * 1.1, c, 0, -(hip - up) / 2, 0)
    .box(w * 1.12, up, w * 1.25, boot, 0, -hip + up / 2, 0)
    .box(w * 1.14, 0.11, w * 1.75, boot, 0, -hip + 0.055, -0.07);
/** A round brim out of two boxes. */
export const brim = (r: Rig, w: number, h: number, c: string, y: number, z = 0) =>
  r
    .push()
    .move(0, y, z)
    .box(w, h, w * 0.78, c)
    .box(w * 0.78, h * 0.98, w, c)
    .ry(Math.PI / 4)
    .box(w * 0.8, h * 0.96, w * 0.8, c)
    .pop();
