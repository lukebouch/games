// What a robot can make out: who is in plain sight.
import { eyeOf } from '../../../engine/body.ts';
import { clouded, shows } from '../../../engine/robots/spots.ts';
import type { Player } from '../fight/players.ts';
import type { Splashdown } from '../match.ts';

/** Whether someone is in plain sight, whichever way they are facing. */
export function plain(m: Splashdown, p: Player, o: Player) {
  const { body: a } = p;
  const { body: b } = o;
  if (clouded(m.world, a, b) || m.hides(o, p) || m.veils(a.x, eyeOf(a), a.z, b.x, b.y + 1, b.z)) return false;
  return shows(m.world, a, b);
}
