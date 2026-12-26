import { crowded, placeFor } from '../gear.ts';
import type { Body } from '../physics.ts';
import { SOLO } from '../rules.ts';
import type { Play } from './play.ts';

/** Where a sentry of yours would stand, or why it can't. */
export function sentrySpot({ match }: Pick<Play, 'match'>, m: Body, yaw: number) {
  const at = placeFor(match.world, m, yaw);
  if (!at) return 'No room for it here';
  const side = match.mine?.team ?? SOLO;
  const ours = (match.view.sentries ?? [])
    .filter(s => s.by === match.myId || (side >= 0 && match.player(s.by)?.team === side))
    .map(s => ({ x: s.p[0], z: s.p[2] }));
  const why = crowded(match.world, side, at.x, at.z, ours);
  if (!why) return at;
  if (why === 'sentry') return 'Too close to another sentry';
  return match.teams ? 'Too close to their base' : 'Too close to a base';
}
