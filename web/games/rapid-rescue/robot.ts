import { clamp, round } from '../../kit/math.ts';
import { closest, type Control, type Raft } from './physics.ts';
import { channel, type Route } from './river.ts';

/** Keep to the open water when the crew rests. Leave a throw to a person until the pup is alongside. */
export function guide(r: Route, b: Raft): Control {
  const i = closest(r, b);
  const want = channel(r, b.d + 2);
  return { dx: round(clamp((want - b.x) * 0.55, -1, 1), 16), dy: 0, cast: i >= 0 && b.d >= r.pups[i].d };
}
