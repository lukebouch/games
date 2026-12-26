// Has the voice call heard from where everyone stands.
import { walls } from '../earshot.ts';
import { EYE, EYE_LOW } from '../numbers.ts';
import { lerp } from '../../kit/math.ts';
import type { Speaker } from '../../kit/proximity.ts';
import { ALIVE } from '../match/states.ts';
import type { Play } from './play.ts';

/** `waits` is whether somebody out, of whom the bits are given, is to come back, and can talk to their side meanwhile. */
export function hearVoices(
  { ctx, match, eyes, bodies }: Pick<Play, 'ctx' | 'match' | 'eyes' | 'bodies'>,
  waits: (f: number) => boolean,
) {
  function mouth(id: number): Speaker | null {
    const p = match.player(id);
    if (!p) return null;
    const team = match.teams ? p.team : -1;
    if (waits(p.f)) return { team, radioOnly: true };
    const d = bodies.get(id);
    if (!(p.f & ALIVE) || !d || !(d.shown || d.out >= 0)) return null;
    return { x: d.x, y: d.y + lerp(EYE, EYE_LOW, d.crouch), z: d.z, team };
  }
  ctx.hearing({
    // Everyone hears everyone once the match is over.
    ear() {
      if (!match.on || !match.mine || match.view.phase === 'over') return null;
      const { x, y, z } = eyes.eye;
      return { x, y, z, yaw: eyes.cam.yaw, team: match.side };
    },
    mouth,
    walls: (a, b) => (match.land ? walls(match.land, a, b) : 0),
  });
}
