import { INACTIVE, PROTOCOL, QUICK, compatible, type ServerMsg } from '../protocol.ts';
import type { RoomHost } from './host.ts';
import type { Line } from './line.ts';
import type { Entrance } from './link.ts';
import { errorOf, type Fields, type Log } from './log.ts';
import { isEntry, read, type Message, type MessageOf } from './messages.ts';
import { clock } from './music.ts';
import { Outbox } from './outbox.ts';
import type { Player, Room, Spectator } from './room.ts';

/** The longest message taken, in characters. Only what sets up a call may be longer. */
export const MOST = 1024;
/** Characters of `signal` build up while unused, up to the most. */
const SIGNALS = 100_000;
const SIGNALS_PER_SECOND = 20_000;
/** Reports a connection may make while in a room, and as many while in none. */
export const REPORTS = 40;
/** Players someone in Quick Play may report in a match. */
const FLAGS = 10;

/** What every browser is told as it enters. */
export const versionOf = (build: string) => ({ protocol: PROTOCOL, build });
export const outdated = (build: string): ServerMsg => ({
  t: 'error',
  text: 'Bonus Room needs an update. Reload the page to reconnect.',
  ...versionOf(build),
});

/** Something that went wrong in a browser, or how its voice connection went, as a line for the log. */
export function complaint(
  { what, where, text, stack, build: page, detail }: MessageOf<'report'>,
  { build, who, ua, ...about }: { build: string; who: string; ua: string; player?: number; facts?: Fields },
): Parameters<Log> {
  const voiceLevel = detail?.outcome === 'connected' ? 'info' : 'warn';
  const [level, event] = what === 'voice' ? ([voiceLevel, 'voice'] as const) : (['error', 'client.error'] as const);
  return [
    level,
    event,
    {
      where,
      text,
      ...(about.player !== undefined && { player: about.player }),
      ...(stack && { stack }),
      ...(detail && { detail }),
      page,
      ...(page !== build && { stale: true }),
      ...about.facts,
      who,
      ua,
    },
  ];
}

type Ports = {
  /** They are in. Comes before anything they hear as one of the room. */
  entered: () => void;
  released: () => void;
  cast: (tv: string) => void;
  unlock: (code: string, runs: boolean) => void;
};

/**
 * One browser's place in a room: a player's, or a spectator's or TV's. What it says is untrusted: messages.ts reads it,
 * and this holds it to what someone in its place may say.
 */
export class Guest {
  readonly line: Line;
  readonly room: Room;
  private player?: Player;
  private host: RoomHost;
  private how: Entrance;
  private ports: Ports;
  private outbox: Outbox;
  private spectator?: Spectator;
  private signalsLeft = SIGNALS;
  private signalsAt = Date.now();
  private reportsLeft = REPORTS;
  /** Players they have reported since they came into this Quick Play room. */
  private flagged = new Set<number>();
  /** What was being read, for when it goes wrong. */
  private reading = '';

  constructor(host: RoomHost, room: Room, how: Entrance, line: Line, ports: Ports) {
    this.host = host;
    this.room = room;
    this.how = how;
    this.line = line;
    this.ports = ports;
    this.outbox = new Outbox(line, host.traffic);
  }

  /** Why they can't come in, if they can't. */
  enter(): string | undefined {
    const { how, host, line } = this;
    const refusal = how.as === 'spectator' ? this.watch() : this.join(how);
    if (refusal === undefined && how.said) host.traffic?.received(line, how.said);
    return refusal;
  }

  private join(how: Extract<Entrance, { as: 'player' | 'quick' }>) {
    const { host, room, line, outbox } = this;
    const { token } = how;
    const quick = how.as === 'quick';
    const player = quick
      ? room.join('', token, outbox.deliver, outbox.slow)
      : room.join(how.name, token, outbox.deliver, outbox.slow, how.back, how.admin);
    if (typeof player === 'string') return player;
    this.player = player;
    const before = host.playing.get(player);
    host.playing.set(player, this);
    if (!quick) player.ua = how.ua;
    host.traffic?.join(line, room, player);
    before?.line.close(4001, 'opened in another tab');
    this.ports.entered();
    if (quick) this.deliver({ t: 'joined', id: player.id, code: QUICK, token, created: false, ...this.version });
    else
      this.send({
        t: 'joined',
        id: player.id,
        code: room.code,
        token,
        created: how.created,
        ...this.version,
        ...(how.admin && { admin: true as const }),
      });
  }

  private watch() {
    const { room, outbox, ports } = this;
    // When the room closes, whoever holds the connection has it wait for the next one, or show a TV's code again.
    const spectator: Spectator = { send: outbox.deliver, close: () => this.release(), slow: outbox.slow };
    const refusal = room.watch(spectator);
    if (refusal) return refusal;
    this.spectator = spectator;
    this.host.traffic?.join(this.line, room);
    ports.entered();
    this.deliver({ t: 'watching', code: room.code, ...this.version });
  }

  private release() {
    if (!this.spectator) return;
    this.spectator = undefined;
    this.line.over();
    this.ports.released();
  }

  /** Whether they are a player and this is still what they are connected by, and not a newer tab. */
  get current() {
    return !!this.player && this.host.playing.get(this.player) === this;
  }

  /** At once, whatever else is waiting to go out. */
  private send(message: ServerMsg) {
    this.outbox.send(JSON.stringify(message));
  }
  /** As a room's messages go, unless the connection is stuck. */
  private deliver(message: ServerMsg) {
    this.outbox.deliver(JSON.stringify(message));
  }
  private get version() {
    return versionOf(this.host.build);
  }

