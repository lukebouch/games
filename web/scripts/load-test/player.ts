// One made-up player: the page's own Session over a real WebSocket, with a script in place of a screen and hands.
import WebSocket from 'ws';
import { TICK, type RoomView } from '../../shared/protocol.ts';
import type { ServerGame } from '../../shared/server/match.ts';
import { Session } from '../../shared/client/session.ts';
import type { Socket } from '../../shared/client/connection.ts';
import type { Script } from '../bytes/client.ts';
import { Histogram, type Buckets } from './histogram.ts';
import { scriptFor, seqOf, shotsIn } from './plans.ts';

/** What one player cost and did while it was measured. Bytes are message payloads. */
export type Usage = {
  room: number;
  seconds: number;
  playing: number;
  down: number;
  up: number;
  views: number;
  inputs: number;
  shots: number;
  moved: number;
};
/** What a worker's players went through between them. */
export class Tally {
  measuring = false;
  /**
   * Asking the server something and hearing back, a control sent to the view that says it was run, between views, and
   * connecting to being let in.
   */
  readonly sync = new Histogram();
  readonly ack = new Histogram();
  readonly gap = new Histogram();
  readonly join = new Histogram();
  readonly errors: Record<string, number> = {};
  readonly usage: Usage[] = [];
  drops = 0;
  returns = 0;
  leavers = 0;
  matches = 0;
  /** Trouble counts from the start: rooms that never got going matter as much. */
  error(text: string) {
    this.errors[text] = (this.errors[text] ?? 0) + 1;
  }
  take(times: Histogram, ms: number) {
    if (this.measuring) times.add(ms);
  }
  get times() {
    return {
      sync: this.sync.buckets,
      ack: this.ack.buckets,
      gap: this.gap.buckets,
      join: this.join.buckets,
    } satisfies Record<string, Buckets>;
  }
}

/**
 * How many controls sent are remembered, to time the answers. The server never lets more than a second's worth wait.
 */
const KEPT = 512;
/** Further than this between two views, in the game's own units, is a new life and not a step. */
const JUMP = 3;
/** Stands in for a connection that can't be made. */
function nowhere(): Socket {
  const s: Socket = {
    readyState: 3,
    extensions: '',
    send() {},
    close() {},
    onopen: null,
    onmessage: null,
    onclose: null,
  };
  queueMicrotask(() => s.onclose?.({ code: 1006 }));
  return s;
}
const now = () => performance.now();

export type Seat = {
  url: string;
  address: string;
  name: string;
  room: number;
  game: ServerGame;
  tally: Tally;
  random: () => number;
};
export class Player {
  readonly session: Session;
  view: any = null;
  own: any = null;
  /** Every tick is its own, so that a room's players don't all speak at the same instant. */
  owed: number;
  private seat: Seat;
  private script: Script | null = null;
  private send: ((data: unknown) => void) | null = null;
  private use: Usage;
  private from: number | null = null;
  private seen = 0;
  private acked = 0;
  private last = 0;
  private sent = new Float64Array(KEPT);
  private ws: WebSocket | null = null;
  private opened = 0;
  /** Off the network until then. */
  private away = 0;
  private dropped = false;
  private refused = false;
  private done = false;
  private timers = new Set<NodeJS.Timeout>();

  constructor(seat: Seat) {
    this.seat = seat;
    this.owed = seat.random() * TICK;
    this.use = { room: seat.room, seconds: 0, playing: 0, down: 0, up: 0, views: 0, inputs: 0, shots: 0, moved: 0 };
    let token = '';
    const { tally } = seat;
    this.session = new Session(
      {
        open: small => this.open(small),
        now: () => now() / 1000,
        later: (run, ms) => {
          const t = setTimeout(() => {
            this.timers.delete(t);
            if (!this.done) run();
          }, ms);
          this.timers.add(t);
        },
        tokens: {
          get: () => token,
          set: (_code, t) => {
            token = t;
          },
        },
        tv: { key: () => '', get: () => '', set: () => {} },
        roomSettings: () => ({}),
        lasting: () => true,
        clock: { reset: () => {}, sample: at => tally.take(tally.sync, now() - at * 1000) },
      },
      {
        changed: () => {
          const { error, joined } = this.session;
          if (error && !joined && !this.done && !this.refused) {
            this.refused = true;
            tally.error(error);
          }
        },
        entered: again => {
          tally.take(tally.join, now() - this.opened);
          if (again && tally.measuring) tally.returns++;
          this.dropped = false;
          this.fresh();
        },
        room: (is, was) => {
          if (is.matches !== was?.matches || is.phase !== was.phase) this.fresh();
        },
        view: (view, own) => this.look(view, own),
        news: () => {},
        call: () => {},
        unlocked: () => {},
        nocall: () => {},
        signal: () => {},
        help: () => {},
        tune: () => {},
        adrift: () => {
          if (!this.dropped) {
            this.dropped = true;
            tally.error('Connection lost');
          }
          this.fresh();
        },
        left: () => this.fresh(),
      },
    );
  }

