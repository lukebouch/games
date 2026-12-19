// A Playdate's way into the rooms, at /playdate. It can't run a game's own screen, and reading the views as they travel would
// be too much for it, so the server makes each view whole, keeps only what the game draws on a Playdate, and turns its
// buttons into the game's own input. To the room it is a player like any other. Only games with a Playdate half can be
// played on one: in any other, its seat sits idle.
import { z } from 'zod';
import { Views } from '../client/views.ts';
import { type ClientMsg, type RoomView, type ServerMsg, type Settings } from '../protocol.ts';
import { flag, message, raw, step } from '../../kit/validate.ts';
import type { ServerGame } from './match.ts';

/** What the Playdate holds: the D-pad, A, B, and the crank's angle in degrees clockwise from up, or null while it is folded away. */
export type Held = { dx: number; dy: number; a: boolean; b: boolean; crank: number | null };
/** How a game plays on a Playdate. */
export type PlaydateHalf<View = any, Own = any> = {
  /** Whether the next view can replace this one without losing anything like a blast or map change. */
  canSkip(view: View): boolean;
  /** What player `me` is sent of one view. `t` is added. */
  frame(view: View, own: Own, me: number, settings: Settings): Record<string, unknown>;
  /** The game's input for one tick of what is held, without its `seq`. The room still checks it as it would a browser's. */
  input(held: Held): Record<string, unknown>;
};

/**
 * What a Playdate says. Its controls (`i`) come only when they change, and every half second besides to show they still
 * hold: sending them every frame is more than its Wi-Fi keeps up with. The server holds them down for it, tick by tick.
 */
export type PlaydateMsg =
  | { t: 'join'; name: string; code: string; token: string; back?: boolean }
  | { t: 'start' } // host: choose its game if another is chosen, then start or rematch
  | { t: 'setup' } // host: end the match, or leave the result, back to the lobby
  | { t: 'leave' }
  | { t: 'i'; dx: number; dy: number; a: boolean; b: boolean; c: number | null };
/** What a Playdate is told. `ok` is whether the room's game can be played on one. Players are [id, name, color, connected]. */
export type ToPlaydate =
  | { t: 'joined'; id: number; code: string; token: string }
  | { t: 'room'; code: string; phase: RoomView['phase']; game: string; name: string; ok: boolean; host: boolean; result: string | null; seated: boolean; players: [number, string, number, boolean][] }
  | ({ t: 'f' } & Record<string, unknown>)
  | { t: 'error'; text: string };

/** Seconds without word from a Playdate after which it lets go of everything, as it may have lost its connection. */
export const LET_GO = 1.5;
const word = raw.transform(v => (typeof v === 'string' ? v : ''));
const READ = new Map<unknown, (m: unknown) => unknown>([
  ['join', message({ t: z.literal('join'), name: word, code: word, token: word, back: flag })],
  ['start', message({ t: z.literal('start') })],
  ['setup', message({ t: z.literal('setup') })],
  ['leave', message({ t: z.literal('leave') })],
  ['i', message({
    t: z.literal('i'), dx: step, dy: step, a: flag, b: flag, c: raw.transform(v => (typeof v === 'number' && Number.isFinite(v) ? ((v % 360) + 360) % 360 : null)),
  })],
]);
/** Null for anything that isn't one. */
export function readPlaydate(data: string): PlaydateMsg | null {
  let m: unknown;
  try { m = JSON.parse(data); } catch { return null; }
  return (READ.get((m as { t?: unknown } | null)?.t)?.(m) as PlaydateMsg | null) ?? null;
}

/**
 * One Playdate's connection, between it and the server's own handling of a browser. `server` is handed what a browser would
 * have said; `playdate` is handed what to send it. `game` is the one it plays, which its host's Start chooses.
 */
