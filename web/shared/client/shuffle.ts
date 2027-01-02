import { pick } from '../../kit/math.ts';
import { defaultsOf, seatsFor, type GameInfo, type Settings } from '../protocol.ts';

/** One host's view of the shelf during this visit to a room. */
export class GameShuffle {
  private readonly settings = new Map<string, Settings>();
  private readonly tried = new Set<string>();
  private last = '';

  /** The room's own settings take precedence over the host's defaults once it has opened the game. */
  see(id: string, settings: Settings) {
    this.settings.set(id, settings);
    this.tried.add(id);
    this.last = id;
  }

  next(games: GameInfo[], people: number, saved: (g: GameInfo) => Settings, random = Math.random) {
    const playable = games.filter(g => g.players[0] <= people);
    if (!playable.length) return;
    const room = playable.map(g => {
      const settings = this.settings.get(g.id) ?? { ...defaultsOf(g.settings), ...saved(g) };
      return Math.min(people, seatsFor(g, settings));
    });
    // When everybody would have to take turns, keep as many in the game as possible.
    const most = Math.max(...room);
    const pool = playable.filter((_, i) => room[i] === most);
    const fresh = pool.filter(g => !this.tried.has(g.id));
    if (fresh.length) return pick(fresh, random);
    this.tried.clear();
    return pick(pool.length > 1 ? pool.filter(g => g.id !== this.last) : pool, random);
  }
}