  get room(): RoomView | null {
    return this.session.room;
  }
  /** In the room now, and not merely remembered by it. */
  get here() {
    return this.session.joined && this.session.connected;
  }

  private open(small: boolean): Socket {
    if (now() < this.away) return nowhere();
    // Each is a visitor of its own to the server, whose limits are for one home. Only the test's own server believes
    // it.
    const ws = new WebSocket(this.seat.url + (small ? '?small' : ''), {
      headers: { 'x-forwarded-for': this.seat.address },
    });
    if (!small) this.ws = ws;
    const { use } = this;
    this.opened = now();
    ws.on('error', () => {}); // a close follows
    ws.on('message', (data: Buffer) => {
      this.ws = ws; // a small one only once it is what they are on
      if (this.from !== null) use.down += data.length;
    });
    const send = ws.send.bind(ws);
    ws.send = ((data: string) => {
      if (this.from !== null) use.up += Buffer.byteLength(data);
      send(data);
    }) as typeof ws.send;
    return ws as Socket;
  }
  /** The next view is the first of its kind: another match, or another connection. */
  private fresh() {
    this.script = null;
    this.send = null;
    this.view = this.own = null;
    this.seen = this.acked = this.last = 0;
  }

  private look(sent: unknown, own: unknown) {
    const { seat, use } = this;
    const { tally } = seat;
    const at = now();
    const view = seat.game.wire ? seat.game.wire.unpack(sent) : (sent as any);
    const was = this.own?.me;
    const me = (own as any)?.me;
    if (this.seen) tally.take(tally.gap, at - this.seen);
    if (this.from !== null) {
      use.views++;
      if (this.seen) use.playing += (at - this.seen) / 1000;
      use.shots += shotsIn(seat.game.info.id, view, this.session.id);
      if (was && me) {
        const far = Math.hypot(me.x - was.x, (me.y ?? 0) - (was.y ?? 0), (me.z ?? 0) - (was.z ?? 0));
        if (far < JUMP) use.moved += far;
      }
    }
    this.seen = at;
    this.view = view;
    this.own = own;
    const ack = (own as any)?.ack;
    if (ack > this.acked && ack <= this.last && this.last - ack < KEPT) {
      tally.take(tally.ack, at - this.sent[ack % KEPT]);
      this.acked = ack;
    }
    this.script ??= scriptFor(seat.game.info.id, seat.random);
    this.script.view?.(this.page, view, own);
  }
  private get page() {
    return { view: this.view, own: this.own, id: this.session.id };
  }

  /** One TICK of the page's own loop. */
  tick() {
    if (!this.script || !this.here || this.room?.phase !== 'match') return;
    const said = this.script.tick?.(this.page);
    if (said?.t !== 'input') return;
    this.send ??= this.session.sender();
    this.send(said.data);
    if (this.from !== null) this.use.inputs++;
    const seq = seqOf(said.data);
    if (seq !== null) {
      this.last = seq;
      this.sent[seq % KEPT] = now();
    }
  }

  enter(code: string) {
    this.session.enter({ code, spectating: false, name: this.seat.name });
  }
  /** From here on what it uses is counted. */
  measure() {
    this.from ??= now();
  }
  /** Adds what it used to the tally, once. */
  settle() {
    if (this.from === null) return;
    this.use.seconds = (now() - this.from) / 1000;
    this.from = null;
    this.seat.tally.usage.push(this.use);
  }
  /** Its network goes for a while, without a word to the server. */
  drop(seconds: number) {
    if (!this.here) return false;
    this.away = now() + seconds * 1000;
    this.dropped = true;
    this.ws!.terminate();
    return true;
  }
  /** For good. */
  leave() {
    this.settle();
    this.done = true;
    if (this.here) this.session.leave();
    else this.ws?.terminate();
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
  }
}
