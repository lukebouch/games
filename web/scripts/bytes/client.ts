// A browser without a page: it reads what the server sends through the real wire code, counts it, and says what a
// browser would say back.
import { Views, type ViewMsg } from '../../shared/client/views.ts';
import { receive, write } from '../../shared/client/wire.ts';
import { TICK, type ClientMsg, type RoomView, type Wire } from '../../shared/protocol.ts';
import { deflater, utf8 } from './wire.ts';

export type Kind = 'view' | 'room' | 'other';
/** Bytes and deflated bytes of every message of one kind, in order. */
export type Tally = { raw: number[]; deflated: number[] };
/** As much of a browser as a script looks at. The load test (scripts/load-test) has one of its own. */
export type Page = { readonly view: any; readonly own: any; readonly id: number };
/** What a browser does each tick and with each message. Null says nothing. */
export type Script = {
  /** Called every TICK, as a page's own loop runs. */
  tick?(c: Page): ClientMsg | null;
  /**
   * False when what `tick` says is only counted, not given to the room: someone a robot plays for still has a browser
   * sending.
   */
  deliver?: false;
  /** Also only counted: what a player would send that this one doesn't. */
  fixture?(c: Page): ClientMsg | null;
  /** Called with each view, after the client has it, made whole. */
  view?(c: Page, view: any, own: any): void;
};

export class Headless {
  view: any = null;
  own: any = null;
  room: RoomView | null = null;
  /** As the server said on joining. */
  id = 0;
  /** Down, by kind. */
  readonly down: Record<Kind, Tally> = { view: tally(), room: tally(), other: tally() };
  /** Up: what was sent, and its bytes as written to the socket. */
  readonly said: ClientMsg[] = [];
  readonly up: number[] = [];
  /** Off once the measured part is over. Messages still arrive, but go uncounted. */
  counting = true;
  /** Bytes of everything up to and including the first view, raw and deflated, and of that view alone. */
  first: { raw: number; deflated: number; view: number; viewDeflated: number } | null = null;
  ticks = 0;
  private deflate = deflater();
  private before = { raw: 0, deflated: 0 };
  /** As session.ts makes views whole, asking for everything when out of step. */
  private views = new Views(() => this.send({ t: 'resync' }));
  private script: Script;
  /** Where what this browser says goes: the room, or nowhere for someone who only watches. */
  private out: (m: ClientMsg) => void;
  /** The game's, if its views travel in another shape: the script is handed them unpacked, as a page's game is. */
  private wire: Wire | undefined;
  constructor(script: Script = {}, out: (m: ClientMsg) => void = () => {}, wire?: Wire) {
    this.script = script;
    this.out = out;
    this.wire = wire;
  }

  /**
   * The one place a message from the server arrives. Anything a browser would answer with (a resync, when out of step)
   * is
   * sent from in here, so it is counted with the rest of what goes up. Both kinds of view message count as views.
   */
  got(s: string) {
    const raw = utf8(s);
    const deflated = this.deflate(s);
    let kind = 'other' as Kind;
    let whole = false;
    const view = (m: ViewMsg) => {
      kind = 'view';
      const seen = this.views.take(m);
      if (seen) {
        this.view = this.wire ? this.wire.unpack(seen.view) : seen.view;
        this.own = seen.own;
        whole = true;
      }
    };
    receive(s, {
      view,
      v: view,
      room: m => {
        kind = 'room';
        this.room = m.room;
      },
      sync: () => {},
      joined: m => {
        this.id = m.id;
        this.views.forget();
      },
      watching: () => this.views.forget(),
      waiting: () => this.views.forget(),
      tv: () => this.views.forget(),
      cast: () => {},
      call: () => {},
      nocall: () => {},
      signal: () => {},
      error: () => {},
      help: () => {},
      unlocked: () => {},
      tune: () => {},
    });
    const t = this.down[kind];
    if (this.counting) {
      t.raw.push(raw);
      t.deflated.push(deflated);
    }
    if (!this.first) {
      if (kind === 'view') {
        this.first = {
          raw: this.before.raw + raw,
          deflated: this.before.deflated + deflated,
          view: raw,
          viewDeflated: deflated,
        };
      } else {
        this.before.raw += raw;
        this.before.deflated += deflated;
      }
    }
    if (whole) this.script.view?.(this, this.view, this.own);
  }
  /** One TICK of the page's own loop. */
  tick() {
    // As session.ts: eight quick syncs on entering, then main.tsx's one every two seconds.
    if (this.ticks < 8 * 7 ? this.ticks % 7 === 0 : this.ticks % 120 === 0)
      this.send({ t: 'sync', at: Math.round(this.ticks * TICK * 1e4) / 10 + 1234.5 });
    this.ticks++;
    const m = this.script.tick?.(this);
    const f = this.script.fixture?.(this);
    if (m) this.send(m, this.script.deliver !== false);
    if (f) this.send(f, false);
  }
  send(m: ClientMsg, deliver = true) {
    if (this.counting) {
      this.said.push(m);
      this.up.push(utf8(write(m)));
    }
    if (deliver || m.t === 'sync') this.out(m);
  }
}
const tally = (): Tally => ({ raw: [], deflated: [] });
