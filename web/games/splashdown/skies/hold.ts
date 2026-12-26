// The plane's hold, which rain and snow stay out of while people stand in it.
import { TICK } from '../../../shared/protocol.ts';
import { HOLD_H, HOLD_L, HOLD_W, planeAt } from '../flight.ts';
import type { Mine } from '../parts.ts';
import type { View } from '../protocol.ts';

/** How far past its walls and its roof it counts, and under its floor, in metres. */
const WALLS = 0.3;
const FLOOR = 1;

export class Hold {
  private x = 0;
  private y = 0;
  private z = 0;
  private sin = 0;
  private cos = 1;

  /** Whether they are in it, and if so where it is by now is kept for `has`. */
  board(v: View, me: Mine | null): boolean {
    const a = me?.aboard;
    if (v.phase !== 'ready' && !a) return false;
    const p = planeAt(v.flight, a && v.phase !== 'ready' ? a.t * TICK : -v.left);
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
    this.sin = Math.sin(p.yaw);
    this.cos = Math.cos(p.yaw);
    return true;
  }

  /** Whether a place is inside it. */
  readonly has = (x: number, y: number, z: number): boolean => {
    const dx = x - this.x;
    const dz = z - this.z;
    return (
      Math.abs(dx * this.cos - dz * this.sin) < HOLD_W / 2 + WALLS &&
      Math.abs(dx * this.sin + dz * this.cos) < HOLD_L / 2 + WALLS &&
      y > this.y - FLOOR &&
      y < this.y + HOLD_H + WALLS
    );
  };
}
