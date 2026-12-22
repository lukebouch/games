// Who in the voice call hears whom on the field: see kit/proximity.ts.
import type { Spot } from '../../kit/proximity.ts';
import { throughLeaves } from './night.ts';
import { sees, sunk, type World } from './world.ts';

/** Sideways and up from the speaker's head: a voice comes round a corner, or over a low wall, a little at a time. */
const AROUND = [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.9]];

/** How much of the way from one head to another is shut off by walls, 0 to 1. Leaves let sound through. */
export function walls(w: World, a: Spot, b: Spot): number {
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, sx = -dz / l, sz = dx / l;
  let shut = 0;
  for (const [side, up] of AROUND) {
    const x = b.x + sx * side, y = b.y + up, z = b.z + sz * side;
    if (!sees(w, a.x, a.y, a.z, x, y, z) && !throughLeaves(w, a.x, a.y, a.z, x, y, z)) shut++;
  }
  // Little gets through the surface of deep water, either way.
  const under = w.deeps && !!sunk(w, a.x, a.y, a.z) !== !!sunk(w, b.x, b.y, b.z);
  return under ? Math.max(0.8, shut / AROUND.length) : shut / AROUND.length;
}
