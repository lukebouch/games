import { points, trace, type Shot, type Spot } from './physics.ts';
import { turn } from '../../kit/math.ts';

/** Try a few plausible shots against the rails and reels, with no knowledge of anyone else's plans. */
export function choose(start: Spot, reels: Spot[]): Shot {
  const aim = Math.atan2(-start.y, -start.x);
  let best = -Infinity;
  let choice: Shot = { angle: aim, power: 0.58 };
  for (let i = 0; i < (reels.length ? 6 : 2); i++) {
    const offset = (Math.random() - 0.5) * (i < 2 ? 0.47 : 1.6);
    const shot = { angle: turn(aim + offset), power: 0.46 + Math.random() * (i < 2 ? 0.27 : 0.53) };
    const stop = trace(start, shot, reels).at(-1)!;
    const merit = points(stop) + 2 * Math.random() - Math.hypot(stop.x, stop.y) / 40;
    if (merit > best) {
      choice = shot;
      best = merit;
    }
  }
  return choice;
}
