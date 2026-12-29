// Who was in a match before and has been removed from it, so that it can give them back what they had.
import type { Match } from './match.ts';
import type { Player } from './player.ts';

export class Former {
  /** The id each had in the match, by their token, until they are back. */
  private readonly ids = new Map<string, number>();
  /** Another match knows nothing of them. */
  clear() {
    this.ids.clear();
  }
  /** Takes someone who had a seat out of the match. */
  remove(p: Player, match: Match | null) {
    this.ids.set(p.token, p.id);
    match?.remove(p.id);
  }
  /** Brings someone into the match, telling it who they were there if they had been removed. */
  join(p: Player, match: Match) {
    const was = this.ids.get(p.token);
    this.ids.delete(p.token);
    if (was) match.join(p.id, p.color, was);
    else match.join(p.id, p.color);
  }
}
