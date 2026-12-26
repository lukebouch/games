// What a robot can make out: who is in plain sight, and corners to see round.
import { eyeOf } from '../../../engine/body.ts';
import { cast, murky, sees, type World } from '../../../engine/world.ts';
import type { Player } from '../fight/players.ts';
import type { Splashdown } from '../match.ts';

export type Spot = { x: number; y: number; z: number };
/** Whether someone is in plain sight, whichever way they are facing. */
export const plain = (m: Splashdown, p: Player, o: Player) =>
  !murky(m.world, p.body.x, eyeOf(p.body), p.body.z, o.body.x, eyeOf(o.body), o.body.z) &&
  !m.hides(o, p) &&
  !m.veils(p.body.x, eyeOf(p.body), p.body.z, o.body.x, o.body.y + 1, o.body.z) &&
  [1.5, 0.9].some(h =>
    sees(m.world, p.body.x, eyeOf(p.body), p.body.z, o.body.x, o.body.y + (o.body.crouch ? h * 0.66 : h), o.body.z),
  );
export const toward = (from: Spot, to: Spot) => Math.atan2(from.x - to.x, from.z - to.z);
/** How far to the right of someone facing `yaw` a spot is. */
export const across = (b: Spot, yaw: number, s: Spot) => (s.x - b.x) * Math.cos(yaw) - (s.z - b.z) * Math.sin(yaw);
/**
 * Looks out from an eye either side of `way` for the nearest corner ahead: something close on one side and open ground
 * just past it. Which way to look to see round it, or null.
 */
export function edge(w: World, x: number, y: number, z: number, way: number): number | null {
  const offs = [-0.8, -0.55, -0.3, 0, 0.3, 0.55, 0.8];
  const far = offs.map(o => {
    const a = way + o;
    const hit = cast(w, x, y, z, -Math.sin(a), 0, -Math.cos(a), 20);
    return hit ? hit.dist : 20;
  });
  let best: number | null = null;
  let near = 10;
  for (let i = 0; i + 1 < offs.length; i++) {
    const [s, l] = far[i] < far[i + 1] ? [i, i + 1] : [i + 1, i];
    // Looks just past the edge, into where the open is.
    if (far[s] < near && far[l] > far[s] + 5) {
      near = far[s];
      best = way + offs[l] + (offs[s] - offs[l]) * 0.3;
    }
  }
  return best;
}
