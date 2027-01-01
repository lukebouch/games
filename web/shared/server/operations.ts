// What the admin page and a restart ask of a thread's rooms. Every answer is plain data, as it may go to another thread.
import type { Mark, Place } from '../monitor.ts';
import { REMOVED, type Help } from '../protocol.ts';
import type { RoomHost } from './host.ts';

/** How long the rest of a journal is kept for whoever asked for it and stopped reading. */
const FORGET_MS = 60_000;

export class Operations {
  private host: RoomHost;
  private reading = new Map<number, { lines: AsyncGenerator<string>; forget: NodeJS.Timeout }>();
  private readings = 0;
  constructor(host: RoomHost) {
    this.host = host;
  }
  private room(code: string, instance?: string) {
    const { rooms, monitor } = this.host;
    const room = rooms.get(code);
    return room && (instance === undefined || monitor?.instance(room) === instance) ? room : undefined;
  }

  /** Stops the rooms for good, and gives what is kept of them. Matches that were on are written down first. */
  save() {
    this.host.stop();
    return this.host.rooms.save();
  }

  instance(code: string) {
    const room = this.room(code);
    return room && this.host.monitor?.instance(room);
  }
  release(code: string, instance: string) {
    const room = this.room(code, instance);
    return !!room && this.host.rooms.release(room);
  }
  setLobbyMessage(code: string, instance: string, text: string) {
    return !!this.room(code, instance)?.setLobbyMessage('admin', text);
  }
  makeHost(code: string, id: number, instance?: string) {
    const room = this.room(code, instance || undefined);
    const done = !!room?.makeHost(id);
    if (done) this.host.log('info', 'room.host', { ...room!.facts(), by: 'admin' });
    return done;
  }
  help(code: string, id: number, instance: string, h: Help) {
    const { playing, monitor, log } = this.host;
    const room = this.room(code, instance);
    const player = room?.players.find(p => p.id === id);
    if (!room || !player) return false;
    if (h.do === 'remove') {
      const guest = playing.get(player);
      if (guest) guest.dismiss(REMOVED, 'removed');
      else room.leave(player, true);
    } else if (!room.help(id, h)) return false;
    // Pressed many times over, and shown beside them anyway.
    if (h.do !== 'trim') monitor?.helped(room, player, h);
    log('info', 'room.help', { ...room.facts(), id, do: h.do });
    return true;
  }

  look(code: string, first: boolean) {
    return this.host.monitor?.look(code, first) ?? { rooms: [] };
  }
  mark(code: string, mark: Mark) {
    return this.host.monitor?.mark(code, mark) ?? null;
  }
  incident(id: string) {
    return this.host.monitor?.incident(id) ?? null;
  }
  page(place: Place, from?: number) {
    return this.host.monitor?.page(place, from) ?? null;
  }
  /** Starts reading a match's journal so far. Gives what to ask for more with, if there is such a match. */
  openJournal(place: Place) {
    const lines = this.host.monitor?.snapshot(place);
    if (!lines) return null;
    const id = ++this.readings;
    this.reading.set(id, { lines, forget: this.forget(id) });
    return id;
  }
  private forget(id: number) {
    return setTimeout(() => this.reading.delete(id), FORGET_MS).unref();
  }
  /** The next lines of it, or null at the end. */
  async readJournal(id: number): Promise<string | null> {
    const it = this.reading.get(id);
    if (!it) throw new Error('Journal unavailable');
    clearTimeout(it.forget);
    const { value, done } = await it.lines.next();
    if (done) this.reading.delete(id);
    else it.forget = this.forget(id);
    return done ? null : value;
  }
}
