// A robot tries a few real putts, then favours the one nearest the flag
// along the fairway. Distance as the gull flies is misleading on a dogleg.
import { clamp } from '../../kit/math.ts';
import type { Hole, Point } from './course.ts';
import { aimAt, move, putt, resting, type Ball, type Shot } from './roll.ts';

function toGo(h: Hole, p: Point) {
  let best = Infinity,
    left = 0;
  for (let i = h.route.length - 1; i > 0; i--) {
    const a = h.route[i],
      b = h.route[i - 1];
    const x = b.x - a.x,
      y = b.y - a.y;
    const len = Math.hypot(x, y);
    const on = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / len, 0, len);
    const across = Math.hypot(p.x - a.x - (x * on) / len, p.y - a.y - (y * on) / len);
    if (across < h.width * 0.6) best = Math.min(best, left + on + across * 1.6);
    left += len;
  }
  return best;
}

export function choose(h: Hole, b: Ball, random = Math.random): Shot {
  let best = Infinity;
  let shot = aimAt(b, h.cup);
  function tryLine(s: Shot) {
    const trial = { ...b };
    putt(trial, s);
    while (!resting(trial)) move(h, trial);
    const score = trial.in ? -1 : toGo(h, trial);
    if (score < best) {
      best = score;
      shot = s;
    }
  }
  for (let i = h.route.length - 1; i >= 0 && best >= 0; i--) tryLine(aimAt(b, h.route[i]));
  for (const mouth of h.pipes ?? []) tryLine(aimAt(b, mouth));
  const offset = random() * Math.PI * 2;
  for (let i = 0; i < 20 && best >= 0; i++) {
    tryLine({ angle: offset + (i * Math.PI) / 10, power: 0.4 + random() * 0.6 });
  }
  // Even a good line can be a little wide or short.
  return {
    angle: shot.angle + (random() - 0.5) * 0.18,
    power: clamp(shot.power * (0.945 + 0.11 * random()), 0.04, 1),
  };
}
