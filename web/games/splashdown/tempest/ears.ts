// Which side something great and far off is heard from, for sounds that are played in one's own ears.
import type { Object3D } from 'three';

/** How far to the right of a camera something `x` and `z` metres away from it is, from -1 to 1. */
export function sideOf(cam: Object3D, x: number, z: number): number {
  const { elements } = cam.matrixWorld;
  return (x * elements[0] + z * elements[2]) / (Math.hypot(x, z) || 1);
}
