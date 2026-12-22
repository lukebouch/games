// How a robot flies its parachute: glides toward where it wants to be, circles or dives off what height it has over, and flares.
import type * as P from '../paintball/physics.ts';
import { clamp, angle as turn } from '../../kit/math.ts';
import type { Air } from './canopy.ts';
import { LOW } from './drop.ts';

type Spot = { x: number; y: number; z: number };
/** How far a canopy glides for each metre it sinks, a little less than it can, so as to arrive with height to lose. */
const GLIDE = 2.1;
/** How far the plane's speed carries someone who falls until their canopy opens by itself, from `h` metres over where they are going. */
export const throwOf = (h: number) => Math.min(130, 60 + Math.max(0, h - LOW) * 0.65);

/** What to do now to come down on `to`. `pull` opens the canopy. */
export function steer(b: P.Body, a: Air, to: Spot): { side: number; fwd: number; yaw: number; pitch: number; pull: boolean } {
  const dx = to.x - b.x, dz = to.z - b.z, far = Math.hypot(dx, dz), h = b.y - to.y, way = Math.atan2(-dx, -dz);
  if (!a.open) return { side: 0, fwd: clamp(far / 30, 0, 1), yaw: way, pitch: -0.7, pull: h - 45 < far / GLIDE };
  // Right is below 0 in yaw.
  const off = turn(way - a.head), over = h - far / GLIDE, side = clamp(-off * 1.5 + a.bank * 0.35, -1, 1);
  const flare = h < 5 && b.vy < -1.5, near = far < 25 && h > 18;
  return {
    // Right over it with height to spare, round and round. Otherwise straight for it, diving if there is too much height.
    side: near ? a.bank < 0 ? -0.8 : 0.8 : flare ? 0 : side,
    fwd: flare ? -1 : over > 25 && Math.abs(off) < 0.6 && !near ? 0.8 : 0,
    yaw: a.head, pitch: -0.3, pull: false,
  };
}
