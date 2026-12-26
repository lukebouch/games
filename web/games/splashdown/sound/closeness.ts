// How close the ring is to catching somebody, as the music goes by it.
import { clamp } from '../../../kit/math.ts';
import { circleOf, isClosing, type Ring } from '../fight/ring.ts';

/** How near its edge is felt while it closes, in metres. */
const EDGE = 45;
/**
 * From 0 to 1 at `x`, `z`, with `left` seconds to go: all of it once it has them. Nothing while it holds still, unless
 * they are outside.
 */
export function closeness(ring: Ring, left: number, x: number, z: number) {
  const c = circleOf(ring, left);
  const out = Math.hypot(x - c.x, z - c.z) - c.r;
  return out > 0 ? 1 : isClosing(ring, left) ? 0.85 * clamp(1 + out / EDGE, 0, 1) : 0;
}
