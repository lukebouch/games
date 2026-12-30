// Which rooms there are, on whichever thread each one runs, and who may open more. Only the thread with the connections
// has it, so no two rooms ever share a code and every limit holds for the whole server.
import { randomInt, randomUUID } from 'node:crypto';
import type { NewRoom } from '../monitor.ts';
import { MAX_SPECTATORS } from '../protocol.ts';
import { LIMITS, Window } from './limits.ts';
import type { Link } from './link.ts';
import { who, type Log } from './log.ts';
import type { SavedRoom } from './player.ts';
import { fullest, type Group, type QuickState } from './quick.ts';

const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I mix-ups
const capacity = 200;
const paused = 'New rooms are paused for an update. Join an existing room or try again shortly.';
const unavailable = 'New rooms can’t open right now. Try again shortly.';

/** A room that is open. It stays with one thread for as long as it is. */
export type Listed = { readonly code: string; readonly link: Link; readonly ip?: string; quick?: QuickState };
type Ready = (room: Listed) => void;
type Options = {
  draining: () => boolean;
  /** The threads that can take a room now. */
  links: () => readonly Link[];
  /** The game Quick Play plays, and how many a match of it takes, if there is one. */
  quick: () => { game: string; capacity: number } | undefined;
  log: Log;
};

export class Directory {
  private options: Options;
  private rooms = new Map<string, Listed>();
  private creates = new Window(LIMITS.createsPer10Min, 600_000);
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
  /** Oldest first. */
  values() {
    return this.rooms.values();
  }
  sweep() {
    this.creates.sweep();
  }

  private newCode() {
    for (;;) {
      const code = Array.from({ length: 3 }, () => letters[randomInt(letters.length)]).join('');
      if (!this.rooms.has(code)) return code;
    }
  }

  /** The thread with the fewest rooms, and of those the least busy. What a room will play isn't known yet. */
  private place(): Link | undefined {
    const count = new Map(this.options.links().map(l => [l, 0]));
    for (const { link } of this.rooms.values()) if (count.has(link)) count.set(link, count.get(link)! + 1);
    return [...count].sort(([a, m], [b, n]) => m - n || a.busy - b.busy)[0]?.[0];
  }

  private creationRefusal() {
    if (this.options.draining()) return paused;
    if (this.size >= capacity) return 'The server is full. Try again soon.';
    if (!this.options.links().length) return unavailable;
  }

  joinOrCreate(code: string, ip: string, back = false) {
    const existing = this.get(code);
    if (existing) return { room: existing, created: false };
    if (back) return 'That room has closed.';
    return this.create(code, ip);
  }

  /** Open the room and post its message before anyone, even a waiting spectator, sees it. */
  createForAdmin({ code, text, hours }: NewRoom, ip: string) {
    if (this.get(code)) return 'That room code is already in use. Choose another or leave it blank.';
    const keepOpenUntil = hours === 'manual' ? hours : hours ? Date.now() + hours * 3_600_000 : undefined;
    const created = this.create(code, ip, { text, keepOpenUntil });
    if (typeof created === 'string') return created;
    this.ready(created.room.code);
    return created.room;
  }

  private create(code: string, ip: string, how: { text?: string; keepOpenUntil?: SavedRoom['keepOpenUntil'] } = {}) {
    const refusal = this.creationRefusal();
    if (refusal) return refusal;
    if ([...this.values()].filter(r => r.ip === ip).length >= LIMITS.openRoomsPerIp)
      return 'Your network has too many open rooms. Close one, or wait a minute.';
    if (!this.creates.take(ip)) return 'Too many new rooms. Try again in a few minutes.';
    const room: Listed = { code: code || this.newCode(), link: this.place()!, ip };
    this.rooms.set(room.code, room);
    room.link.post({ t: 'open', code: room.code, ...how });
    this.options.log('info', 'room.open', { room: room.code, who: who(ip), rooms: this.size });
    return { room, created: true };
  }

  quick(ip: string, token: string) {
    const plays = this.options.quick();
    if (!plays) return 'Quick Play is unavailable right now.';
    const back = token && this.quickRooms().find(r => r.quick.tokens.includes(token));
    if (back) return { room: back, token };
    const target = fullest(this.quickRooms(), plays.game);
    if (target) return { room: this.expect(target) };
    const refusal = this.creationRefusal();
    if (refusal) return refusal;
    if (!this.creates.take(ip)) return 'Too many new matches. Try again in a few minutes.';
    const room = {
      // Outside the code alphabet, so no invitation, spectator or TV can address it.
      code: 'quick-' + randomUUID(),
      link: this.place()!,
      quick: { ...plays, players: 0, population: 0, accepting: true, tokens: [] },
    };
    this.rooms.set(room.code, room);
    room.link.post({ t: 'open', code: room.code, quick: true });
    return { room: this.expect(room) };
  }
  private quickRooms() {
    return [...this.values()].filter((r): r is Listed & { quick: QuickState } => !!r.quick);
  }
  /** Someone is on their way there. Until the room says how it is with them in it, their place is taken. */
  private expect(room: Listed & { quick: QuickState }): Listed {
    const { quick } = room;
    room.quick = { ...quick, players: quick.players + 1, population: quick.population + 1 };
    return room;
  }
  /** Where a group between Quick Play matches can go together. */
  regroup(from: string, group: Group) {
    const own = this.get(from);
    if (!own?.quick) return;
    const others = this.quickRooms().filter(r => r !== own);
    return fullest(others, own.quick.game, group);
  }

  get quickPlayers() {
    let n = 0;
    for (const r of this.quickRooms()) n += r.quick.population;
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
  ready(code: string) {
    const room = this.get(code);
    const queue = this.waiting.get(code);
    if (!room || !queue) return;
    this.waiting.delete(code);
    for (const notify of queue) notify(room);
  }

  /** The room closed, on its own thread. */
  closed(code: string, facts?: object) {
    this.rooms.delete(code);
    if (facts) this.options.log('info', 'room.close', { ...facts, rooms: this.size });
  }
  /** A thread broke, and every room on it is gone. Gives their codes. */
  lost(link: Link) {
    const codes = [...this.values()].filter(r => r.link === link).map(r => r.code);
    for (const code of codes) this.rooms.delete(code);
    return codes;
  }

  /** Opens rooms again after a restart, shared out over the threads. */
  restore(saved: SavedRoom[]) {
    for (const s of saved) {
      if (this.rooms.has(s.code)) continue;
      const link = this.place();
      if (!link) return;
      this.rooms.set(s.code, { code: s.code, link });
      link.post({ t: 'restore', rooms: [s] });
    }
  }
}
