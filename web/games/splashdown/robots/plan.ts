// How much a robot would like each way of playing just now.
import { crowding, likes, sway, WAYS, type Moment, type Way } from '../../../engine/robots/plans.ts';
import type { Mood, Temper } from '../../../engine/robots/temper.ts';

export function weigh(t: Temper, mood: Mood, now: Moment<Way>): Record<Way, number> {
  const w = likes(t, now);
  sway(w, t, mood, now);
  for (const way of WAYS) w[way] /= 1 + crowding(way, now) * (now.taken[way] ?? 0);
  return w;
}
