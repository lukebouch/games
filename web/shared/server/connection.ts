import { randomUUID } from 'node:crypto';
import type { WebSocket } from 'ws';
import { CODE, PROTOCOL, QUICK, TV_CODE, compatible, type ServerMsg } from '../protocol.ts';
import type { Connections } from './connections.ts';
import { errorOf, who } from './log.ts';
import { read, type Message, type MessageOf } from './messages.ts';
import { clock } from './music.ts';
import { Outbox } from './outbox.ts';
import type { Player, Room, Spectator } from './room.ts';
import type { Found } from './rooms.ts';

/** The longest message taken, in characters. Only what sets up a call may be longer. */
export const MOST = 1024;
/** Messages a second. Characters of `signal` build up while unused, up to the most. */
const MESSAGES = 200;
const SIGNALS = 100_000;
const SIGNALS_PER_SECOND = 20_000;
/** Reports a connection may make in all. */
const REPORTS = 40;
/** Players someone in Quick Play may report in a match. */
const FLAGS = 10;
/** Sockets that never join a room don't get to hold a slot for longer. */
const JOIN_WITHIN_MS = 10_000;
const BEAT_MS = 10_000;
const TOO_MANY_TRIES = 'Too many tries. Try again in a minute.';
const NOT_A_CODE = 'Room codes are 3 letters or numbers.';

/** What makes a connection someone's. Each says which protocol its page speaks: one that says none speaks the first. */
type Entry = MessageOf<'join' | 'quick' | 'watch' | 'tv'>;
const isEntry = (m: Message): m is Entry => m.t === 'join' || m.t === 'quick' || m.t === 'watch' || m.t === 'tv';

/** Who is on the other end. `admin` is that they are signed in to the admin page. */
type Visitor = { ip: string; admin: boolean; userAgent: string };

/**
 * One browser's connection. It starts as nobody's, and its first message makes it a player's, a spectator's or a TV's.
 * What it says is untrusted: messages.ts reads it, and this holds it to what someone in its place may say.
 */
export class Connection {
  private all: Connections;
  private ws: WebSocket;
  private visitor: Visitor;
  private outbox: Outbox;

  private room?: Room;
  private player?: Player;
  private spectator?: Spectator;
  /** Stops waiting for a room with the code they gave, while they do. */
  private stopWaiting?: () => void;
  /** They are getting a room of their own, and wait for its code. */
  private entering = false;
  /** This socket's code, if it is a TV. A TV never waits for a room: it shows its code until it is given one. */
  private tv = '';

  private messagesLeft = MESSAGES;
  private signalsLeft = SIGNALS;
  private reportsLeft = REPORTS;
  /** Players they have reported since they came into this Quick Play room. */
  private flagged = new Set<number>();
  private alive = true;
  /** What was being read, for when it goes wrong. */
  private reading = '';

