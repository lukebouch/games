import { randomInt, randomUUID } from 'node:crypto';
import { keptOpen, type NewRoom } from '../monitor.ts';
import { MAX_SPECTATORS, type Unlocked } from '../protocol.ts';
import type { Directory } from './coordinator.ts';
import { LIMITS, Window } from './limits.ts';
import { errorOf, who, type Log } from './log.ts';
import type { ServerGame } from './match.ts';
import { fullest } from './quick.ts';
import { EMPTY_GRACE, Room, type Keep, type Player, type SavedRoom } from './room.ts';

const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I mix-ups
export const capacity = 200;
const paused = 'New rooms are paused for an update. Join an existing room or try again shortly.';
const taken = 'That room code is already in use. Choose another or leave it blank.';
/** For someone who has left in the meantime, so nobody reads it. */
const gone = 'You left.';
/** How many random codes are tried when others have them. */
const TRIES = 5;
type Ready = (room: Room) => void;
type Options = {
  draining: () => boolean;
  playable: () => ServerGame[];
  /** Games that rooms can't pick until someone who runs them enters one of these codes. */
  locked?: { codes: string[]; games: ServerGame[] };
  log: Log;
  keep: Keep;
  /** Has the last word on which codes are free. Without one, this server alone does. */
  directory?: Directory;
  monitoring?: { follow: (room: Room) => void; close: (room: Room) => void };
};

export type Found = { room: Room; created: boolean };
/** At once, unless a directory has to be asked. */
type Soon<T> = T | Promise<T>;
type Creating = {
  /** Whether whoever asked is still there once the code is theirs. */
  wanted?: () => boolean;
  /** Before anyone else can see the room. */
  prepare?: (room: Room) => void;
};

export class RoomManager {
  private options: Options;
  private rooms = new Map<string, Room>();
  private creator = new Map<Room, string>();
  private creates = new Window(LIMITS.createsPer10Min, 600_000);
  /** Codes being asked for, by whom, and what comes of it. */
  private claiming = new Map<string, { ip: string; done?: Promise<Found | string> }>();
  private waiting = new Map<string, Set<Ready>>();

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
  sweep() {
    this.creates.sweep();
  }

  private newCode() {
    for (;;) {
      const code = Array.from({ length: 3 }, () => letters[randomInt(letters.length)]).join('');
      if (!this.rooms.has(code) && !this.claiming.has(code)) return code;
    }
  }

  private register(room: Room) {
    this.rooms.set(room.code, room);
    this.options.monitoring?.follow(room);
    return room;
  }

  private creationRefusal() {
    if (this.options.draining()) return paused;
    if (this.size + this.claiming.size >= capacity) return 'The server is full. Try again soon.';
  }

  joinOrCreate(code: string, ip: string, back = false, wanted = () => true): Soon<Found | string> {
    const existing = this.get(code);
    if (existing) return { room: existing, created: false };
    if (back) return 'That room has closed.';
    // Someone else is just opening it. They go first, and this one joins them, or tries in their place.
    const first = this.claiming.get(code)?.done;
    if (first) return first.then(() => (wanted() ? this.joinOrCreate(code, ip, back, wanted) : gone));
    return this.create(code, ip, { wanted });
  }

  /** Open the room and post its message before anyone, even a waiting spectator, sees it. */
  createForAdmin({ code, text, hours }: NewRoom, ip: string): Soon<Room | string> {
    if (this.get(code) || this.claiming.has(code)) return taken;
    const prepare = (room: Room) => {
      if (hours) room.keepOpenUntil = hours === 'manual' ? hours : Date.now() + hours * 3_600_000;
      room.setLobbyMessage('admin', text);
      this.ready(room);
    };
    const roomOf = (created: Found | string) => (typeof created === 'string' ? created : created.room);
    const created = this.create(code, ip, { prepare });
    return created instanceof Promise ? created.then(roomOf) : roomOf(created);
  }

  private create(code: string, ip: string, how: Creating): Soon<Found | string> {
    const refusal = this.creationRefusal();
    if (refusal) return refusal;
    const theirs = [...this.creator.values(), ...[...this.claiming.values()].map(c => c.ip)];
    if (theirs.filter(v => v === ip).length >= LIMITS.openRoomsPerIp)
      return 'Your network has too many open rooms. Close one, or wait a minute.';
    if (!this.creates.take(ip)) return 'Too many new rooms. Try again in a few minutes.';
    const { directory } = this.options;
    if (!directory) return this.open(code || this.newCode(), ip, how);
    const claiming: { ip: string; done?: Promise<Found | string> } = { ip };
    claiming.done = this.claim(directory, code, claiming, how);
    return claiming.done;
  }

