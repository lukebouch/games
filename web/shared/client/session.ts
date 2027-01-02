// This page's place in a room: getting in, staying connected, and what it has been told.
import {
  IDLE_MINUTES,
  INACTIVE,
  REMOVED,
  PROTOCOL,
  compatible,
  QUICK,
  SPECTATOR,
  type ClientMsg,
  type PageHelp,
  type Relay,
  type RoomView,
  type ServerMsg,
  type Settings,
  type Tune,
  type Unlocked,
} from '../protocol.ts';
import { Connection, type Socket } from './connection.ts';
import { hostName, moved } from './facts.ts';
import { Views, type ViewMsg } from './views.ts';

export type Ports = {
  /** `small` asks for one that is compressed, which costs the server more. */
  open: (small: boolean) => Socket;
  /** Seconds. */
  now: () => number;
  later: (run: () => void, ms: number) => void;
  tokens: { get: (code: string) => string; set: (code: string, token: string) => void };
  /** What a TV remembers: the key that keeps its code its own, and the code. */
  tv: { key: () => string; get: () => string; set: (code: string) => void };
  /** The room settings this player picked as host before, which a room they start begins with. */
  roomSettings: () => Settings;
  clock: { reset: () => void; sample: (sent: number, server: number) => void };
  /** An update is being applied now, so a connection lost is the server restarting. */
  updating?: () => boolean;
  /** Whether what is on screen can carry on over another connection, unnoticed. */
  lasting?: () => boolean;
};
/** What the page does about it. `changed` comes last, whenever there is something new to draw. */
export type Hooks = {
  changed: () => void;
  /**
   * In a room or waiting for one, the first time or again. `again` is the same room as the same player or spectator, on
   * a new connection: a game on screen may carry on, if it can.
   */
  entered: (again: boolean, restarted: boolean) => void;
  room: (now: RoomView, was: RoomView | null) => void;
  view: (view: unknown, own: unknown) => void;
  news: (text: string) => void;
  /** The server let us into the voice call. */
  call: (call: number, relay?: Relay) => void;
  /** It didn't: see ServerMsg. */
  nocall: (refused: boolean, wait: number) => void;
  signal: (from: number, call: number, data: string) => void;
  /** An admin set render switches for this player, for match `match` of this room. */
  tune: (match: number, o: Tune) => void;
  /** How a game code went. */
  unlocked: (code: string, result: Unlocked) => void;
  /** An admin does something for this player. They have their new name already, if it is that. */
  help: (help: PageHelp) => void;
  /** The connection went, and is about to be tried again. */
  adrift: () => void;
  left: () => void;
};
export type FirstGame = Extract<ClientMsg, { t: 'pick' }>;
type Said<T extends ServerMsg['t']> = Extract<ServerMsg, { t: T }>;
/**
 * A lost connection is tried again every second while the server keeps their place in the room (AWAY_GRACE), and then
 * every 2. After about 85 seconds of waiting it ends: a room that everyone lost has closed by then, as it is kept for a
 * minute (EMPTY_GRACE) from when the server notices, which takes it up to 20 seconds.
 */
const PATIENT_MS = 84_000;
const SOON_TRIES = 15;
const SOON_MS = 1000;
const LATER_MS = 2000;
/**
 * The server only takes so many connections a minute from one house (`connectsPerMin`), and counts each that reaches it.
 * So after one that did, but didn't get them in, the next waits a second, then 2, 4 and at most this. That is about 10 a
 * minute, which leaves room for 5 people at once.
 */
const REACHED_MS = 8000;
const OTHER_TAB = 4001;
/** What the server closes with as it stops to restart, as when an update is applied. */
const RESTART = 1012;
/**
 * While it restarts, the server is tried every 2 seconds for as long as it keeps rooms for those away: see
 * RESTORED_GRACE.
 */
const RESTART_TRIES = 85;
const RESTART_MS = 2000;
/**
 * Seconds. The server is asked something once a second (see `sync`), and anything it says is an answer. Unanswered for
 * WEAK the connection is shown as weak; for DEAD it is given up on and another tried, as a browser may not notice for
 * minutes that one has gone, as when a phone moves from wifi to its own network.
 */
