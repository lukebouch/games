import { randomUUID } from 'node:crypto';
import type { WebSocket } from 'ws';
import { CODE, TV_CODE, compatible, type ServerMsg } from '../protocol.ts';
import type { Connections } from './connections.ts';
import type { Found, Listed } from './directory.ts';
import { MOST, REPORTS, complaint, outdated, versionOf } from './guest.ts';
import type { Entrance, FromRooms, Link } from './link.ts';
import { errorOf, who } from './log.ts';
import { isEntry, read, type Message, type MessageOf } from './messages.ts';
import { clock } from './music.ts';

/** Messages a second. */
const MESSAGES = 200;
/** Sockets that never join a room don't get to hold a slot for longer. */
const JOIN_WITHIN_MS = 10_000;
const BEAT_MS = 10_000;
/** How often someone is sent on to another Quick Play match, if the one chosen for them filled up just before. */
const TRIES = 5;
const TOO_MANY_TRIES = 'Too many tries. Try again in a minute.';
const NOT_A_CODE = 'Room codes are 3 letters or numbers.';

/** Who is on the other end. `admin` is that they are signed in to the admin page. */
type Visitor = { ip: string; admin: boolean; userAgent: string };
/** Their place in a room, by the id that its thread knows it by. */
type Place = { id: number; room: Listed; as: Entrance['as'] };
/** One they are on their way into. */
type Coming = Place & {
  created: boolean;
  refused: (why: string) => void;
  /** The room had closed by the time they got there. */
  again: () => void;
  entered?: () => void;
};
type How = Entrance extends infer E ? (E extends Entrance ? Omit<E, 'code' | 'said' | 'who' | 'ua'> : never) : never;

/**
 * One browser's connection. It starts as nobody's, and its first message makes it a player's, a spectator's or a TV's.
 * From then on what it says goes to its room, which may be on another thread (guest.ts). Here is only what holds between
 * rooms: who may come in where, waiting for a room, and a TV's code.
 */
export class Connection {
  private all: Connections;
  private ws: WebSocket;
  private visitor: Visitor;

  private at?: Place;
  private coming?: Coming;
  /** What they said on their way in, for when they are. */
  private held: string[] = [];
  /** They are getting a room of their own, and wait for its code. */
  private entering = false;
  /** Stops waiting for a room with the code they gave, while they do. */
  private stopWaiting?: () => void;
  /** This socket's code, if it is a TV. A TV never waits for a room: it shows its code until it is given one. */
  private tv = '';

  private messagesLeft = MESSAGES;
  private reportsLeft = REPORTS;
  private alive = true;
  /** When it was last pinged, and as whom, until it answers. */
  private pinged?: { at: number; id?: number };
  /** What was being read, for when it goes wrong. */
  private reading = '';
  private said = '';

