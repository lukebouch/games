// What divers wear, out of boxes.
import { STEEL } from '../../../engine/look.ts';
import { tint } from '../../../engine/look.ts';
import { C } from '../../../engine/look.ts';
import type { Rig } from '../../../kit/three/rig.ts';

const { ink, cream, yellow } = C;
const Q = Math.PI / 4;
/** What the tank and fins are coloured, as finds too. */
export const TANK = '#1fa2c9';
export const FIN = '#ffb01f';

/** A tank about its middle, standing up, its valve on top. */
export function tank(r: Rig) {
  for (const s of [-1, 1]) {
    r.push().move(s * 0.115, 0, 0);
    r.box(0.17, 0.5, 0.17, TANK).push().ry(Q).box(0.14, 0.5, 0.14, tint(TANK, 1.15)).pop();
    r.box(0.18, 0.08, 0.18, ink, 0, -0.25, 0)
      .box(0.12, 0.08, 0.12, tint(TANK, 1.3), 0, 0.28, 0)
      .box(0.06, 0.07, 0.06, STEEL, 0, 0.34, 0);
    r.box(0.178, 0.06, 0.178, cream, 0, 0.12, 0);
    r.pop();
  }
  r.box(0.3, 0.05, 0.06, STEEL, 0, 0.37, 0).box(0.08, 0.08, 0.1, yellow, 0, 0.37, 0.02);
  r.box(0.42, 0.05, 0.19, ink, 0, 0.02, 0);
}
/**
 * The tank on their back, with the straps over their shoulders and the hose round to their mouth. The rig is at the
 * middle of their back (screen/models.ts BACK).
 */
export function worn(r: Rig) {
  tank(r.push().move(0, -0.02, 0.12));
  r.pop();
  for (const s of [-1, 1])
    r.box(0.07, 0.05, 0.46, ink, s * 0.17, 0.25, -0.16).box(0.07, 0.4, 0.04, ink, s * 0.17, 0.06, -0.4);
  r.box(0.1, 0.07, 0.03, yellow, 0, -0.06, -0.41).box(0.38, 0.05, 0.03, ink, 0, -0.06, -0.4);
  r.limb(0.06, 0.36, 0.1, 0.3, 0.42, -0.14, 0.05, ink)
    .limb(0.3, 0.42, -0.14, 0.06, 0.42, -0.5, 0.05, ink)
    .box(0.13, 0.09, 0.09, ink, 0.02, 0.43, -0.5);
}
/** A fin over the shoe of a foot (screen/models.ts FEET, which is up at the shin). */
export const wornFin = (r: Rig) => fin(r.move(0, -0.3, 0));
/** One fin, on a foot that points along -z from the rig: a cuff round the heel, then a blade that widens. */
export function fin(r: Rig) {
  const dark = tint(FIN, 0.72);
  r.box(0.23, 0.12, 0.26, dark, 0, -0.03, -0.04);
  r.push().move(0, -0.07, -0.16).rx(-0.08);
  r.box(0.24, 0.045, 0.2, FIN, 0, 0, -0.08)
    .box(0.32, 0.04, 0.2, FIN, 0, 0, -0.27)
    .box(0.38, 0.035, 0.12, tint(FIN, 1.25), 0, 0, -0.42);
  for (const s of [-1, 1])
    r.push()
      .move(s * 0.13, 0.015, -0.2)
      .ry(-s * 0.13)
      .box(0.04, 0.06, 0.5, dark)
      .pop();
  r.pop();
}
