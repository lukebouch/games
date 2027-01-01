// A thread's rooms, everyone in them, and the clock that moves them on. A server without worker threads has one of
// these beside its connections. With them, each worker has its own (thread.ts).
import { games } from '../../games/server.ts';
import { LOCKED, OFF } from '../../games/shelf.ts';
import type { Diagnostics } from '../monitor.ts';
import { Guest } from './guest.ts';
import { journalId } from './journals.ts';
import { Line } from './line.ts';
import type { FromRooms, ToRooms } from './link.ts';
import { errorOf, type Log } from './log.ts';
import { Monitor } from './monitor.ts';
import { Operations } from './operations.ts';
import { quickState, type Group } from './quick.ts';
import { Room, type Player } from './room.ts';
import { RoomManager, quickGame } from './rooms.ts';
import { simulate } from './simulation.ts';
import { Traffic } from './traffic.ts';

const playable = games.filter(g => !OFF.includes(g.info.id));
const shelf = playable.filter(g => !LOCKED.includes(g.info.id));

/** What the thread with the connections has to know of the games, so that it needn't load them all as well. */
export type Shelf = {
  /** Each game's id and name, in the order the home page has them. */
  games: { id: string; name: string }[];
  quick?: { game: string; capacity: number };
};
export function shelfOf(): Shelf {
  const quick = quickGame(shelf);
  return {
    games: games.map(({ info: { id, name } }) => ({ id, name })),
    ...(quick && { quick: { game: quick.info.id, capacity: quick.playlist!().capacity } }),
  };
}

type Options = {
  tell: (message: FromRooms) => void;
  /** Bytes still on their way out to a browser. */
  queued: (id: number) => number;
  /** Without anyone to look, nothing is measured. */
  monitoring: boolean;
  log: Log;
  /** Which page is served now, and which server this is. */
  version: { build: string; serverBuild?: string };
};

export class RoomHost {
  readonly rooms: RoomManager;
  readonly traffic?: Traffic;
  readonly monitor?: Monitor;
  readonly operations: Operations;
  readonly log: Log;
  /** What each player is connected by now. One opened in another tab has taken the place of the one before. */
  readonly playing = new Map<Player, Guest>();
  private guests = new Map<number, Guest>();
  private options: Options;
  /** What was last said of each Quick Play room, and those waiting to hear where their group can go. */
  private said = new WeakMap<Room, string>();
  private asked = new Map<Room, 'waiting' | 'stay'>();
  private stopSimulation?: () => void;

  constructor(options: Options) {
    this.options = options;
    const { tell, log } = options;
    this.log = log;
    this.traffic = options.monitoring ? new Traffic() : undefined;
    this.rooms = new RoomManager({
      playable: () => shelf,
      locked: playable.filter(g => LOCKED.includes(g.info.id)),
      log,
      keep: (game, text, room, reason) => {
        const details: Diagnostics | undefined = this.monitor?.archive(room, reason);
        const id = journalId(game, details);
        tell({ t: 'journal', id, game, text, details });
        return id;
      },
      closed: (room, facts) => tell({ t: 'closed', code: room.code, facts }),
      monitoring: this.traffic && {
        follow: room => this.monitor!.follow(room),
        close: room => this.traffic!.close(room),
      },
    });
    this.monitor = this.traffic && new Monitor(this.rooms, this.traffic, () => options.version);
    this.operations = new Operations(this);
  }

  get build() {
    return this.options.version.build;
  }

  start() {
    this.stopSimulation = simulate(this);
    if (this.monitor) setInterval(() => this.monitor!.sample(), 1000);
  }
  stop() {
    this.stopSimulation?.();
  }

