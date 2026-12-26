// How a robot flies its parachute: glides toward where it wants to be, circles or dives off what height it has over,
// and noses up to land.
import type * as P from './fight/guns.ts';
import { clamp, angle as turn } from '../../kit/math.ts';
import type { Air } from './canopy.ts';

type Spot = { x: number; y: number; z: number };
/** How far a canopy glides for each metre it sinks, a little less than it can, so as to arrive with height to lose. */
const GLIDE = 2.1;
/** And how fast it sinks, in metres a second. */
const SINK = 4.6;
/** What to do now to come down on `to`. */
export function steer(b: P.Body, a: Air, to: Spot): { side: number; fwd: number; yaw: number; pitch: number } {
  // The wind goes on carrying them for as long as they are up.
  const [wx, wz] = a.wind ?? [0, 0];
  const up = clamp((b.y - to.y) / SINK, 0, 25);
  const dx = to.x - b.x - wx * up;
  const dz = to.z - b.z - wz * up;
  const far = Math.hypot(dx, dz);
  const h = b.y - to.y;
  const way = Math.atan2(-dx, -dz);
  // Right is below 0 in yaw.
  const off = turn(way - a.head);
  const over = h - far / GLIDE;
  const side = clamp(-off * 1.5 + a.bank * 0.35, -1, 1);
  const flare = h < 5 && b.vy < -1.5;
  const near = far < 25 && h > 18;
  const looks = { yaw: a.head, pitch: -0.3 };
  // Right over it with height to spare, round and round. Otherwise straight for it, diving if there is too much height.
  if (near) return { side: a.bank < 0 ? -0.8 : 0.8, fwd: 0.4, ...looks };
  if (flare) return { side: 0, fwd: -1, ...looks };
  return { side, fwd: over > 25 && Math.abs(off) < 0.6 ? 0.8 : 0, ...looks };
}
