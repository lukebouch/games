// How intense the match is for one player, which decides how much of the music they hear (sound/show.ts).
import { Mood, enemiesFrom, gameWeight } from '../../../engine/screen/tension.ts';
import type { Own, View } from '../fight/messages.ts';

export class Tension {
  private mood = new Mood();
  private total: number;
  private me: number;
  /** `total` is how many seconds a match is played for. */
  constructor(total: number, me: number) {
    this.total = total;
    this.me = me;
  }
  /** Spectators, and players who are out, feel only the game. */
  view(v: View, own: Own, now: number): number {
    const near = v.phase === 'play' && own.me ? enemiesFrom(own.me, v.players, this.me) : [];
    return this.mood.feel(now, this.game(v), own.kit?.streak ?? 0, near);
  }
  private game(v: View) {
    return v.phase === 'ready' ? 0 : gameWeight(v.phase === 'over' ? 0 : v.left, this.total);
  }
}
