import type { RoomResult } from '../protocol.ts';
import type { Match } from './match.ts';
import type { Room } from './room.ts';

/** The public headlines from this visit, long after the matches themselves are gone. */
export class Results {
  private readonly recent: RoomResult[] = [];

  finish(room: Room) {
    // Quick Play and persistent rooms may outlive the group who played.
    if (room.playlist || room.keepOpenUntil !== undefined || !room.game || !room.match?.result) return;
    this.recent.unshift({
      match: room.matches,
      game: room.game.info.id,
      result: room.match.result,
      seconds: Math.round(room.seconds),
    });
    if (this.recent.length > 8) this.recent.pop();
  }

  view(match: Match | null) {
    if (match || !this.recent.length) return { result: match?.result ?? null };
    return { result: null, results: this.recent };
  }
}
