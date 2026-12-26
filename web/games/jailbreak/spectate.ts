// What someone watching is shown: whoever is nearest to getting away, for a few seconds at a time.
import { inArena, pastLine, roomAt } from './level.ts';
import type { Inmate, View } from './rules.ts';
import type { Context } from '../../kit/game.ts';

/** Seconds before it may cut to someone else. */
const HOLD = 6;

export class Spectate {
  /** The id of the inmate followed, or 0. */
  focus = 0;
  private cutAt = 0;

  /** Picks whom to follow, and tells the TV. `now` is in seconds. */
  view(v: View, now: number, ctx: Pick<Context<unknown, unknown>, 'broadcast'>, nameOf: (id: number) => string) {
    const up = v.players
      .filter(p => !p.dead)
      .sort((a, b) => interest(b) - interest(a) || +(a.id === this.focus) - +(b.id === this.focus));
    if (now >= this.cutAt || !up.some(p => p.id === this.focus)) {
      this.focus = up[0]?.id ?? 0;
      this.cutAt = now + HOLD;
    }
    const front = up.find(p => p.id === this.focus);
    ctx.broadcast?.({
      phase: v.phase,
      title: front ? roomAt(front) : 'Prison yard',
      focus: this.focus,
      rows: v.players.map(({ id, color, level, kills, dead }) => ({
        id,
        name: nameOf(id),
        color,
        stat: `Card ${level} · ${kills} kills`,
        out: dead,
      })),
    });
  }
}
/** How much there is to see of them: out in town, up against the Warden, past the red line, or their keycard. */
function interest(p: Inmate): number {
  if (p.y < 0) return 100 - p.y;
  if (inArena(p)) return 75;
  if (pastLine(p)) return 50;
  return p.level * 5 + (p.swing > 0 ? 2 : 0);
}
