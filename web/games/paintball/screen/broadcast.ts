// What whoever chooses for spectators, and a TV, are told of the match.
import type { Told } from '../../../engine/screen/spectator.ts';
import { inZone } from '../../../engine/world.ts';
import { FREEZE_TAG, TEAM_COLORS } from '../rules.ts';
import type { PlayerView } from '../protocol.ts';
import type { Play } from './play.ts';

export function toldOf(play: Play): Told {
  const { match, exploring, colour } = play;
  /** What they have scored, however this is played. */
  const scoreOf = ({ score }: PlayerView) => {
    const { flags, hill, round } = match.view;
    if (match.view.mode === FREEZE_TAG) return `${score} saves · `;
    if (flags) return `${score} captures · `;
    return hill && !round ? `${Math.floor(score)}s · ` : '';
  };
  return {
    standing: (id, { x, y, z }) => ({
      carrier: match.view.flags?.some(f => f.by === id),
      hill: !!match.view.hill && inZone(match.world.zone, x, y, z),
    }),
    hides: () => exploring,
    coverage(shot) {
      const { phase, hill, flags } = match.view;
      const standing = flags?.flatMap(({ state, p }, i) =>
        state === 'carried' ? [] : [{ x: p[0], z: p[2], color: TEAM_COLORS[i] }],
      );
      return {
        title: phase === 'switch' ? 'Switching sides' : shot,
        field: { hill: hill && match.world.zone, flags: standing },
        rows(id, at) {
          const p = match.player(id)!;
          const stat = `${at?.carrier ? 'Flag · ' : ''}${scoreOf(p)}${p.splats} splats`;
          return { color: colour(id), carrier: at?.carrier, stat };
        },
      };
    },
  };
}