const WEAK = 1.5;
const DEAD = 6;
/**
 * Unanswered for SILENT, or for DOUBTED once there is reason to think that it has gone, as when the page wakes, another
 * is opened beside it. That one takes over if it opens before a word comes on the first, so one that is only slow, or
 * stuck for a moment, is kept. SILENT is longer than the server itself is ever stuck, when another would be no better. At
 * most once in SPARING seconds, as the server only takes so many from one house.
 */
const SILENT = 3;
const DOUBTED = 1;
const SPARING = 10;
/** Seconds the server may take to answer before the connection is shown as slow. */
const SLUGGISH = 0.25;
/** Seconds longer than at best that an answer takes once more is on its way here than the network carries. */
const BEHIND = 0.3;
/** Seconds between telling the server that they are still doing things. */
const ACTIVE = 30;

export class Session {
  name = '';
  code = '';
  get quick() {
    return this.code === QUICK;
  }
  /** SPECTATOR when spectating. */
  id = 0;
  joined = false;
  /** Signed in to the admin page, as the server found when they joined. */
  admin = false;
  spectating = false;
  /**
   * This page is a TV: it shows whichever room a player sends it to, and its code when there is none. Then `code` is
   * ''.
   */
  isTv = false;
  /** The TV's code, once the server has given it one. */
  tv = '';
  /** A reconnect first gets the TV code, then the room. Keep the destination for a reload between them. */
  tvReturn = '';
  /** Joined, but nobody has created the room yet. */
  waiting = false;
  room: RoomView | null = null;
  error = '';
  notice = '';
  /** What is said while waiting. */
  status = '';
  /** What build of Bonus Room the server said it was. */
  build = '';
  incompatible = false;
  /** How long, in seconds, the server lately takes to answer, or 0 before it first has. */
  ping = 0;
  /** It has been a while since the server last said anything. */
  weak = false;
  /** The server is restarting, or has just, and this page is on its way back into its room. */
  restarting = false;
  /** A game picked on the front page, only for a new room. */
  private firstGame?: FirstGame;
  private token = '';
  /** When the server was asked something that is still unanswered, or 0. Opening a connection counts. */
  private asked = 0;
  /** When it was last asked. */
  private pinged = 0;
  /** The least an answer took on this connection, and how much longer than that the last one did. */
  private quickest = Infinity;
  private late = 0;
  /** Whether this page asks for compressed connections, and whether it has asked for one instead of this one. */
  private small = false;
  private shrinking = false;
  /** How long it may go unanswered before another is opened beside it, and when one last was. */
  private patience = SILENT;
  private spared = -Infinity;
  /** Counts the connections it has moved to, as only the last is watched. It may go back to one. */
  private turn = 0;
  private tries = 0;
  /** How long it has waited between those, in all. */
  private waited = 0;
  /** Whether the server was reached on this connection, without being let in yet, and how many in a row ended so. */
  private reached = false;
  private unseated = 0;
  /** When they last did anything, and when the server was last told how long ago that was. */
  private active = 0;
  private told = 0;
  private ports: Ports;
  private hooks: Hooks;
  private link: Connection;
  /** Made whole here, before anything else may leave one out: each change needs the view before it. */
  private views = new Views(() => this.send({ t: 'resync' }));
  constructor(ports: Ports, hooks: Hooks) {
    this.ports = ports;
    this.hooks = hooks;
    this.link = new Connection(ports.open, {
      hello: () => this.hello(),
      lost: code => this.lost(code),
      alive: () => {
        this.asked = 0;
        this.patience = SILENT;
        if (this.weak) {
          this.weak = false;
          hooks.changed();
        }
      },
      heard: {
        view: m => this.seen(m),
        v: m => this.seen(m),
        call: m => hooks.call(m.call, m.relay),
        nocall: m => hooks.nocall(m.refused, m.wait),
        signal: m => hooks.signal(m.from, m.call, m.data),
        tune: m => hooks.tune(m.match, m.o),
        help: ({ help }) => {
          if (help.do === 'rename') this.name = help.name;
          hooks.help(help);
        },
        sync: m => this.answered(m),
        error: m => this.failed(m),
        joined: m => {
          if (this.accept(m)) this.seated(m);
        },
        watching: m => {
          if (this.accept(m)) this.entered(m.code, { again: this.inRoom(m.code) });
        },
        waiting: m => {
          if (this.accept(m)) this.entered(m.code, { waiting: true });
        },
        tv: m => {
          if (!this.accept(m)) return;
          this.tv = m.tv;
          ports.tv.set(m.tv);
          this.entered('');
          this.tvReturn = '';
        },
        unlocked: m => hooks.unlocked(m.code, m.result),
        cast: m => this.tell(m.text),
        room: m => this.update(m.room),
      },
    });
  }
  get connected() {
    return this.link.ready;
  }
  /** Answers come slowly enough to be felt. */
  get sluggish() {
    return this.ping > SLUGGISH;
  }
  send(m: ClientMsg) {
    this.link.send(m);
  }
  /**
   * Sends inputs for the match that is on now, and only over this connection: the next may be to another room, or to a
   * seat whose count starts afresh.
   */
  sender() {
    const match = this.room!.matches;
    const here = this.link.mark();
    return (data: unknown) => {
      if (!this.spectating && here()) this.send({ t: 'input', match, data });
    };
  }
  /** No code makes one up. */
  enter(o: { code: string; spectating: boolean; name?: string }, firstGame?: FirstGame) {
    this.firstGame = o.code || o.spectating ? undefined : firstGame;
    this.code = o.code;
    this.spectating = o.spectating;
    this.name = o.name ?? this.name;
    this.token = this.ports.tokens.get(o.code);
    this.complain('');
    this.touched();
    this.connect();
  }
  /** Makes this page a TV, showing that room again if it was before. */
  showTv(code = '') {
    this.isTv = this.spectating = true;
    this.code = code;
    this.connect();
  }
  /** Leaves the connection and comes back in on another, to get everything afresh. */
  reconnect() {
    this.connect();
  }
  /**
   * The network may be back, or the page was asleep and its connection may have gone meanwhile. One being waited for is
   * tried now, and one that is open is asked whether it is still there, and given less time to say so.
   */
  nudge() {
    if (!this.joined && !this.isTv) return;
    if (!this.connected) return this.connect();
    this.patience = DOUBTED;
    this.ping1();
  }
  /** A TV only stops showing the room, and shows its code again. */
  leave() {
    this.send({ t: 'leave' });
    if (!this.isTv) this.exit('');
  }
  complain(error: string) {
    this.error = error;
    if (error) this.restarting = false;
    this.hooks.changed();
  }
  tell(notice: string) {
    this.notice = notice;
    this.hooks.changed();
  }
  sync() {
    if (!this.joined) return;
    this.ping1();
    if (this.active > this.told && this.ports.now() - this.told >= ACTIVE) this.tellIdle();
  }
  /** They did something: pressed, moved or said it. */
  touched() {
    this.active = this.ports.now();
  }
  /** Not for spectators, who hold no room open, nor in Quick Play, where the match judges it. */
  private tellIdle() {
    if (this.spectating || this.quick || !this.connected) return;
    this.told = this.ports.now();
    this.send({ t: 'idle', seconds: Math.max(0, this.told - this.active) });
  }
  private ping1() {
    if (!this.connected) return;
    const now = this.ports.now();
    this.send({ t: 'sync', at: now });
    this.pinged = now;
    if (!this.asked) this.asked = now;
  }
  /** A new connection, watched over for as long as it is the one. */
  private connect() {
    if (this.incompatible) return;
    if (this.isTv) this.tvReturn = this.code;
    this.reached = false;
    this.link.connect(this.small);
    this.opened();
  }
  private opened() {
    this.quickest = Infinity;
    this.late = 0;
    this.shrinking = false;
    this.asked = this.pinged = this.ports.now();
    const turn = ++this.turn;
    const here = this.link.mark();
    this.watch(() => here() && turn === this.turn);
  }
  /** Opens another beside one that may have gone. */
  private spare() {
    const { asked } = this;
    const now = this.ports.now();
    if (!this.joined || !this.connected || now - this.spared < SPARING) return;
    this.spared = now;
    this.link.replace(
      this.small,
      () => this.asked === asked,
      () => {
        if (this.isTv) this.tvReturn = this.code;
        this.opened();
      },
    );
  }
  /**
   * Answers wait behind the views before them, so on a network that is too slow for those each takes longer than the
   * last. After a stall it is the other way round, and somewhere far away they all take as long. Only players move, whose
   * place is kept for them: a viewer could find the room full.
   */
  private measure(took: number) {
    const { late } = this;
    this.quickest = Math.min(this.quickest, took);
    this.late = took - this.quickest;
    if (this.late < BEHIND || this.small || this.shrinking || this.spectating) return;
    if (this.room?.phase !== 'match' || !this.ports.lasting?.()) return;
    if (late < BEHIND || this.late < late) {
      // Not sure yet, so it asks again sooner than it would.
      const here = this.link.mark();
      return this.ports.later(() => {
        if (here()) this.sync();
      }, 250);
    }
    this.shrinking = true;
    this.link.replace(
      true,
      ws => !!ws.extensions,
      () => {
        this.small = true;
        this.opened();
      },
    );
  }
  private watch(here: () => boolean, deferred = 0) {
    const scheduled = this.ports.now();
    this.ports.later(() => {
      if (!here()) return;
      const now = this.ports.now();
      if (this.asked && now - this.asked > DEAD) {
        // After a tab resumes, this timer can run before queued replies. Probe once per unanswered request.
        if (now - scheduled > DEAD && this.joined && this.connected && deferred !== this.asked) {
          this.sync();
          return this.watch(here, this.asked);
        }
        this.link.drop();
        return this.lost(0);
      }
      const weak = (this.joined || this.isTv) && !!this.asked && now - this.asked > WEAK;
      if (weak !== this.weak) {
        this.weak = weak;
        this.hooks.changed();
      }
      // A page that was held up runs this before it reads what has come.
      if (this.asked && now - this.asked >= this.patience && now - scheduled < 1) this.spare();
      if (now - this.pinged >= 1) this.sync();
      this.watch(here, deferred);
    }, 500);
  }

