// The paintbrush as it is seen: how a swipe of it goes, and the brush itself, out of boxes.
import { C, STEEL, WOODS, tint } from '../../engine/look.ts';
import type { Rig } from '../../kit/three/rig.ts';

const { cream } = C;
const [wood, dark] = WOODS;

/** How far round to the right it is drawn back, and then to the left it goes, in radians. */
const ROUND = 1.2;
const smooth = (x: number) => {
  const u = Math.min(1, Math.max(0, x));
  return u * u * (3 - 2 * u);
};
/**
 * How a swipe goes, `t` seconds after it lands, or before if less than 0: how far round to the right it is, and how far
 * it has been brought out, from 0 to 1.
 */
export const strokeOf = (t: number) => ({
  turn: ROUND * (1 - 2 * smooth((t + 0.06) / 0.16)),
  out: smooth((t + 0.16) / 0.1) * (1 - smooth((t - 0.2) / 0.2)),
});

/** A house painter's, held where the rig is and pointing along -z, on its edge so that it leaves a wide streak. */
export function brush(r: Rig, c: string) {
  r.box(0.08, 0.1, 0.26, wood, 0, 0, -0.1)
    .box(0.09, 0.14, 0.04, dark, 0, 0, 0.1)
    .box(0.1, 0.32, 0.12, wood, 0, 0, -0.28)
    .box(0.12, 0.38, 0.1, STEEL, 0, 0, -0.38)
    .box(0.1, 0.36, 0.12, cream, 0, 0, -0.48)
    .box(0.115, 0.38, 0.18, c, 0, 0, -0.62)
    .box(0.08, 0.3, 0.06, tint(c, 1.24), 0, 0, -0.73);
}
