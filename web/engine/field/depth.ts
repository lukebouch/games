// Three normally switches a camera when it draws its first mesh. Culling and water reflections need the right
// projection before that, and the switch would throw away the mirror's oblique clipping plane.
import { PerspectiveCamera, type Vector4 } from 'three';

export class ReversedCamera extends PerspectiveCamera {
  override get reversedDepth() {
    return true;
  }
}

/** Reconstruct distance as w / (z + depth) in the screen passes. WebGL normally maps [-1, 1] to [0, 1] when writing
 * a depth. With clip control and reversed depth the projection already gives [1, 0]. */
export function unprojection(cam: PerspectiveCamera, out: Vector4) {
  const p = cam.projectionMatrix.elements;
  if (cam.reversedDepth) out.set(1 / p[0], 1 / p[5], p[10], p[14]);
  else out.set(1 / p[0], 1 / p[5], (p[10] - 1) / 2, p[14] / 2);
}