  /** Something they said. One visitor's bad message must never take the server down for everyone. */
  heard(text: string) {
    try {
      this.host.traffic?.received(this.line, text);
      this.receive(text);
    } catch (e) {
      this.host.log('error', 'message.failed', {
        msg: this.reading,
        ...(this.player && { player: this.player.id }),
        ...this.room.facts(),
        ...errorOf(e),
      });
      this.line.terminate();
    }
  }

  private receive(text: string) {
    const message = read(text);
    if (text.length > MOST && message?.t !== 'signal') return this.line.close(1009);
    if (!message || this.line.readyState !== this.line.OPEN) return;
    if (isEntry(message) && !compatible(message.protocol)) {
      this.send(outdated(this.host.build));
      return this.line.close(4004, 'incompatible protocol');
    }
    this.reading = message.t;
    if (message.t === 'leave') this.host.traffic?.leave(this.line);

    if (message.t === 'report') this.report(message);
    else if (message.t === 'sync') this.sync(message.at);
    else if (message.t === 'resync') this.resync();
    else if (this.spectator) {
      if (message.t === 'leave') this.stopWatching(); // anything else is for players
    } else if (this.player && this.current) this.fromPlayer(this.room, this.player, message);
  }

  private stopWatching() {
    if (this.how.as !== 'spectator' || !this.how.tv) return this.line.close(1005);
    this.room.unwatch(this.spectator!);
    this.release();
  }

  private report(message: MessageOf<'report'>) {
    if (--this.reportsLeft < 0) return;
    const { who, ua } = this.how;
    this.host.log(
      ...complaint(message, { build: this.host.build, who, ua, player: this.player?.id, facts: this.room.facts() }),
    );
  }

  /** Also how a browser knows it is still connected. */
  private sync(at: number) {
    if (this.spectator || this.current) this.send({ t: 'sync', at, clock: clock() });
  }

  private resync() {
    this.host.traffic?.resync(this.line);
    if (this.spectator) this.room.resync(this.spectator);
    else if (this.player && this.current) this.room.resync(this.player);
  }

  private fromPlayer(room: Room, player: Player, message: Message) {
    if (room.playlist && message.t === 'flag') return this.flag(room, player, message);
    if (room.playlist && !this.allowedInQuickPlay(message)) return;
    switch (message.t) {
      case 'signal':
        this.signal(room, player, message);
        break;
      case 'input':
        this.host.traffic?.input(this.line);
        room.input(player, message.match, message.data);
        break;
      case 'cast':
        this.ports.cast(message.tv);
        break;
      case 'unlock':
        this.ports.unlock(message.code, room.runs(player));
        break;
      case 'leave':
        this.quit();
        this.line.close(1005);
        break;
      default:
        tell(room, player, message);
    }
  }

  /** So that nobody can flood someone else off the server. */
  private signal(room: Room, player: Player, { to, call, mine, data }: MessageOf<'signal'>) {
    const now = Date.now();
    const earned = Math.max(0, Math.floor((now - this.signalsAt) / 1000));
    this.signalsAt += earned * 1000;
    this.signalsLeft = Math.min(SIGNALS, this.signalsLeft + earned * SIGNALS_PER_SECOND) - data.length;
    if (this.signalsLeft >= 0) room.signal(player, to, call, mine, data);
    else this.signalsLeft = 0;
  }

  /** The game code they gave was right. */
  unlock(code: string) {
    if (!this.player || !this.current || !this.room.runs(this.player)) return;
    this.host.rooms.unlock(this.room);
    this.send({ t: 'unlocked', code, result: 'open' });
  }

  /** Nobody runs a Quick Play room. Its players only play, and say how it runs for them if there is anyone to look. */
  private allowedInQuickPlay({ t }: Message) {
    if (t === 'input' || t === 'leave') return true;
    return !!this.host.traffic && (t === 'fps' || t === 'device' || t === 'bench');
  }

  /** Reports another player of a Quick Play match, once each. */
  private flag(room: Room, player: Player, { match, id, reason }: MessageOf<'flag'>) {
    const { flagged } = this;
    if (match !== room.matches || player.id === id || flagged.has(id) || flagged.size >= FLAGS) return;
    if (!room.players.some(p => p.id === id)) return;
    flagged.add(id);
    this.host.log('warn', 'quick.report', {
      ...room.facts(),
      by: player.id,
      player: id,
      reason,
      who: this.how.who,
    });
  }

  /** Their seat is given up at once. */
  quit() {
    const { host, player } = this;
    if (!player || !this.current) return;
    host.playing.delete(player);
    host.traffic?.leave(this.line);
    this.room.leave(player, true);
    host.quickChanged(this.room);
  }

  /** Lets someone go, as when they have done nothing in their room for too long. */
  dismiss(code = INACTIVE, reason = 'inactive') {
    this.quit();
    this.line.close(code, reason);
  }

  /** Their connection dropped, or shows another room now. */
  gone(dropped: boolean) {
    const { host, room, player } = this;
    host.traffic?.leave(this.line, dropped);
    this.line.over();
    if (this.spectator) room.unwatch(this.spectator);
    this.spectator = undefined;
    if (!player || !this.current) return;
    host.playing.delete(player);
    try {
      room.leave(player);
      host.quickChanged(room);
    } catch (e) {
      host.shut(room, e);
    }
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
    case 'queue':
      return room.queueGames(player, message.revision, message.games);
    case 'vote':
      return room.vote(player, message.game);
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
