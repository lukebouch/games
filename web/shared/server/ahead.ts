import type { Settings } from '../protocol.ts';
import type { ServerGame } from './match.ts';

/** Gets a room's next match ready while the room waits to start it, and holds what the game has dealt of it by then. */
export class Ahead {
  /** For everyone to be told, and then for the match: see ServerGame.ahead. Empty until something is dealt. */
  told: { ahead?: unknown } = {};
  /** The game and settings it goes with. */
  private key = '';
  private readonly failed: (e: unknown) => void;
  constructor(failed: (e: unknown) => void) {
    this.failed = failed;
  }

  /**
   * Every tick the room waits, with the settings the match would have. `room` is the same for all of its matches. True
   * if there is something new to tell.
   */
  prepare(game: ServerGame, settings: Settings, room: object): boolean {
    const isNew = this.deal(game, settings, room);
    game.prepare?.(settings, this.told.ahead);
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
  /** The match starts, and takes what was dealt with it. The next is dealt afresh. */
  take(game: ServerGame, settings: Settings, room: object) {
    this.deal(game, settings, room);
    const { told } = this;
    this.drop();
    return told;
  }
  drop() {
    this.told = {};
    this.key = '';
  }
}
