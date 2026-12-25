// Ottoline's easel, which her picture (canvas.ts) stands on.
import type { Rig } from '../../../../kit/three/rig.ts';
import { WOOD } from '../things.ts';

/** The easel, and the rig left where the middle of its canvas is, which faces +z. Pop it after. */
export function easel(r: Rig) {
  const { x, z, yaw } = EASEL;
  r.push().move(x, 0, z).ry(yaw);
  r.limb(-0.42, 0, 0.12, -0.08, 2, -0.12, 0.05, WOOD)
    .limb(0.42, 0, 0.12, 0.08, 2, -0.12, 0.05, WOOD)
    .limb(0, 0, -0.62, 0, 1.75, -0.13, 0.05, WOOD);
  r.box(1.1, 0.05, 0.14, WOOD, 0, EASEL.y - EASEL.h / 2 - 0.03, 0.05);
}
/** Where the canvas is from where she stands, and its size, in metres. */
export const EASEL = { x: 0.62, y: 1.36, z: -0.86, yaw: -0.62, w: 1.12, h: 0.8 } as const;
/** From the easel's feet to the canvas's middle, leaning back. */
export const onEasel = (r: Rig) => r.move(0, EASEL.y, 0.02).rx(-0.12);