  /** Opens a room once the code is this server's. */
  private async claim(directory: Directory, asked: string, claiming: { ip: string }, how: Creating) {
    for (let i = 0; i < TRIES; i++) {
      const code = asked || this.newCode();
      this.claiming.set(code, claiming);
      let answer: Awaited<ReturnType<Directory['claim']>>;
      try {
        answer = await directory.claim(code);
      } finally {
        this.claiming.delete(code);
      }
      if (answer === 'replaced') return 'This server is being replaced. Try again in a minute.';
      if (answer === 'ok') {
        const refusal = this.options.draining() ? paused : how.wanted?.() === false ? gone : null;
        if (!refusal) return this.open(code, claiming.ip, how);
        directory.release(code);
        return refusal;
      }
      if (asked) return taken;
    }
    return 'Couldn’t find a free room code. Try again.';
  }

  private open(code: string, ip: string, { prepare }: Creating): Found {
    const { playable, log, keep } = this.options;
    const room = this.register(new Room(code, playable(), undefined, log, keep));
    this.creator.set(room, ip);
    log('info', 'room.open', { room: room.code, who: who(ip), rooms: this.size });
    prepare?.(room);
    return { room, created: true };
  }

  /** Tries a game code. Nothing for someone who doesn't run the room. */
  unlock(room: Room, by: Player, code: string): Unlocked | undefined {
    const { locked } = this.options;
    if (!room.runs(by)) return;
    if (!locked?.codes.includes(code)) return 'wrong';
    room.unlock(locked.games);
    return 'open';
  }

  quick(ip: string, token: string) {
    const { playable, log, keep, monitoring } = this.options;
    const game = playable().find(g => g.info.id === 'paintball' && g.playlist);
    if (!game) return 'Quick Play is unavailable right now.';
    const back =
      token &&
      [...this.values()].find(r => r.playlist && r.players.some(p => p.token === token && p.gone !== Infinity));
    if (back) return { room: back, token };
    const target = fullest(this.values(), game.info.id);
    if (target) return { room: target };
    const refusal = this.creationRefusal();
    if (refusal) return refusal;
    if (!this.creates.take(ip)) return 'Too many new matches. Try again in a few minutes.';
    // Outside the code alphabet, so no invitation, spectator or TV can address it.
    return { room: this.register(Room.quick('quick-' + randomUUID(), game, log, monitoring ? keep : undefined)) };
  }

  get quickPlayers() {
    let n = 0;
    for (const r of this.values()) {
      if (r.playlist) n += r.population;
    }
    return n;
  }

  wait(code: string, ready: Ready) {
    const queue = this.waiting.get(code) ?? new Set<Ready>();
    if (queue.size >= MAX_SPECTATORS) return 'That room has too many spectators.';
    this.waiting.set(code, queue.add(ready));
    return () => {
      queue.delete(ready);
      if (!queue.size && this.waiting.get(code) === queue) this.waiting.delete(code);
    };
  }

  /** Once the creator has joined or an admin has finished setting up the empty room. */
  ready(room: Room) {
    const queue = this.waiting.get(room.code);
    this.waiting.delete(room.code);
    for (const notify of queue ?? []) notify(room);
  }

  private close(room: Room, reason: string) {
    if (this.options.monitoring) room.abandoned(reason);
    if (this.get(room.code) === room) {
      this.rooms.delete(room.code);
      if (!room.playlist) this.options.directory?.release(room.code);
    }
    this.creator.delete(room);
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
    this.close(room, 'Everyone left');
    this.options.log('info', 'room.close', { ...room.facts(), rooms: this.size });
  }

  crash(room: Room, why: unknown) {
    this.options.log('error', 'room.crash', { ...room.facts(), ...errorOf(why) });
    this.close(room, 'Room crashed');
  }

  restore(saved: SavedRoom[]) {
    const { playable, locked, log, keep } = this.options;
    for (const s of saved) {
      try {
        const games = s.unlocked?.length && locked ? [...playable(), ...locked.games] : playable();
        const room = this.register(Room.restore(s, games, undefined, log, keep));
        this.options.directory?.adopt(room.code);
      } catch (e) {
        log('error', 'room.restore.failed', { room: s.code, ...errorOf(e) });
      }
    }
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
