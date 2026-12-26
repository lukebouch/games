// How intense the match is for one player, which decides how much of the music they hear (recordings.ts).
import { CALM, Mood, enemiesFrom, gameWeight } from '../../engine/screen/tension.ts';
import { EXPLORE, playSeconds, type Settings } from './rules.ts';
import type { Own, View } from './protocol.ts';

export class Tension {
  private mood = new Mood();
  private total: number;
  private me: number;
  constructor(settings: Settings, me: number) {
    this.total = playSeconds(settings);
    this.me = me;
  }
  /** `safe` is whether they are in a base. Spectators, and players who are out, feel only the game. */
  view(v: View, own: Own, now: number, safe: boolean): number {
    if (v.mode === EXPLORE) return CALM;
    const near = v.phase === 'play' && !safe && own.me ? enemiesFrom(own.me, v.players, this.me) : [];
    return this.mood.feel(now, this.game(v), own.kit?.streak ?? 0, near);
  }
  private game(v: View) {
    if (v.phase === 'ready' || v.phase === 'switch') return 0;
    // All of it through overtime.
    return gameWeight(v.phase === 'over' || v.overtime ? 0 : v.left, this.total);
  }
}
