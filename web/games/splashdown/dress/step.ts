// How a floor laid for the day is to walk on: ice gives little to push against. Run by the server and by whoever is on
// it.
import type { World } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';

/** Whether they stand on something slippery, and how much of their usual grip that leaves them. */
export function grip(w: World, b: Jumper) {
  if (b.ground && !b.ride) {
    for (const f of w.floors!) {
      if (
        f.slick !== undefined &&
        b.x > f.x0 &&
        b.x < f.x1 &&
        b.z > f.z0 &&
        b.z < f.z1 &&
        Math.abs(b.y - f.y1) < 0.06
      ) {
        b.slick = f.slick;
        return;
      }
    }
  }
  if (b.slick !== undefined) delete b.slick;
}