  constructor(all: Connections, ws: WebSocket, visitor: Visitor) {
    this.all = all;
    this.ws = ws;
    this.visitor = visitor;
    this.outbox = new Outbox(ws, all.traffic);
    const joinBy = setTimeout(() => {
      if (!this.player && !this.spectator && !this.stopWaiting && !this.tv) ws.terminate();
    }, JOIN_WITHIN_MS);
    const refill = setInterval(() => {
      this.messagesLeft = MESSAGES;
      this.signalsLeft = Math.min(SIGNALS, this.signalsLeft + SIGNALS_PER_SECOND);
    }, 1000);
    const beat = setInterval(() => this.ping(), BEAT_MS);
    ws.on('pong', () => {
      this.alive = true;
      all.traffic?.pong(ws);
    });
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clearTimeout(joinBy);
      clearInterval(refill);
      clearInterval(beat);
      this.closed();
    });
    ws.on('message', data => {
      // One visitor's bad message must never take the server down for everyone.
      try {
        // Count a join with the room it entered and a leave with the room it left.
        const joined = this.player || this.spectator;
        if (joined) all.traffic?.received(ws, data);
        this.receive(String(data));
        if (!joined) all.traffic?.received(ws, data);
      } catch (e) {
        this.failed(e);
      }
    });
  }

  private failed(e: unknown) {
    this.all.log('error', 'message.failed', {
      msg: this.reading,
      ...(this.player && { player: this.player.id }),
      ...this.room?.facts(),
      ...errorOf(e),
    });
    this.ws.terminate();
  }

  private ping() {
    if (!this.alive) this.ws.terminate();
    this.alive = false;
    this.all.traffic?.ping(this.ws);
    this.ws.ping();
  }

  /** Whether they are a player and this is still what they are connected by, and not a newer tab. */
  private get current() {
    return !!this.player && this.all.sockets.get(this.player) === this.ws;
  }

  private closed() {
    const { all, ws, room, player } = this;
    all.traffic?.leave(ws, true);
    all.left(this.visitor.ip);
    this.stopWaiting?.();
    if (this.spectator) room!.unwatch(this.spectator);
    all.screens.release(this.tv, ws);
    if (!player || !this.current) return;
    all.sockets.delete(player);
    try {
      room!.leave(player);
    } catch (e) {
      all.shut(room!, e);
    }
  }

  /** At once, whatever else is waiting to go out. */
  private send(message: ServerMsg) {
    this.outbox.send(JSON.stringify(message));
  }
  /** As a room's messages go, unless the connection is stuck. */
  private deliver(message: ServerMsg) {
    this.outbox.deliver(JSON.stringify(message));
  }
  private fail(text: string) {
    this.send({ t: 'error', text });
  }
  /** What every browser is told as it enters. */
  private get version() {
    return { protocol: PROTOCOL, build: this.all.site.build };
  }

  private receive(data: string) {
    if (--this.messagesLeft < 0) return this.ws.close(4002, 'too many messages');
    const message = read(data);
    if (data.length > MOST && message?.t !== 'signal') return this.ws.close(1009);
    if (!message || this.ws.readyState !== this.ws.OPEN) return;
    if (isEntry(message) && !compatible(message.protocol)) return this.outdated();
    this.reading = message.t;
    if (message.t === 'leave') this.all.traffic?.leave(this.ws);

    if (message.t === 'report') this.report(message);
    else if (message.t === 'sync') this.sync(message.at);
    else if (message.t === 'resync') this.resync();
    else if (this.tv) this.fromTv(message);
    else if (this.spectator || this.stopWaiting || this.entering) {
      if (message.t === 'leave') this.ws.close(); // anything else is for players
    } else if (!this.player) this.enter(message);
    else if (this.room && this.current) this.fromPlayer(this.room, this.player, message);
  }

  private outdated() {
    this.send({ t: 'error', text: 'Bonus Room needs an update. Reload the page to reconnect.', ...this.version });
    this.ws.close(4004, 'incompatible protocol');
  }

  /** Something that went wrong in their browser, or how their voice connection went. */
  private report({ what, where, text, stack, build: page, detail }: MessageOf<'report'>) {
    if (--this.reportsLeft < 0) return;
    const voiceLevel = detail?.outcome === 'connected' ? 'info' : 'warn';
    const [level, event] = what === 'voice' ? ([voiceLevel, 'voice'] as const) : (['error', 'client.error'] as const);
    this.all.log(level, event, {
      where,
      text,
      ...(this.player && { player: this.player.id }),
      ...(stack && { stack }),
      ...(detail && { detail }),
      page,
      ...(page !== this.all.site.build && { stale: true }),
      ...this.room?.facts(),
      who: who(this.visitor.ip),
      ua: this.visitor.userAgent,
    });
  }

  /** Also how a browser knows it is still connected, so whoever is waiting for a room is answered too. */
  private sync(at: number) {
    if (this.spectator || this.tv || this.stopWaiting || this.current) this.send({ t: 'sync', at, clock: clock() });
  }

  private resync() {
    this.all.traffic?.resync(this.ws);
    if (this.spectator) this.room!.resync(this.spectator);
    else if (this.player && this.current) this.room?.resync(this.player);
  }

  /** Only players say what a TV shows. It can only stop showing it. */
  private fromTv(message: Message) {
    if (message.t !== 'leave') return;
    if (this.spectator) this.room!.unwatch(this.spectator);
    this.room = this.spectator = undefined;
    this.showCode();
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
    this.tv = all.screens.claim(tv, { key, ws, show: room => this.show(room) });
    this.showCode();
    // Back after reconnecting, to the room it was showing, if that is still open.
    if (!code || !CODE.test(code) || all.badCodes.full(this.visitor.ip)) return;
    const room = all.rooms.get(code);
    if (room) this.watchOrFail(room);
    else all.badCodes.take(this.visitor.ip);
  }

  private enterToWatch(code: string) {
    const { badCodes, rooms } = this.all;
    if (!CODE.test(code)) return this.fail(NOT_A_CODE);
    if (badCodes.full(this.visitor.ip)) return this.fail(TOO_MANY_TRIES);
    const room = rooms.get(code);
    if (room) return this.watchOrFail(room);
    badCodes.take(this.visitor.ip); // waiting also tells them nobody is using it
    this.wait(code);
  }

  private enterQuickPlay(token: string) {
    const target = this.all.rooms.quick(this.visitor.ip, token);
    if (typeof target === 'string') return this.fail(target);
    this.playQuick(target.room, target.token);
  }

  private enterRoom(join: MessageOf<'join'>) {
    const { all, ws } = this;
    const { name, code: asked, back } = join;
    const { ip } = this.visitor;
    if (!name) return this.fail('Enter a name first.');
    if (asked && !CODE.test(asked)) return this.fail(NOT_A_CODE);
    if (all.badCodes.full(ip)) return this.fail(TOO_MANY_TRIES);
    // An unused code starts a new room, so refused ones count as guesses at other people's codes.
    const here = () => ws.readyState === ws.OPEN;
    const found = all.rooms.joinOrCreate(asked, ip, back, here);
    if (!(found instanceof Promise)) return this.seat(join, found);
    this.entering = true;
    found
      .then(f => {
        this.entering = false;
        if (here()) this.seat(join, f);
      })
      .catch(e => this.failed(e));
  }

  /** Into the room they were found, or told why there is none. */
  private seat({ name, code: asked, token: known, back }: MessageOf<'join'>, found: Found | string) {
    const { all, ws } = this;
    const { ip, admin, userAgent } = this.visitor;
    if (typeof found === 'string') {
      if (asked) all.badCodes.take(ip);
      this.fail(found);
      all.log('warn', 'refused', { why: found, who: who(ip) });
      return;
    }
    const { room, created } = found;
    this.room = room;
    const { code } = room;
    const token = known || randomUUID();
    const player = room.join(name, token, this.outbox.deliver, this.outbox.slow, back === true, admin);
    if (typeof player === 'string') return this.fail(player);
    const before = all.sockets.get(player);
    this.player = player;
    all.sockets.set(player, ws);
    player.ua = userAgent;
    all.traffic?.join(ws, room, player);
    before?.close(4001, 'opened in another tab');
    this.send({
      t: 'joined',
      id: player.id,
      code,
      token,
      created,
      ...this.version,
      ...(admin && { admin: true as const }),
    });
    if (created) all.rooms.ready(room);
  }

  private playQuick(room: Room, token: string = randomUUID()) {
    const { all, ws } = this;
    const player = room.join('', token, this.outbox.deliver, this.outbox.slow);
    if (typeof player === 'string') return this.fail(player);
    const before = all.sockets.get(player);
    this.room = room;
    this.player = player;
    all.sockets.set(player, ws);
    all.traffic?.join(ws, room, player);
    before?.close(4001, 'opened in another tab');
    all.transfers.set(player, next => {
      all.sockets.delete(player);
      all.traffic?.leave(ws);
      room.leave(player, true);
      this.flagged.clear();
      this.playQuick(next);
    });
    this.deliver({ t: 'joined', id: player.id, code: QUICK, token, created: false, ...this.version });
  }

  private wait(code: string) {
    const cancel = this.all.rooms.wait(code, room => {
      this.stopWaiting = undefined;
      this.watchOrFail(room);
    });
    if (typeof cancel === 'string') return this.fail(cancel);
    this.stopWaiting = cancel;
    this.deliver({ t: 'waiting', code, ...this.version });
  }

  /** What a TV shows between rooms. */
  private showCode() {
    this.deliver({ t: 'tv', tv: this.tv, ...this.version });
  }

  /** Moves a TV to another room, leaving the one it showed only once it is in. Says why it can't, if it can't. */
  private show(room: Room) {
    if (room === this.room) return null;
    const { room: before, spectator } = this;
    const refusal = this.watch(room);
    if (!refusal && spectator) before!.unwatch(spectator);
    return refusal;
  }

  private watchOrFail(room: Room) {
    const refusal = this.watch(room);
    if (refusal) this.fail(refusal);
  }

  /** Why they can't watch it, if they can't. */
  private watch(room: Room): string | null {
    const { code } = room;
    // When the room closes, they wait on the same socket for the next one with its code. A TV goes back to showing its
    // code.
    const close = () => {
      this.room = this.spectator = undefined;
      if (this.ws.readyState !== this.ws.OPEN) return;
      if (this.tv) this.showCode();
      else this.wait(code);
    };
    const spectator: Spectator = { send: this.outbox.deliver, close, slow: this.outbox.slow };
    const refusal = room.watch(spectator);
    if (refusal) return refusal;
    this.room = room;
    this.spectator = spectator;
    this.all.traffic?.join(this.ws, room);
    this.deliver({ t: 'watching', code, ...this.version });
    return null;
  }

  private fromPlayer(room: Room, player: Player, message: Message) {
    if (room.playlist && message.t === 'flag') return this.flag(room, player, message);
    if (room.playlist && !this.allowedInQuickPlay(message)) return;
    switch (message.t) {
      case 'signal':
        // So that nobody can flood someone else off the server.
        this.signalsLeft -= message.data.length;
        if (this.signalsLeft >= 0) room.signal(player, message.to, message.call, message.mine, message.data);
        else this.signalsLeft = 0;
        break;
      case 'input':
        this.all.traffic?.input(this.ws);
        room.input(player, message.match, message.data);
        break;
      case 'cast':
        this.send({ t: 'cast', text: this.cast(room, message.tv) });
        break;
      case 'unlock':
        this.unlock(room, player, message.code);
        break;
      case 'leave':
        this.all.sockets.delete(player);
        room.leave(player, true);
        this.player = undefined;
        this.ws.close();
        break;
      default:
        tell(room, player, message);
    }
  }

  /** Nobody runs a Quick Play room. Its players only play, and say how it runs for them if there is anyone to look. */
  private allowedInQuickPlay({ t }: Message) {
    if (t === 'input' || t === 'leave') return true;
    return !!this.all.traffic && (t === 'fps' || t === 'device' || t === 'bench');
  }

  /** Reports another player of a Quick Play match, once each. */
  private flag(room: Room, player: Player, { match, id, reason }: MessageOf<'flag'>) {
    const { flagged } = this;
    if (match !== room.matches || player.id === id || flagged.has(id) || flagged.size >= FLAGS) return;
    if (!room.players.some(p => p.id === id)) return;
    flagged.add(id);
    this.all.log('warn', 'quick.report', {
      ...room.facts(),
      by: player.id,
      player: id,
      reason,
      who: who(this.visitor.ip),
    });
  }

  /** Wrong game codes count along with wrong room codes, so that neither can be guessed at. */
  private unlock(room: Room, player: Player, code: string) {
    const { badCodes, rooms } = this.all;
    if (badCodes.full(this.visitor.ip)) return this.send({ t: 'unlocked', code, result: 'wait' });
    const result = rooms.unlock(room, player, code);
    if (!result) return;
    if (result === 'wrong') badCodes.take(this.visitor.ip);
    this.send({ t: 'unlocked', code, result });
  }

  /** Shows the room on a TV, and says how that went. */
  private cast(room: Room, tv: string) {
    const { badCodes, screens } = this.all;
    if (!TV_CODE.test(tv)) return 'A TV’s code is 4 letters.';
    if (badCodes.full(this.visitor.ip)) return TOO_MANY_TRIES;
    const screen = screens.get(tv);
    if (!screen) {
      badCodes.take(this.visitor.ip);
      return `No TV has the code ${tv}. Open /tv on the TV to see its code.`;
    }
    return screen.show(room) ?? `The TV ${tv} is showing this room.`;
  }
}

