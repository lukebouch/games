import type { Player } from './rules.ts';
import type { Hole } from './course.ts';

/** Only the holes already entered on the card count toward a player's total. */
export function relative(p: Pick<Player, 'card' | 'score'>, holes: readonly Hole[]) {
  if (!p.card.length) return '–';
  const par = p.card.reduce((n, _, i) => n + holes[i].par, 0);
  const difference = p.score - par;
  if (difference === 0) return 'E';
  return difference > 0 ? '+' + difference : '−' + -difference;
}
