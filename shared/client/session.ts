// This page's place in a room: getting in, staying connected, and what it has been told.
import { SPECTATOR, type ClientMsg, type RoomView } from '../protocol.ts';
import { Connection, type Socket } from './connection.ts';
import { hostName, moved } from './facts.ts';
import { Views, type ViewMsg } from './views.ts';

export type Ports = {
  open: () => Socket;
  /** Seconds. */
  now: () => number;
  later: (run: () => void, ms: number) => void;
  tokens: { get: (code: string) => string; set: (code: string, token: string) => void };
  /** What a TV remembers: the key that keeps its code its own, and the code. */
  tv: { key: () => string; get: () => string; set: (code: string) => void };
  clock: { reset: () => void; sample: (sent: number, server: number) => void };
};
/** What the page does about it. `changed` comes last, whenever there is something new to draw. */
export type Hooks = {
  changed: () => void;
  /** In a room or waiting for one, the first time or again. Any game on screen starts afresh. */
  entered: () => void;
  room: (now: RoomView, was: RoomView | null) => void;
  view: (view: unknown, own: unknown) => void;
  news: (text: string) => void;
  /** The server let us into the voice call. */
  call: (call: number) => void;
  signal: (from: number, call: number, data: string) => void;
  /** The connection went, and is about to be tried again. */
  adrift: () => void;
  left: () => void;
};
const TRIES = 12, OTHER_TAB = 4001;

export class Session {
  name = '';
  code = '';
  /** SPECTATOR when spectating. */
  id = 0;
  joined = false;
  spectating = false;
  /** This page is a TV: it shows whichever room a player sends it to, and its code when there is none. Then `code` is ''. */
  isTv = false;
  /** The TV's code, once the server has given it one. */
  tv = '';
  /** Joined, but nobody has created the room yet. */
  waiting = false;
  room: RoomView | null = null;
  error = '';
  notice = '';
  /** What is said while waiting. */
  status = '';
  /** What build of Bonus Room the server said it was. */
  build = '';
  private token = '';
  private tries = 0;
  private ports: Ports;
  private hooks: Hooks;
  private link: Connection;
  /** Made whole here, before anything else may leave one out: each change needs the view before it. */
  private views = new Views(() => this.send({ t: 'resync' }));
  constructor(ports: Ports, hooks: Hooks) {
    this.ports = ports; this.hooks = hooks;
    this.link = new Connection(ports.open, {
      hello: () => (this.isTv ? { t: 'tv', key: ports.tv.key(), tv: this.tv || ports.tv.get(), code: this.code }
        : this.spectating ? { t: 'watch', code: this.code } : { t: 'join', name: this.name, code: this.code, token: this.token, back: this.joined }),
      lost: code => this.lost(code),
      heard: {
        view: m => this.seen(m),
        v: m => this.seen(m),
        call: m => hooks.call(m.call),
        signal: m => hooks.signal(m.from, m.call, m.data),
        sync: m => ports.clock.sample(m.at, m.clock),
        error: m => { if (this.isTv) this.tell(m.text); else if (this.joined) this.exit(m.text); else this.complain(m.text); },
        joined: m => {
          this.build = m.build ?? ''; this.id = m.id; this.token = m.token; ports.tokens.set(m.code, m.token);
          // `code` is still the one that was asked for, or none.
          this.entered(m.code, m.created && this.code ? `No one was using ${m.code}, so you started a new room with it.` : '');
        },
        watching: m => { this.build = m.build ?? ''; this.entered(m.code); },
        waiting: m => { this.build = m.build ?? ''; this.entered(m.code, '', true); },
        tv: m => { this.build = m.build ?? ''; this.tv = m.tv; ports.tv.set(m.tv); this.entered(''); },
        cast: m => this.tell(m.text),
        room: m => this.update(m.room),
      },
    });
  }
  get connected() { return this.link.ready; }
  send(m: ClientMsg) { this.link.send(m); }
  /** Sends inputs for the match that is on now, and only over this connection: the next may be to another room, or to a seat whose count starts afresh. */
  sender() {
    const match = this.room!.matches, here = this.link.mark();
    return (data: unknown) => { if (!this.spectating && here()) this.send({ t: 'input', match, data }); };
  }
  /** No code makes one up. */
  enter(o: { code: string; spectating: boolean; name?: string }) {
    this.code = o.code; this.spectating = o.spectating; this.name = o.name ?? this.name;
    this.token = this.ports.tokens.get(o.code);
    this.complain('');
    this.link.connect();
  }
  /** Makes this page a TV, showing that room again if it was before. */
  showTv(code = '') {
    this.isTv = this.spectating = true; this.code = code;
    this.link.connect();
  }
  /** Leaves the connection and comes back in on another, to get everything afresh. */
  reconnect() { this.link.connect(); }
  /** A TV only stops showing the room, and shows its code again. */
  leave() { this.send({ t: 'leave' }); if (!this.isTv) this.exit(''); }
  complain(error: string) { this.error = error; this.hooks.changed(); }
  tell(notice: string) { this.notice = notice; this.hooks.changed(); }
  sync() { if (this.joined) this.send({ t: 'sync', at: this.ports.now() }); }

  private seen(m: ViewMsg) {
    const s = this.views.take(m);
    if (s) this.hooks.view(s.view, s.own);
  }
  private entered(code: string, notice = '', waiting = false) {
    this.views.forget();
    this.ports.clock.reset();
    const here = this.link.mark();
    for (let i = 0; i < 8; i++) this.ports.later(() => { if (here()) this.sync(); }, i * 120);
    this.joined = true; this.waiting = waiting; this.tries = 0; this.room = null; this.code = code;
    if (this.spectating) this.id = SPECTATOR;
    this.error = ''; this.notice = notice;
    this.status = waiting ? 'Nobody is using this code right now. The room will show up here as soon as someone creates it.' : '';
    this.hooks.entered(); this.hooks.changed();
  }
  private update(room: RoomView) {
    const was = this.room;
    this.room = room;
    if (moved(was, room) && room.phase !== 'pick') this.notice = '';
    this.hooks.room(room, was);
    if (was && was.host !== room.host) {
      this.notice = room.host === this.id ? 'You are the host now.' : `${hostName(room)} is the host now.`;
      this.hooks.news(this.notice);
    }
    this.hooks.changed();
  }
  private lost(code: number) {
    // Nobody is there to press anything, so a TV keeps trying, less often the longer it has been.
    const tv = this.isTv;
    if (!this.joined && !tv) return this.complain(this.error || "Can't reach the server. Try again.");
    if (code === OTHER_TAB && !tv) return this.exit('You opened this room in another tab.');
    if (++this.tries > TRIES && !tv) return this.exit('Lost the connection.');
    this.notice = this.status = tv && !this.joined ? 'Can’t reach the server. Trying again…' : 'Reconnecting…';
    this.hooks.adrift(); this.hooks.changed();
    const here = this.link.mark();
    this.ports.later(() => { if ((this.joined || tv) && here()) this.link.connect(); }, tv ? Math.min(30, this.tries) * 1000 : 1000);
  }
  private exit(error: string) {
    this.link.drop();
    this.joined = this.waiting = false; this.room = null; this.error = error;
    this.hooks.left(); this.hooks.changed();
  }
}
