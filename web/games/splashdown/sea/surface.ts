// How high the sea stands and which way it runs: the one place that swimmers and boats ask, so that whatever moves the
// sea has only to answer here.
import { groundAt, watersAt, type World } from '../../../engine/world.ts';
import { tideAt } from '../wave/tide.ts';

/**
 * The great wave as it is for someone just now: which one, where from, how big, and ticks since it set off. In their
 * body only while there is one, and replaced, never changed.
 */
export type Tide = { id: number; from: number; size: number; t: number };
/** `vx` and `vz` are how fast the water there carries what is in it, in metres a second. */
export type Surface = { y: number; vx: number; vz: number };

/**
 * The surface of the deep water at `x`, `z`, or null where there is none. `tide` is that of whoever asks (jumper.ts).
 * With one it may be over land, or leave the sea bed bare, so how deep someone is goes by this alone, and by world.ts
 * airy for the rooms of air below: world.ts waterAt and wadeDepth know only the sea at rest.
 */
export function seaAt(w: World, x: number, z: number, tide?: Tide): Surface | null {
  const s = tide && tideAt(w, x, z, tide);
  if (s !== undefined) return s;
  let y: number | null = null;
  for (const q of watersAt(w, x, z)) {
    if (q.deep && x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1 && (y === null || q.y > y)) y = q.y;
  }
  return y === null || groundAt(w, x, z) >= y ? null : { y, vx: 0, vz: 0 };
}
