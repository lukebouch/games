// What a ball meets of the island's people themselves. The server asks for what it hits, and browsers for where to draw
// it stopping, so both have to answer alike.
import { BALL_R } from '../../../engine/numbers.ts';
import { DOWN, DUCK, GONE, NAP, type Act, type At } from './act.ts';
import type { Person } from './people.ts';

/** One of them, and whoever is with them. */
type Standing = { act: Act; at: At; crew: readonly At[]; person: Person };
/** Whom the last ball asked after met, by their place in `all`, or -1, and which of those together, 0 being whoever leads. */
export const met = { i: -1, n: 0 };

/** How much of how tall they are is left as they are now. */
function stoop({ act, at }: Standing): number {
  if (act[0] === NAP) return 0.5;
  return act[0] === DUCK && at.rest >= 0 ? 0.62 : 1;
}
/** How far along a ball's way it first meets one of them, if that is before `near`, and otherwise `near`. */
export function meets(
  all: readonly Standing[],
  near: number | null,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  met.i = -1;
  for (let i = 0; i < all.length; i++) {
    const o = all[i];
    const isOut = o.act[0] === GONE || (o.act[0] === DOWN && o.at.rest > 2);
    if (isOut || Math.abs(o.at.x - ox) > 12 || Math.abs(o.at.z - oz) > 12) continue;
    const { person, crew } = o;
    const wide = person.wide + BALL_R;
    const tall = person.tall * stoop(o);
    for (let n = 0; n <= crew.length; n++) {
      const at = n ? crew[n - 1] : o.at;
      const far = post(at, wide, n && !person.beside ? tall * 0.75 : tall, ox, oy, oz, dx, dy, dz);
      if (far !== null && (near === null || far < near)) {
        near = far;
        met.i = i;
        met.n = n;
      }
    }
  }
  return near;
}
/** How far along a ball's way it meets something upright and as good as round, or null. */
function post(
  at: At,
  r: number,
  tall: number,
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
): number | null {
  const x = ox - at.x;
  const z = oz - at.z;
  const a = dx * dx + dz * dz;
  const c = x * x + z * z - r * r;
  const m = x * dx + z * dz;
  let far = 0;
  if (c > 0) {
    const s = m * m - a * c;
    if (m >= 0 || s < 0) return null;
    far = (-m - Math.sqrt(s)) / a;
  }
  const y = oy + dy * far - at.y;
  return far <= 1 && y > -BALL_R && y < tall + BALL_R ? far : null;
}
