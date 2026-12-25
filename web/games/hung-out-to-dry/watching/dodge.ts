// Off the poles and the wings of whoever flies by, for those looking on.
import * as land from '../land.ts';
import type { Drawn } from '../flying/drawn.ts';
import type { Lens } from './lens.ts';

/** How far to stay from a pole, and from another plane. */
const POLE = 5;
const PLANE = 15;

export class Dodge {
  private lens: Lens;
  /** How much higher it is than it would be, eased. */
  private up = 0;
  constructor(lens: Lens) {
    this.lens = lens;
  }
  /** Moves only the camera: where it follows the plane from is left as it is. */
  frame(dt: number, who: number, others: ReadonlyMap<number, Drawn>) {
    const { at, cam } = this.lens;
    const { x, y, z } = at;
    for (const { a, b } of land.strung()) {
      this.pole(a);
      this.pole(b);
    }
    let up = 0;
    for (const [id, other] of others) {
      if (id === who || !other.on) continue;
      const far = Math.hypot(other.x - at.x, (other.y - at.y) * 1.4, other.z - at.z);
      if (far < PLANE) up = Math.max(up, PLANE - far);
    }
    this.up += (up - this.up) * (1 - Math.exp(-dt * 5));
    at.y += this.up;
    cam.position.set(at.x, at.y, at.z);
    if (this.up > 0.05) cam.rotation.x -= Math.atan2(at.y - y, 23) * 0.8;
    at.x = x;
    at.y = y;
    at.z = z;
  }
  private pole(top: readonly number[]) {
    const { at } = this.lens;
    const x = at.x - top[0];
    const z = at.z - top[2];
    const far = Math.hypot(x, z) || 1e-3;
    if (far >= POLE || at.y >= top[1] + 4) return;
    at.x = top[0] + (x / far) * POLE;
    at.z = top[2] + (z / far) * POLE;
  }
}