  constructor(all: Connections, ws: WebSocket, visitor: Visitor) {
    this.all = all;
    this.ws = ws;
    this.visitor = visitor;
    const joinBy = setTimeout(() => {
      if (!this.at && !this.coming && !this.entering && !this.stopWaiting && !this.tv) ws.terminate();
    }, JOIN_WITHIN_MS);
    const refill = setInterval(() => {
      this.messagesLeft = MESSAGES;
    }, 1000);
    const beat = setInterval(() => this.ping(), BEAT_MS);
    ws.on('pong', () => this.pong());
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clearTimeout(joinBy);
      clearInterval(refill);
      clearInterval(beat);
      this.closed();
    });
    ws.on('message', data => this.take(String(data)));
  }

  /** One visitor's bad message must never take the server down for everyone. */
  private take(text: string) {
    try {
      if (--this.messagesLeft < 0) return this.ws.close(4002, 'too many messages');
      this.receive(text);
    } catch (e) {
      this.failed(e);
    }
  }
  private failed(e: unknown) {
    this.all.log('error', 'message.failed', { msg: this.reading, ...errorOf(e) });
    this.ws.terminate();
  }

  private ping() {
    if (!this.alive) this.ws.terminate();
    this.alive = false;
    this.pinged = { at: performance.now(), id: this.at?.id };
    this.ws.ping();
  }
  private pong() {
    this.alive = true;
    const { pinged, at } = this;
    this.pinged = undefined;
    if (!pinged || !at || pinged.id !== at.id) return;
    at.room.link.post({ t: 'rtt', id: at.id, ms: Math.round(performance.now() - pinged.at) });
  }

  private closed() {
    const { all, at, coming } = this;
    all.left(this.visitor.ip);
    this.stopWaiting?.();
    all.screens.release(this.tv, this.ws);
    for (const place of [at, coming]) if (place) this.leave(place, true);
    this.at = this.coming = undefined;
    // Whoever was putting a room on it still waits to hear how that went.
    if (this.tv) coming?.refused(`No TV has the code ${this.tv}. Open /tv on the TV to see its code.`);
  }
  private leave(place: Place, dropped: boolean) {
    this.all.forget(place.id);
    place.room.link.post({ t: 'gone', id: place.id, dropped });
  }

  /** Whether someone plays on it, for those who count them. */
  get plays() {
    return !!this.at && this.at.as !== 'spectator';
  }

  private send(message: ServerMsg) {
    this.ws.send(JSON.stringify(message));
  }
  private fail(text: string) {
    if (this.ws.readyState === this.ws.OPEN) this.send({ t: 'error', text });
  }
  private get version() {
    return versionOf(this.all.site.build);
  }

  private receive(text: string) {
    if (this.ws.readyState !== this.ws.OPEN) return;
    if (this.at) return this.at.room.link.post({ t: 'said', id: this.at.id, text });
    if (this.coming) return this.hold(text);
    const message = read(text);
    if (text.length > MOST && message?.t !== 'signal') return this.ws.close(1009);
    if (!message) return;
    if (isEntry(message) && !compatible(message.protocol)) {
      this.send(outdated(this.all.site.build));
      return this.ws.close(4004, 'incompatible protocol');
    }
    this.reading = message.t;
    this.said = text;
    if (message.t === 'report') this.report(message);
    // Also how a browser knows it is still connected, so whoever is waiting for a room is answered too.
    else if (message.t === 'sync') {
      if (this.tv || this.stopWaiting || this.entering) this.send({ t: 'sync', at: message.at, clock: clock() });
    } else if (this.stopWaiting) {
      if (message.t === 'leave') this.ws.close(); // anything else is for players
    } else if (this.entering) {
      if (message.t === 'leave') this.ws.close();
      else this.hold(text);
    } else if (!this.tv) this.enter(message);
    this.said = '';
  }

  private hold(text: string) {
    if (this.held.push(text) > MESSAGES) this.ws.close(4002, 'too many messages');
  }

  private report(message: MessageOf<'report'>) {
    if (--this.reportsLeft < 0) return;
    const { ip, userAgent: ua } = this.visitor;
    this.all.log(...complaint(message, { build: this.all.site.build, who: who(ip), ua }));
  }

  /** The first message of a connection that is nobody's yet. */
  private enter(message: Message) {
    if (!isEntry(message)) return;
    if (message.t === 'tv') this.enterAsTv(message);
    else if (message.t === 'watch') this.enterToWatch(message.code);
    else if (message.t === 'quick') this.enterQuickPlay(message.token);
    else this.enterRoom(message);
  }

  private enterAsTv({ tv, key, code }: MessageOf<'tv'>) {
    const { all, ws } = this;
    this.tv = all.screens.claim(tv, { key, ws, show: (room, done) => this.show(room, done) });
    this.showCode();
    // Back after reconnecting, to the room it was showing, if that is still open.
    if (!code || !CODE.test(code) || all.badCodes.full(this.visitor.ip)) return;
    const room = all.rooms.get(code);
    if (room) this.watch(room);
    else all.badCodes.take(this.visitor.ip);
  }

  private enterToWatch(code: string) {
    const { badCodes, rooms } = this.all;
    if (!CODE.test(code)) return this.fail(NOT_A_CODE);
    if (badCodes.full(this.visitor.ip)) return this.fail(TOO_MANY_TRIES);
    const room = rooms.get(code);
    if (room) return this.watch(room);
    badCodes.take(this.visitor.ip); // waiting also tells them nobody is using it
    this.wait(code);
  }

  private enterQuickPlay(token: string, tries = TRIES) {
    const target = this.all.rooms.quick(this.visitor.ip, token);
    if (typeof target === 'string') return this.fail(target);
    this.playQuick(target.room, target.token, tries);
  }
  private playQuick(room: Listed, token: string = randomUUID(), tries = TRIES) {
    const again = () => this.enterQuickPlay(token, tries - 1);
    this.go(room, { as: 'quick', token }, { again, refused: why => (tries > 0 ? again() : this.fail(why)) });
  }

  private enterRoom(message: MessageOf<'join'>) {
    const { all } = this;
    const { ip } = this.visitor;
    const { name, code: asked, back } = message;
    if (!name) return this.fail('Enter a name first.');
    if (asked && !CODE.test(asked)) return this.fail(NOT_A_CODE);
    if (all.badCodes.full(ip)) return this.fail(TOO_MANY_TRIES);
    // An unused code starts a new room, so refused ones count as guesses at other people's codes.
    const here = () => this.ws.readyState === this.ws.OPEN;
    const found = all.rooms.joinOrCreate(asked, ip, back, here);
    if (!(found instanceof Promise)) return this.seat(message, found);
    const { said } = this;
    this.entering = true;
    found
      .then(f => {
        this.entering = false;
        if (!here()) return;
        this.said = said;
        this.seat(message, f);
        this.said = '';
        this.catchUp();
      })
      .catch(e => this.failed(e));
  }

  /** Into the room they were found, or told why there is none. */
  private seat(message: MessageOf<'join'>, found: Found | string) {
    const { all } = this;
    const { ip, admin } = this.visitor;
    const { name, code: asked, token, back } = message;
    if (typeof found === 'string') {
      if (asked) all.badCodes.take(ip);
      this.fail(found);
      all.log('warn', 'refused', { why: found, who: who(ip) });
      return;
    }
    const { room, created } = found;
    const how = { as: 'player', name, token: token || randomUUID(), back: back === true, admin, created } as const;
    this.go(room, how, { created, again: () => this.enterRoom(message) });
  }

  private wait(code: string) {
    const cancel = this.all.rooms.wait(code, room => {
      this.stopWaiting = undefined;
      this.watch(room);
    });
    if (typeof cancel === 'string') return this.fail(cancel);
    this.stopWaiting = cancel;
    this.send({ t: 'waiting', code, ...this.version });
  }

  /** What a TV shows between rooms. */
  private showCode() {
    this.send({ t: 'tv', tv: this.tv, ...this.version });
  }

  private watch(room: Listed) {
    this.go(room, { as: 'spectator', tv: !!this.tv }, { again: () => this.between(room.code) });
  }
  /** Moves a TV to another room, leaving the one it showed only once it is in. Says why it can't, if it can't. */
  private show(room: Listed, done: (refusal: string | null) => void) {
    if (room === this.at?.room || room === this.coming?.room) return done(null);
    if (this.coming) return done('The TV is busy. Try again.');
    this.go(
      room,
      { as: 'spectator', tv: true },
      { entered: () => done(null), refused: done, again: () => done('That room has closed.') },
    );
  }
  /** Out of a room that closed. They wait on the same socket for the next with its code. A TV shows its own again. */
  private between(code: string) {
    if (this.ws.readyState !== this.ws.OPEN) return;
    if (this.tv) this.showCode();
    else this.wait(code);
  }

  private go(room: Listed, how: How, on: Pick<Coming, 'again'> & Partial<Coming>) {
    const { all, visitor, said } = this;
    const id = all.expect(this);
    this.coming = { created: false, refused: why => this.fail(why), ...on, id, room, as: how.as };
    const { ip, userAgent: ua } = visitor;
    room.link.post({ t: 'enter', id, how: { ...how, code: room.code, said, who: who(ip), ua } });
  }

  /** Something from the thread of their room about their place in it. */
  told(m: Exclude<Extract<FromRooms, { id: number }>, { t: 'journal' }>) {
    const { all, at, coming, ws } = this;
    switch (m.t) {
      case 'entered':
        if (coming?.id !== m.id) return;
        if (at) this.leave(at, false);
        this.at = coming;
        this.coming = undefined;
        coming.entered?.();
        if (coming.created) all.rooms.ready(coming.room.code);
        this.catchUp();
        break;
      case 'refused':
        if (coming?.id !== m.id) return;
        all.forget(m.id);
        this.coming = undefined;
        if (m.why === undefined) coming.again();
        else coming.refused(m.why);
        this.catchUp();
        break;
      case 'close':
        this.drop(m.id);
        if (m.code === undefined) ws.terminate();
        else ws.close(m.code === 1005 ? undefined : m.code, m.reason);
        break;
      case 'released': {
        const code = at?.room.code;
        this.drop(m.id);
        if (at?.id === m.id) this.between(code!);
        break;
      }
      case 'moved': {
        this.drop(m.id);
        const room = all.rooms.get(m.to);
        if (room) this.playQuick(room);
        else this.enterQuickPlay('');
        break;
      }
      case 'cast':
        this.cast(m.tv);
        break;
      case 'unlock':
        this.unlock(m.code, m.runs);
    }
  }
  private drop(id: number) {
    this.all.forget(id);
    if (this.at?.id === id) this.at = undefined;
    if (this.coming?.id === id) this.coming = undefined;
  }
  /** What they said meanwhile, once it is clear where it goes. */
  private catchUp() {
    while (this.held.length && !this.entering && !(this.coming && !this.at)) {
      try {
        this.receive(this.held.shift()!);
      } catch (e) {
        return this.failed(e);
      }
    }
  }

  /** The thread of a room they are in, or on their way into, broke. */
  lost(link: Link) {
    const { at, coming } = this;
    if (coming?.room.link === link) {
      this.drop(coming.id);
      // A TV carries on with what it shows, and whoever sent it the room is told.
      if (this.tv) coming.again();
      else return this.ws.close(1011);
    }
    if (at?.room.link !== link) return;
    this.drop(at.id);
    if (at.as === 'spectator') this.between(at.room.code);
    else this.ws.close(1011);
  }

  /** Something for them to hear. Gives how much is still waiting to go out to them. */
  hear(text: string) {
    if (this.ws.readyState === this.ws.OPEN) this.ws.send(text);
    return this.ws.bufferedAmount;
  }
  get queued() {
    return this.ws.bufferedAmount;
  }

  /** Wrong game codes count along with wrong room codes, so that neither can be guessed at. */
  private unlock(code: string, runs: boolean) {
    const { badCodes, gameCodes } = this.all;
    const { ip } = this.visitor;
    if (badCodes.full(ip)) return this.send({ t: 'unlocked', code, result: 'wait' });
    if (!runs || !this.at) return;
    if (gameCodes.includes(code)) return this.at.room.link.post({ t: 'unlock', id: this.at.id, code });
    badCodes.take(ip);
    this.send({ t: 'unlocked', code, result: 'wrong' });
  }

  /** Shows their room on a TV, and says how that went. */
  private cast(tv: string) {
    const { badCodes, screens } = this.all;
    const say = (text: string) => {
      if (this.ws.readyState === this.ws.OPEN) this.send({ t: 'cast', text });
    };
    if (!TV_CODE.test(tv)) return say('A TV’s code is 4 letters.');
    if (badCodes.full(this.visitor.ip)) return say(TOO_MANY_TRIES);
    const screen = screens.get(tv);
    if (!screen) {
      badCodes.take(this.visitor.ip);
      return say(`No TV has the code ${tv}. Open /tv on the TV to see its code.`);
    }
    if (this.at) screen.show(this.at.room, refusal => say(refusal ?? `The TV ${tv} is showing this room.`));
  }
}
