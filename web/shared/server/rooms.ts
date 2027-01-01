import { keptOpen } from '../monitor.ts';
import { errorOf, type Fields, type Log } from './log.ts';
import type { ServerGame } from './match.ts';
import { EMPTY_GRACE, Room, type Keep, type SavedRoom } from './room.ts';

type Options = {
  playable: () => ServerGame[];
  /** Games that rooms can't pick until someone who runs them enters a game code. */
  locked?: ServerGame[];
  log: Log;
  keep: Keep;
  /** A room closed. `facts` are for the log, if nothing went wrong. */
  closed?: (room: Room, facts?: Fields) => void;
  monitoring?: { follow: (room: Room) => void; close: (room: Room) => void };
};

/** The rooms that run on this thread. Whether there may be another, and its code, is for the Directory to say. */
export class RoomManager {
  private options: Options;
  private rooms = new Map<string, Room>();

  constructor(options: Options) {
    this.options = options;
  }
  get size() {
    return this.rooms.size;
  }
  get(code: string) {
    return this.rooms.get(code);
  }
  values() {
    return this.rooms.values();
  }

  private register(room: Room) {
    this.rooms.set(room.code, room);
    this.options.monitoring?.follow(room);
    return room;
  }

  open(code: string, { text, keepOpenUntil }: { text?: string; keepOpenUntil?: SavedRoom['keepOpenUntil'] } = {}) {
    const { playable, log, keep } = this.options;
    const room = this.register(new Room(code, playable(), undefined, log, keep));
    room.keepOpenUntil = keepOpenUntil;
    if (text !== undefined) room.setLobbyMessage('admin', text);
    return room;
  }

  openQuick(code: string) {
    const { playable, log, keep, monitoring } = this.options;
    const game = quickGame(playable());
    if (!game) throw new Error('No Quick Play game');
    return this.register(Room.quick(code, game, log, monitoring ? keep : undefined));
  }

  /** Opens the locked games in it. */
  unlock(room: Room) {
    room.unlock(this.options.locked ?? []);
  }

  private close(room: Room, reason: string, facts?: Fields) {
    if (this.options.monitoring) room.abandoned(reason);
    if (this.get(room.code) === room) {
      this.rooms.delete(room.code);
      this.options.closed?.(room, facts);
    }
    this.options.monitoring?.close(room);
    for (const s of room.spectators) s.close();
  }

  /** Stop keeping a room open without interrupting anyone playing or reconnecting. */
  release(room: Room) {
    if (this.get(room.code) !== room || !keptOpen(room.keepOpenUntil, Date.now())) return false;
    room.keepOpenUntil = 0;
    if (!room.players.length) this.closeEmpty(room);
    return true;
  }

  closeIfEmpty(room: Room) {
    if (room.playlist ? room.players.length : room.empty <= EMPTY_GRACE) return;
    if (keptOpen(room.keepOpenUntil, Date.now())) return;
    this.closeEmpty(room);
  }

  private closeEmpty(room: Room) {
    this.close(room, 'Everyone left', room.facts());
  }

  crash(room: Room, why: unknown) {
    this.options.log('error', 'room.crash', { ...room.facts(), ...errorOf(why) });
    this.close(room, 'Room crashed');
  }

  /** Says which couldn't be opened. */
  restore(saved: SavedRoom[]) {
    const { playable, locked, log, keep } = this.options;
    const failed: string[] = [];
    for (const s of saved) {
      try {
        const games = s.unlocked?.length && locked ? [...playable(), ...locked] : playable();
        this.register(Room.restore(s, games, undefined, log, keep));
      } catch (e) {
        log('error', 'room.restore.failed', { room: s.code, ...errorOf(e) });
        failed.push(s.code);
      }
    }
    return failed;
  }

  save() {
    if (this.options.monitoring) {
      for (const r of this.values()) r.abandoned('Server restart');
    }
    return [...this.values()]
      .filter(r => !r.playlist)
      .map(r => r.save())
      .filter(r => r.players.length || keptOpen(r.keepOpenUntil, Date.now()));
  }
}

export const quickGame = (games: ServerGame[]) => games.find(g => g.info.id === 'paintball' && g.playlist);
