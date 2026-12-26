import type { Body } from '../fight/guns.ts';
import { SOLO } from '../fight/numbers.ts';
import { crowded, placeFor } from '../fight/thrown.ts';
import type { Play } from './play.ts';

/** Where a sentry of yours would stand, or why it can't. */
export function sentrySpot({ match }: Pick<Play, 'match'>, m: Body, yaw: number) {
  const at = placeFor(match.world, m, yaw);
  if (!at) return 'No room for it here';
  const side = match.mine?.team ?? SOLO;
  const ours = (match.view.sentries ?? [])
    .filter(s => s.by === match.myId || (side >= 0 && match.player(s.by)?.team === side))
    .map(s => ({ x: s.p[0], z: s.p[2] }));
  return crowded(at.x, at.z, ours) ? 'Too close to another sentry' : at;
}