  receive(m: ToRooms) {
    // Whatever goes wrong is about one connection or one room, and the others carry on.
    try {
      this.handle(m);
    } catch (e) {
      const code = m.t === 'enter' ? m.how.code : 'code' in m ? m.code : undefined;
      this.log('error', 'message.failed', { msg: m.t, ...(code && { room: code }), ...errorOf(e) });
      if (m.t === 'open') this.options.tell({ t: 'closed', code: m.code });
      if (!('id' in m)) return;
      this.letGo(m.id);
      this.options.tell({ t: 'close', id: m.id });
    }
  }
  private handle(m: ToRooms) {
    switch (m.t) {
      case 'open':
        if (m.quick) this.rooms.openQuick(m.code);
        else this.rooms.open(m.code, m);
        break;
      case 'restore':
        for (const code of this.rooms.restore(m.rooms)) this.options.tell({ t: 'closed', code });
        break;
      case 'enter':
        this.enter(m);
        break;
      case 'said':
        this.guests.get(m.id)?.heard(m.text);
        break;
      case 'gone':
        this.guests.get(m.id)?.gone(m.dropped);
        this.guests.delete(m.id);
        break;
      case 'rtt': {
        const guest = this.guests.get(m.id);
        if (guest) this.traffic?.answered(guest.line, m.ms);
        break;
      }
      case 'unlock':
        this.guests.get(m.id)?.unlock(m.code);
        break;
      case 'regroup':
        this.move(m.code, m.to);
        break;
      case 'relay':
        Room.relay = () => (Date.now() < m.until ? m.relay : undefined);
        for (const r of this.rooms.values()) r.relayed();
        break;
      case 'build':
        this.options.version.build = m.build;
        break;
    }
  }

  private enter({ id, how }: Extract<ToRooms, { t: 'enter' }>) {
    const { tell, queued } = this.options;
    const room = this.rooms.get(how.code);
    if (!room) return tell({ t: 'refused', id });
    const line = new Line({
      send: text => tell([id, text]),
      close: (code, reason) => {
        this.letGo(id);
        tell({ t: 'close', id, code, reason });
      },
      queued: () => queued(id),
    });
    const guest = new Guest(this, room, how, line, {
      entered: () => tell({ t: 'entered', id }),
      released: () => {
        this.guests.delete(id);
        tell({ t: 'released', id });
      },
      cast: tv => tell({ t: 'cast', id, tv }),
      unlock: (code, runs) => tell({ t: 'unlock', id, code, runs }),
    });
    this.guests.set(id, guest);
    const why = guest.enter();
    if (why !== undefined) {
      this.guests.delete(id);
      tell({ t: 'refused', id, why });
    }
    // Said even if nothing changed, as they had been counted in already.
    this.said.delete(room);
    this.quickChanged(room);
  }

  /**
   * Their connection was ended from here, so nobody else will say they are gone. They leave their room once whatever it
   * is in the middle of is done, as that may be a tick.
   */
  private letGo(id: number) {
    const guest = this.guests.get(id);
    if (!guest) return;
    this.guests.delete(id);
    guest.line.over();
    queueMicrotask(() => guest.gone(true));
  }

  /** Says how a Quick Play room is, if that changed, for whoever sends people there. */
  quickChanged(room: Room) {
    if (!room.playlist || this.rooms.get(room.code) !== room) return;
    const state = quickState(room);
    const text = JSON.stringify(state);
    if (this.said.get(room) === text) return;
    this.said.set(room, text);
    this.options.tell({ t: 'quick', code: room.code, state });
  }

  /**
   * Only move a whole group between matches. Never split one up or interrupt play. Whether the room is ready to go on:
   * not until it has heard whether there is a better place for its group.
   */
  regroup(room: Room) {
    if (!this.asked.has(room)) {
      const group = groupOf(room);
      if (!group) return true;
      this.asked.set(room, 'waiting');
      this.options.tell({ t: 'regroup', code: room.code, ...group });
    }
    if (this.asked.get(room) === 'waiting') return false;
    this.asked.delete(room);
    return true;
  }
  private move(code: string, to?: string) {
    const room = this.rooms.get(code);
    if (!room || !this.asked.has(room)) return;
    this.asked.set(room, 'stay');
    // Someone may have come or gone while it waited to hear.
    if (!to || !groupOf(room)) return;
    for (const [id, guest] of this.guests) {
      if (guest.room !== room || !guest.current) continue;
      guest.quit();
      guest.line.over();
      this.guests.delete(id);
      this.options.tell({ t: 'moved', id, to });
    }
  }

  /** Closes a room whose game broke, so the others carry on. */
  shut(room: Room, why: unknown) {
    this.asked.delete(room);
    this.rooms.crash(room, why);
    for (const p of room.players) {
      const guest = this.playing.get(p);
      this.playing.delete(p); // first, so closing doesn't call back into the broken room
      guest?.line.close(1011);
    }
  }
}

function groupOf(room: Room): Group | null {
  const { population, upNext: next } = room;
  if (!room.rotating || !next || !population || population !== room.players.length) return null;
  return { population, next };
}
