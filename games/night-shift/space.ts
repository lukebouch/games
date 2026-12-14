// The museum in three dimensions: how big a square of the floor plan is, how tall things stand, and which way is which.
// The server plays on the floor plan (map.ts). Here x is east and z south, as the plan's x and y, both in metres, and y is up.
import type { Museum, Vec } from './map.ts';
import type { Solid } from '../../kit/three/camera.ts';

/** Metres to a square of the plan. */
export const S = 2;
/** How tall the walls are, up to the ceiling. */
export const WALL = 3.4;
/** Eyes: the badger's, and a raccoon's. */
export const GUARD_EYE = 1.5, RACCOON_EYE = 0.8;
/** The top of a plinth, which a statue stands on. */
export const PLINTH = 0.6;
/** How far the guard can look up and down, and a raccoon's camera. */
export const GUARD_PITCH: [number, number] = [-0.75, 0.6], RACCOON_PITCH: [number, number] = [-1, 0.45];

/** The camera's yaw for an angle on the plan, where 0 is east and a quarter turn south. Yaw 0 looks north, along -z. */
export const yawOf = (aim: number) => Math.atan2(-Math.cos(aim), -Math.sin(aim));
/** The other way round. */
export const aimOf = (yaw: number) => Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
/** Forward and sideways, for a camera turned to `yaw`, on the plan, at most 1 long and as the server rounds it. */
export function stepOn(yaw: number, fwd: number, side: number) {
  const n = Math.max(1, Math.hypot(fwd, side)), s = Math.sin(yaw), c = Math.cos(yaw), round = (v: number) => Math.round(v * 100) / 100;
  return { dx: round((-fwd * s + side * c) / n), dy: round((-fwd * c - side * s) / n) };
}
/** Where a spot on the plan is, in metres. */
export const at = (p: Vec, y = 0) => ({ x: p.x * S, y, z: p.y * S });

const solids = new WeakMap<Museum, Solid>();
/** The walls, floor and ceiling, for keeping the camera out of them. Plinths and cases are low enough to look over. */
export function solidOf(m: Museum): Solid {
  let s = solids.get(m);
  if (s) return s;
  const E = 0.02;
  s = {
    cast(ox, oy, oz, dx, dy, dz, max) {
      let t = max;
      if (dy < 0) t = Math.min(t, (oy - E) / -dy); else if (dy > 0) t = Math.min(t, (WALL - E - oy) / dy);
      const flat = Math.hypot(dx, dz);
      if (flat > 1e-9) t = Math.min(t, (m.ray({ x: ox / S, y: oz / S }, Math.atan2(dz, dx), (t * flat) / S) * S) / flat);
      return t < max ? { dist: Math.max(0, t) } : null;
    },
    overlaps(x0, y0, z0, x1, y1, z1) {
      if (y0 < 0 || y1 > WALL) return true;
      for (let y = Math.floor(z0 / S); y <= Math.floor(z1 / S); y++) for (let x = Math.floor(x0 / S); x <= Math.floor(x1 / S); x++) if (m.wall(x, y)) return true;
      return false;
    },
  };
  solids.set(m, s);
  return s;
}
