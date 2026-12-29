// The paintbrush: whom a swipe gets to, and where it leaves its streak. When one starts and lands is in physics.ts.
import { angle, clamp } from '../../kit/math.ts';
import { eyeOf, heightOf } from '../../engine/body.ts';
import { HALF } from '../../engine/numbers.ts';
import { cast, crosses, sees, type World } from '../../engine/world.ts';
import { BEHIND_THEM, BRUSH_ARC, BRUSH_REACH, BRUSH_TILT } from './rules.ts';

type Spot = { x: number; y: number; z: number };
type Standing = Spot & { crouch: boolean };
type Way = { yaw: number; pitch: number };
/** Where it touches someone, which way back it came from, and how far off that is. */
export type Touch = { at: Spot; n: Spot; d: number };

/** Ways across the arc that it leaves a mark, as a share of how far to either side it goes. */
const ACROSS = [-1.2, -0.6, 0, 0.6, 1.2];

/** What a swipe of someone at `b` does to whoever stands at `o`: null if it doesn't get to them. */
export function touches(w: World, b: Standing, k: Way, o: Standing, reach = BRUSH_REACH): Touch | null {
  const eye = eyeOf(b);
  const tall = heightOf(o);
  const dx = o.x - b.x;
  const dz = o.z - b.z;
  const flat = Math.hypot(dx, dz);
  const near = Math.max(0, flat - HALF);
  const y = clamp(eye, o.y, o.y + tall);
  const d = Math.hypot(near, y - eye);
  if (d > reach) return null;
  // Any part of them will do, so someone near takes up more of the way round. Right up against them, all of it.
  const wide = BRUSH_ARC + Math.atan2(HALF, near);
  if (flat > HALF && Math.abs(angle(Math.atan2(-dx, -dz) - k.yaw)) > wide) return null;
  const low = Math.atan2(o.y - eye, near) - BRUSH_TILT;
  const high = Math.atan2(o.y + tall - eye, near) + BRUSH_TILT;
  if (k.pitch < low || k.pitch > high) return null;
  // Not through a wall, nor over the edge of a base, as no paint goes in or out.
  const open = [y, o.y + tall * 0.5].some(
    to => sees(w, b.x, eye, b.z, o.x, to, o.z) && crosses(w, b.x, eye, b.z, dx, to - eye, dz) > 1,
  );
  if (!open) return null;
  const n = flat > 1e-6 ? { x: -dx / flat, y: 0, z: -dz / flat } : { x: Math.sin(k.yaw), y: 0, z: Math.cos(k.yaw) };
  return { at: { x: o.x + n.x * HALF, y: Math.min(y, o.y + tall - 0.3), z: o.z + n.z * HALF }, n, d };
}

/** Where a swipe leaves paint on the field, from left to right. */
export function streak(w: World, b: Standing, { yaw, pitch }: Way) {
  const eye = eyeOf(b);
  // Across the view rather than around the compass, so that it's as wide on the ground as on a wall.
  return ACROSS.flatMap(a => {
    const side = Math.sin(a * BRUSH_ARC);
    const along = Math.cos(a * BRUSH_ARC);
    const flat = along * Math.cos(pitch);
    const dx = side * Math.cos(yaw) - flat * Math.sin(yaw);
    const dz = -side * Math.sin(yaw) - flat * Math.cos(yaw);
    const hit = cast(w, b.x, eye, b.z, dx, along * Math.sin(pitch), dz, BRUSH_REACH);
    return hit && crosses(w, b.x, eye, b.z, hit.x - b.x, hit.y - eye, hit.z - b.z) > 1 ? [hit] : [];
  });
}

/** Whether `from` is behind someone at `o` who looks along `yaw`. */
export const isBehind = (o: Spot, yaw: number, from: Spot) =>
  Math.abs(angle(Math.atan2(o.x - from.x, o.z - from.z) - yaw)) > BEHIND_THEM;
