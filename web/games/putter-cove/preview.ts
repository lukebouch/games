// Sample the same motion as the match. Only the shooter sees these dots.
import type { Point, Hole } from './course.ts';
import { move, putt, resting, type Ball, type Shot } from './roll.ts';

export function trail(h: Hole, b: Ball, s: Shot, guide: number) {
  const copy = { ...b };
  const path: Point[] = [];
  putt(copy, s);
  let last: Point = b;
  for (let i = 0; i < 180 && !resting(copy); i++) {
    move(h, copy);
    if (Math.hypot(copy.x - last.x, copy.y - last.y) > 16) {
      last = { x: copy.x, y: copy.y };
      path.push(last);
    }
    if (guide === 0 && (path.length >= 3 || copy.hits > b.hits || copy.trips > b.trips)) return { path };
    if (guide === 1 && (copy.hits > b.hits || copy.trips > b.trips)) return { path };
  }
  return guide === 0 ? { path } : { path, end: copy };
}
