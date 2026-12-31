// The games a room can pick, what guests have suggested and what the host has lined up.
import { MAX_QUEUE, type GameQueue, type Phase } from '../protocol.ts';
import type { ServerGame } from './match.ts';
import type { SavedRoom } from './player.ts';

export class Shelf {
  private queue: GameQueue = { revision: 0, games: [] };
  private votes: Record<number, string> = {};
  private games: ServerGame[];

  constructor(games: ServerGame[]) {
    this.games = games;
  }
  find(id: unknown) {
    return this.games.find(g => g.info.id === id);
  }
  unlock(games: ServerGame[]) {
    const more = games.filter(g => !this.games.includes(g));
    this.games = [...this.games, ...more];
    return more.map(g => g.info.id);
  }
  save() {
    return {
      ...(this.queue.revision && { queue: this.queue }),
    };
  }
  restore({ queue: q }: SavedRoom) {
    if (q && Array.isArray(q.games) && Number.isSafeInteger(q.revision) && q.revision >= 0)
      this.queue = { revision: q.revision, games: q.games.slice(0, MAX_QUEUE).filter(id => this.find(id)) };
  }
  /** The host and a playing admin can both edit. Replace only the queue they saw. */
  replace(revision: number, games: string[]) {
    if (revision !== this.queue.revision || games.length > MAX_QUEUE || !games.every(id => this.find(id))) return false;
    this.queue = { revision: revision + 1, games: [...games] };
    return true;
  }
  vote(id: number, game: string) {
    if ((this.votes[id] ?? '') === game || (game && !this.find(game))) return false;
    if (game) this.votes[id] = game;
    else this.forget(id);
    return true;
  }
  forget(id: number) {
    delete this.votes[id];
  }
  start(game: string) {
    if (this.queue.games[0] === game)
      this.queue = { revision: this.queue.revision + 1, games: this.queue.games.slice(1) };
    this.votes = {};
  }
  view(host: number, phase: Phase) {
    return {
      ...(host && phase !== 'match' && { queue: this.queue }),
      ...(host && phase === 'pick' && { votes: this.votes }),
    };
  }
}
