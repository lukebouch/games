// Alongside the lap of honor, looking back at whoever leads it, or on a wide screen at all who won, kept to the left of
// a wide screen and the top of a tall one, where no card is.
import type { Drawn } from '../flying/drawn.ts';
import { halfHeight, type Lens } from './lens.ts';
import { ABREAST, BEHIND } from './parade.ts';
import { still } from '../../../kit/canvas/motion.ts';
import { angle } from '../../../kit/math.ts';

export class Abreast {
  private lens: Lens;
  /** Seconds it has gone along, swaying a little. */
  private time = 0;
  constructor(lens: Lens) {
    this.lens = lens;
  }
  /** `front` is how many fly side by side at the front. */
  frame(dt: number, plane: Drawn, front: number) {
    const { lens } = this;
    const { at, cam, aspect } = lens;
    const tall = aspect < 1;
    if (!lens.follows('abreast')) {
      this.time = 0;
      at.lean = plane.yaw;
      lens.follow('abreast');
    }
    if (!still()) this.time += dt;
    at.lean += angle(plane.yaw - at.lean) * (1 - Math.exp(-dt * 1.6));
    const round = at.lean - 2.62 - 0.3 * Math.sin(this.time * 0.2 + 0.2);
    const off = (tall ? 25 : 21) + (front - 1) * (tall ? 6 : 15.5 / aspect);
    const up = 2.8 + 1.7 * Math.sin(this.time * 0.27);
    // The middle of those who won (parade.ts): with an even number of them it is beside the leader.
    const row = tall ? 0 : front - 1;
    const aside = ((row % 2) * -ABREAST) / 2;
    const back = (row / 4) * BEHIND;
    const sin = Math.sin(at.lean);
    const cos = Math.cos(at.lean);
    const x = plane.x + cos * aside + sin * back;
    const z = plane.z - sin * aside + cos * back;
    at.x = x + Math.sin(round) * off;
    at.z = z + Math.cos(round) * off;
    at.y = plane.y + up;
    at.fov = 50;
    const half = halfHeight(at.fov);
    const pitch = -Math.atan2(up, off);
    const left = row ? 0.4 : 0.53;
    lens.put(pitch - Math.atan((tall ? 0.44 : 0.1) * half), round - Math.atan((tall ? 0 : left) * half * aspect), 0);
    at.yaw = cam.rotation.y;
    at.pitch = cam.rotation.x;
  }
}
