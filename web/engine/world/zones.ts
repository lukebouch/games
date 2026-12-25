// The capture area, and the teams' bases.
import type { Base, World, Zone } from '../world.ts';

export const inZone = (q: Zone, x: number, y: number, z: number) =>
  Math.abs(x - q.x) <= q.w / 2 && Math.abs(z - q.z) <= q.d / 2 && y > q.y - 0.5 && y < q.y + q.h;

/** The base these feet are in, if any. */
export const baseAt = (w: World, x: number, y: number, z: number): Base | undefined =>
  w.bases.find(q => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1 && y > q.y0 - 0.5 && y < q.y1);

/** How far along a line, 0 to 1, it first goes into or out of a base. Infinity if it doesn't. */
export function crosses(w: World, x: number, y: number, z: number, dx: number, dy: number, dz: number): number {
  let first = Infinity;
  for (const q of w.bases) {
    let enter = -Infinity;
    let leave = Infinity;
    for (const [from, d, lo, hi] of [
      [x, dx, q.x0, q.x1],
      [y, dy, q.y0, q.y1],
      [z, dz, q.z0, q.z1],
    ]) {
      if (!d) {
        if (from <= lo || from >= hi) leave = -Infinity;
        continue;
      }
      const a = (lo - from) / d;
      const b = (hi - from) / d;
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter >= leave) continue;
    const at = enter >= 0 ? enter : leave;
    // Starting on the very edge and heading away isn't crossing it.
    if (at >= 0 && at <= 1 && !(at === leave && leave < 1e-9)) first = Math.min(first, at);
  }
  return first;
}
