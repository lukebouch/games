// What does the work in a balloon that drifts by itself: it stays up for its time, and then comes down where that is a
// good place to.
import { TICK } from '../../../shared/protocol.ts';
import { groundAt } from '../../../engine/world.ts';
import type { Host } from '../parts.ts';
import { chartOf } from '../chart.ts';
import type { Balloon } from './fly.ts';
import { courseTo, dry, hold, steer } from './helm.ts';
import type { One } from './one.ts';

/**
 * Once its time is over, how many seconds ahead of where it goes it looks for somewhere to come down, and for how many
 * it is particular about that.
 */
const SOON = 16;
const LATE = 60;

/** What it does at the burner in this tick. */
export function drift(host: Host, c: One): number {
  const { world: w, ticks } = host;
  const q = c.at;
  const course = c.course!;
  if (ticks > c.till) {
    if (q.down) {
      c.course = null;
      return 0;
    }
    if (!course.lands && ticks % 240 === 0) {
      Object.assign(course, comesDownBy(host, q));
      if (ticks > c.till + LATE / TICK && dry(w, q.x, q.z)) course.lands = true;
    }
    return steer(w, q, course, ticks);
  }
  // The wind takes it where it likes, until that is out to sea.
  const far = Math.abs(q.x) > (w.w / 2) * 0.75 || Math.abs(q.z) > (w.d / 2) * 0.75;
  if (!far) return hold(q, Math.max(course.up, groundAt(w, q.x, q.z) + 20));
  // Until then it is always on its way to somewhere else.
  if (course.lands || (host.played && ticks % 300 === 0 && !host.inside(course.x, course.z, 60))) {
    const { ashore } = chartOf(w);
    const to = ashore[Math.floor(host.rnd() * ashore.length)];
    Object.assign(course, courseTo(to.x, to.z, course.y));
  }
  return steer(w, q, course, ticks);
}
/**
 * Wherever it is then, it makes for whatever lies nearest the way it goes, or it might be up there looking for a wind
 * back for the rest of the match.
 */
function comesDownBy(host: Host, q: Balloon) {
  const x = q.x + q.vx * SOON;
  const z = q.z + q.vz * SOON;
  const off = (o: { x: number; z: number }) => (o.x - x) ** 2 + (o.z - z) ** 2;
  const { ashore } = chartOf(host.world);
  const inside = host.played ? ashore.filter(o => host.inside(o.x, o.z, LATE)) : ashore;
  const to = (inside.length ? inside : ashore).reduce((a, b) => (off(b) < off(a) ? b : a));
  return { x: to.x, z: to.z };
}