export class PlaydateLink {
  private games: ServerGame[];
  private game: string;
  private server: (s: string) => void;
  private playdate: (s: string) => void;
  private views: Views;
  private me = 0;
  private code = '';
  private room: RoomView | null = null;
  private told = '';
  private seq = 0;
  private skip = 0;
  /** What it holds, when it last said, and what it pressed since the last tick even if already let go, so a quick tap counts. */
  private held: Held = { dx: 0, dy: 0, a: false, b: false, crank: null };
  private heard = 0;
  private tapped = { a: false, b: false };
  private now: () => number;
  constructor(games: ServerGame[], game: string, server: (s: string) => void, playdate: (s: string) => void, now = () => performance.now() / 1000) {
    this.games = games; this.game = game; this.server = server; this.playdate = playdate; this.now = now;
    this.views = new Views(() => this.say({ t: 'resync' }));
  }
  private say(m: ClientMsg) { this.server(JSON.stringify(m)); }
  private tell(m: ToPlaydate) { this.playdate(JSON.stringify(m)); }
  private half(id: string) { return this.games.find(g => g.info.id === id)?.playdate; }

  /** What the Playdate sent. */
  fromPlaydate(text: string) {
    const m = readPlaydate(text), room = this.room;
    if (!m) return;
    if (m.t === 'join') return this.say(m);
    if (m.t === 'leave') return this.say({ t: 'leave' });
    if (m.t === 'setup') return this.say({ t: 'setup' });
    if (m.t === 'start') {
      if (!room || room.phase === 'match') return;
      if (room.game !== this.game) this.say({ t: 'pick', game: this.game });
      return this.say({ t: 'start' });
    }
    this.held = { dx: m.dx, dy: m.dy, a: m.a, b: m.b, crank: m.c };
    this.heard = this.now();
    if (m.a) this.tapped.a = true;
    if (m.b) this.tapped.b = true;
  }

  /** What it holds, for `ticks` ticks, each as the room would take a browser's. Called as each view goes, which is every 2 ticks. */
  private hold(ticks: number) {
    const room = this.room, half = room?.phase === 'match' ? this.half(room.game) : undefined;
    if (!room || !half || !room.seated?.includes(this.me)) return;
    if (this.now() - this.heard > LET_GO) this.held = { dx: 0, dy: 0, a: false, b: false, crank: this.held.crank };
    for (let k = 0; k < ticks; k++) {
      const h = { ...this.held, a: this.held.a || this.tapped.a, b: this.held.b || this.tapped.b };
      this.tapped = { a: false, b: false };
      this.say({ t: 'input', match: room.matches, data: { seq: ++this.seq, ...half.input(h) } });
    }
  }

  /** What the server would have sent a browser. */
  toPlaydate(s: string) {
    const m = JSON.parse(s) as ServerMsg;
    if (m.t === 'joined') {
      this.me = m.id; this.code = m.code; this.told = '';
      return this.tell({ t: 'joined', id: m.id, code: m.code, token: m.token });
    }
    if (m.t === 'error') return this.tell({ t: 'error', text: m.text });
    if (m.t === 'room') return this.roomChanged(m.room);
    if (m.t !== 'view' && m.t !== 'v') return; // calls, the clock and TVs are for browsers
    this.hold(2); // a view goes every 2 ticks, so this keeps time with the match
    const seen = this.views.take(m), room = this.room, game = room ? this.games.find(g => g.info.id === room.game) : undefined;
    if (!seen || !room || !game?.playdate || room.phase === 'pick' || room.phase === 'setup') return;
    const view = game.wire ? game.wire.unpack(seen.view) : seen.view;
    // Apply every delta and drive at 60 Hz, but send routine updates at 10 Hz to ease the device's receive load.
    if (this.skip && game.playdate.canSkip(view)) { this.skip--; return; }
    this.skip = 2;
    this.tell({ ...game.playdate.frame(view, seen.own, this.me, room.settings), t: 'f' });
  }

  /** Told again only when something it shows changed, not the music and the clock, which change all the time. */
  private roomChanged(room: RoomView) {
    if (room.matches !== this.room?.matches || room.phase !== this.room?.phase) this.skip = 0;
    if (room.matches !== this.room?.matches) this.views.forget();
    this.room = room;
    const game = this.games.find(g => g.info.id === room.game);
    const told: ToPlaydate = {
      t: 'room', code: this.code, phase: room.phase, game: room.game, name: game?.info.name ?? '', ok: !!game?.playdate, host: room.host === this.me,
      result: room.result, seated: !!room.seated?.includes(this.me), players: room.players.map(p => [p.id, p.name, p.color, p.connected]),
    };
    const text = JSON.stringify(told);
    if (text !== this.told) { this.told = text; this.playdate(text); }
  }
}
