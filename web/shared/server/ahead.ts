import type { Settings } from '../protocol.ts';
import type { ServerGame } from './match.ts';

/** Gets a room's next match ready while the room waits to start it, and holds what the game has dealt of it by then. */
export class Ahead {
  /** For everyone to be told, and then for the match: see ServerGame.ahead. Empty until something is dealt. */
  told: { ahead?: unknown } = {};
  /** The game and settings it goes with. */
  private key = '';
  /** What was dealt when getting ready last broke. */
  private broke?: object;
  private readonly failed: (e: unknown) => void;
  constructor(failed: (e: unknown) => void) {
    this.failed = failed;
  }

  /**
   * Every tick the room waits, with the settings the match would have. `room` is the same for all of its matches, and
   * `spent` the milliseconds that have gone into this tick already. True if there is something new to tell.
   */
  prepare(game: ServerGame, settings: Settings, room: object, spent = 0): boolean {
    const isNew = this.deal(game, settings, room);
    try {
      game.prepare?.(settings, this.told.ahead, spent);
    } catch (e) {
      // A match can always start without. It is said once for each, not every tick.
      if (this.broke !== this.told) this.failed(e);
      this.broke = this.told;
    }
    return isNew;
  }
  /** Has the game deal, unless it already has for the settings as they are. If that breaks, the match deals its own. */
  private deal({ info, ahead }: ServerGame, settings: Settings, room: object): boolean {
    if (!ahead) return false;
    const key = JSON.stringify([info.id, ...ahead.by.map(k => settings[k])]);
    if (this.key === key) return false;
    this.key = key;
    this.told = {};
    try {
      this.told = { ahead: ahead.deal(settings, room) };
    } catch (e) {
      this.failed(e);
    }
    return true;
  }
  /** The match starts, and takes what was dealt with it, and whom to tell if that is no good. The next is dealt afresh. */
  take(game: ServerGame, settings: Settings, room: object) {
    this.deal(game, settings, room);
    const { told } = this;
    this.drop();
    return { ...told, failed: this.failed };
  }
  drop() {
    this.told = {};
    this.key = '';
  }
}
