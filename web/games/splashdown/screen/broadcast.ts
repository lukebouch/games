// What whoever chooses for spectators, and a TV, are told of the match.
import { ALIVE } from '../../../engine/match/states.ts';
import type { Told } from '../../../engine/screen/spectator.ts';
import { circleOf } from '../fight/ring.ts';
import { ABOARD, AIR } from '../protocol.ts';
import type { Play } from './play.ts';

/** Someone nearer than this to the ring is about to be caught by it, in metres. */
const NEAR_RING = 4;

export function toldOf(play: Play): Told {
  const { match, colour } = play;
  const isAboard = (id: number) => listed(match.view.aboard, ABOARD, id);
  const isFalling = (id: number) => listed(match.view.air, AIR, id);
  const isUp = (id: number) => isAboard(id) || isFalling(id);
  const shotOf = (shot: string) => {
    const { auto, watching } = play.spectator;
    if (!auto || !watching) return shot;
    if (isAboard(watching)) return 'In flight';
    return isFalling(watching) ? 'Dropping in' : shot;
  };
  return {
    standing(id, { x, z }) {
      const ring = circleOf(match.view.ring, match.ringLeft());
      return { danger: !isUp(id) && Math.hypot(x - ring.x, z - ring.z) > ring.r - NEAR_RING };
    },
    hides: isUp,
    coverage(shot) {
      const { players, ring } = match.view;
      const left = players.filter(p => p.f & ALIVE).length;
      return {
        title: `${shotOf(shot)} · ${left} left`,
        field: { ring: circleOf(ring, match.ringLeft()), initialRadius: ring.r },
        rows: id => ({ color: colour(id), stat: `${match.player(id)!.splats} soaked` }),
      };
    },
  };
}
/** Whether `id` begins any of the runs of `stride` numbers that `list` is made of. */
function listed(list: readonly number[], stride: number, id: number) {
  for (let i = 0; i < list.length; i += stride) if (list[i] === id) return true;
  return false;
}