/** What a player says that is all the room's to judge. */
function tell(room: Room, player: Player, message: Message) {
  switch (message.t) {
    case 'start':
      return room.start(player);
    case 'lobbyMessage':
      room.setLobbyMessage(player, message.text);
      return;
    case 'pick':
      return room.pick(player, message.game, message.settings);
    case 'set':
      return room.configure(player, message.key, message.value);
    case 'setroom':
      return room.configureRoom(player, message.key, message.value);
    case 'reset':
      return room.reset(player);
    case 'setup':
      return room.toSetup(player);
    case 'host':
      return room.handOver(player, message.id);
    case 'call':
      return room.call(player, message.on, message.muted);
    case 'answer':
      return room.answer(player, message.id, message.yes);
    case 'idle':
      return room.idled(player, message.seconds);
    case 'fps':
      return room.fps(player, message.match, message);
    case 'device':
      return room.device(player, message.match, message);
    case 'trim':
      return room.trim(player, message.id, message.db);
    case 'tune':
      return room.tune(player, message.id, message.o);
    case 'voice': {
      const { t: _, ...state } = message;
      return room.sounds(player, state);
    }
    case 'checked': {
      const { t: _, ...found } = message;
      player.checked = found; // for an admin to see, and nobody else
      return;
    }
    case 'bench':
      return room.bench(player, message.match, message.map, message.parts);
  }
}