  /** The first thing to say on a new connection: what this page is here for. */
  private hello(): ClientMsg {
    const { code, token, ports } = this;
    this.reached = true;
    if (this.isTv) return { t: 'tv', protocol: PROTOCOL, key: ports.tv.key(), tv: this.tv || ports.tv.get(), code };
    if (this.quick) return { t: 'quick', protocol: PROTOCOL, token };
    if (this.spectating) return { t: 'watch', protocol: PROTOCOL, code };
    return { t: 'join', protocol: PROTOCOL, name: this.name, code, token, back: this.joined };
  }
  /** How long it took evens out over a few answers. */
  private answered(m: Said<'sync'>) {
    this.ports.clock.sample(m.at, m.clock);
    const took = this.ports.now() - m.at;
    const was = this.shownPing;
    if (took >= 0) this.ping = this.ping ? this.ping * 0.75 + took * 0.25 : took;
    if (this.shownPing !== was) this.hooks.changed();
    this.measure(took);
  }
  /** The ping in steps of 50 ms, while it is shown. */
  private get shownPing() {
    return this.sluggish ? Math.round(this.ping * 20) : 0;
  }
  private failed(m: Said<'error'>) {
    if (m.protocol !== undefined && !this.accept(m)) return;
    if (this.isTv) this.tell(m.text);
    else if (this.joined && m.later) {
      this.link.drop();
      this.lost(0);
    } else if (this.joined) this.exit(m.text);
    else this.complain(m.text);
  }
  private inRoom(code: string) {
    return this.joined && !this.waiting && this.code === code;
  }
  private seated(m: Said<'joined'>) {
    const again = this.inRoom(m.code) && this.id === m.id && (!this.quick || this.token === m.token);
    this.id = m.id;
    this.token = m.token;
    this.admin = !!m.admin;
    this.ports.tokens.set(m.code, m.token);
    // `code` is still the one that was asked for, or none.
    const notice = m.created && this.code ? `No one was using ${m.code}, so you started a new room with it.` : '';
    const firstGame = this.firstGame;
    this.firstGame = undefined;
    this.entered(m.code, { notice, again });
    if (m.created && !this.quick) {
      for (const [key, value] of Object.entries(this.ports.roomSettings())) this.send({ t: 'setroom', key, value });
      if (firstGame) this.send(firstGame);
    }
    this.tellIdle(); // a reconnect or a restarted server doesn't make them any less idle
  }
  /** Check before saving credentials or letting the next room or game frame through. */
  private accept(m: { protocol?: number; build?: string }) {
    this.build = m.build ?? '';
    if (compatible(m.protocol)) return true;
    this.incompatible = true;
    this.exit('Bonus Room needs an update.');
    return false;
  }
  private seen(m: ViewMsg) {
    const s = this.views.take(m);
    if (s) this.hooks.view(s.view, s.own);
  }
  private entered(code: string, { notice = '', waiting = false, again = false } = {}) {
    this.views.forget();
    this.ports.clock.reset();
    const here = this.link.mark();
    for (let i = 0; i < 8; i++)
      this.ports.later(() => {
        if (here()) this.sync();
      }, i * 120);
    const restarted = this.restarting;
    this.joined = true;
    this.waiting = waiting;
    this.tries = this.waited = this.unseated = 0;
    this.reached = false;
    this.room = null;
    this.code = code;
    this.restarting = false;
    if (this.spectating) {
      this.id = SPECTATOR;
      this.admin = false;
    }
    this.error = '';
    this.notice = notice;
    this.status = waiting
      ? 'Nobody is using this code right now. The room will show up here as soon as someone creates it.'
      : '';
    this.hooks.entered(again, restarted);
    this.hooks.changed();
  }
  private update(room: RoomView) {
    const was = this.room;
    this.room = room;
    if (moved(was, room) && room.phase !== 'pick') this.notice = '';
    this.hooks.room(room, was);
    if (was && was.host !== room.host) {
      this.notice = !room.host
        ? 'Waiting for the host to join.'
        : room.host === this.id
          ? 'You are the host now.'
          : `${hostName(room)} is the host now.`;
      this.hooks.news(this.notice);
    }
    this.hooks.changed();
  }
  private lost(code: number) {
    // Nobody is there to press anything, so a TV keeps trying, less often the longer it has been.
    const tv = this.isTv;
    if (!this.joined && !tv) return this.complain(this.error || "Can't reach the server. Try again.");
    if (code === INACTIVE && !tv)
      return this.exit(
        this.quick
          ? 'You left Quick Play after 90 seconds of inactivity.'
          : `You left the room after ${IDLE_MINUTES} minutes of inactivity.`,
      );
    if (code === REMOVED && !tv) return this.exit('The admin took you out of the room. You can join again.');
    if (code === OTHER_TAB && !tv) return this.exit('You opened this room in another tab.');
    // Once it is restarting, every try that fails is too, until it is back.
    if (code === RESTART || this.ports.updating?.()) this.restarting = true;
    this.tries++;
    if (this.reached) this.unseated++;
    if (this.restarting && !tv) {
      if (this.tries > RESTART_TRIES) return this.exit('Bonus Room took too long to come back. Join your room again.');
      return this.tryAgain(RESTART_MS);
    }
    if (this.waited >= PATIENT_MS && !tv) return this.exit('Lost the connection.');
    this.notice = this.status = tv && !this.joined ? 'Can’t reach the server. Trying again…' : 'Reconnecting…';
    if (tv) return this.tryAgain(Math.min(30, this.tries) * 1000);
    // At once the first time, as most drops are a moment's.
    let ms = this.tries === 1 ? 0 : this.tries <= SOON_TRIES ? SOON_MS : LATER_MS;
    if (ms && this.reached) ms = Math.max(ms, Math.min(REACHED_MS, SOON_MS * 2 ** (this.unseated - 1)));
    this.waited += ms;
    this.tryAgain(ms);
  }
  private tryAgain(ms: number) {
    this.weak = false;
    this.asked = 0; // nothing is waited for on a connection that has gone
    this.hooks.adrift();
    this.hooks.changed();
    const here = this.link.mark();
    this.ports.later(() => {
      if ((this.joined || this.isTv) && here()) this.connect();
    }, ms);
  }
  private exit(error: string) {
    this.link.drop();
    this.joined = this.waiting = this.weak = this.restarting = false;
    this.room = null;
    this.error = error;
    this.ping = 0;
    this.hooks.left();
    this.hooks.changed();
  }
}
