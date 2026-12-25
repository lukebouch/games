// Someone on foot who walks into something big, or whom it runs into: what both craft (drive.ts) and steeds
// (steeds/step.ts) do to them. The server and browsers both run it.
import type { World } from '../../../engine/world.ts';
import { slide } from '../../../engine/world.ts';
import { TICK } from '../../../shared/protocol.ts';
import * as P from '../fight/guns.ts';
import type { Jumper } from '../jumper.ts';

/** How far they slip along its side in a tick as they walk into it, so that whoever only means to go on gets round it. */
const SLIP = 0.035;

/**
 * Pushes them out of its side, `way` being the way out and `deep` how far they are in, by at most `push` in a tick and
 * further if it comes at them. It is at `x`, `z` and goes `vx`, `vz`. Gives how fast they met.
 */
export function pushOut(
  w: World,
  b: Jumper,
  deep: number,
  way: { x: number; z: number },
  x: number,
  z: number,
  vx: number,
  vz: number,
  push: number,
): number {
  const h = P.heightOf(b);
  const hit = vx * way.x + vz * way.z - b.vx * way.x - b.vz * way.z;
  const go = Math.min(deep, push + Math.max(0, hit) * TICK);
  // The way they are already going along it, or else to its nearer end.
  const along = b.vz * way.x - b.vx * way.z;
  const side = Math.abs(along) > 0.5 ? along : way.x * (b.z - z) - way.z * (b.x - x);
  let slip = 0;
  if (b.vx * way.x + b.vz * way.z < -1) slip = side < 0 ? -SLIP : SLIP;
  const dx = way.x * go - way.z * slip;
  const dz = way.z * go + way.x * slip;
  b.x += slide(w, 0, dx, b.x - 0.3, b.y + 0.05, b.z - 0.3, b.x + 0.3, b.y + h, b.z + 0.3);
  b.z += slide(w, 2, dz, b.x - 0.3, b.y + 0.05, b.z - 0.3, b.x + 0.3, b.y + h, b.z + 0.3);
  return hit;
}
