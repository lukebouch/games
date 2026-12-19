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
  /** What player `me` is sent of one view, small enough for a Playdate to read 30 times a second. `t` is added. */
  frame(view: View, own: Own, me: number, settings: Settings): Record<string, unknown>;
  /** The game's input for one tick of what is held, without its `seq`. The room still checks it as it would a browser's. */
  input(held: Held): Record<string, unknown>;
};

/** What a Playdate says. Its controls (`i`) count the ticks they stand for, `n`, as it draws half as often as the server ticks. */
export type PlaydateMsg =
  | { t: 'join'; name: string; code: string; token: string }
  | { t: 'start' } // host: choose its game if another is chosen, then start or rematch
  | { t: 'setup' } // host: end the match, or leave the result, back to the lobby
  | { t: 'leave' }
  | { t: 'i'; n: number; dx: number; dy: number; a: boolean; b: boolean; c: number | null };
/** What a Playdate is told. `ok` is whether the room's game can be played on one. Players are [id, name, color, connected]. */
export type ToPlaydate =
  | { t: 'joined'; id: number; code: string; token: string }
  | { t: 'room'; code: string; phase: RoomView['phase']; game: string; name: string; ok: boolean; host: boolean; result: string | null; seated: boolean; players: [number, string, number, boolean][] }
  | ({ t: 'f' } & Record<string, unknown>)
  | { t: 'error'; text: string };

/** The most ticks one control may stand for: a Playdate that stalls longer than that loses the rest, rather than catch up all at once. */
export const MOST_TICKS = 4;
const word = raw.transform(v => (typeof v === 'string' ? v : ''));
const READ = new Map<unknown, (m: unknown) => unknown>([
  ['join', message({ t: z.literal('join'), name: word, code: word, token: word })],
  ['start', message({ t: z.literal('start') })],
  ['setup', message({ t: z.literal('setup') })],
  ['leave', message({ t: z.literal('leave') })],
  ['i', message({
    t: z.literal('i'), n: raw.transform(v => (Number.isInteger(v) ? Math.max(1, Math.min(MOST_TICKS, v as number)) : 1)),
    dx: step, dy: step, a: flag, b: flag, c: raw.transform(v => (typeof v === 'number' && Number.isFinite(v) ? ((v % 360) + 360) % 360 : null)),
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
  constructor(games: ServerGame[], game: string, server: (s: string) => void, playdate: (s: string) => void) {
    this.games = games; this.game = game; this.server = server; this.playdate = playdate;
    this.views = new Views(() => this.say({ t: 'resync' }));
  }
  private say(m: ClientMsg) { this.server(JSON.stringify(m)); }
  private tell(m: ToPlaydate) { this.playdate(JSON.stringify(m)); }
  private half(id: string) { return this.games.find(g => g.info.id === id)?.playdate; }

  /** What the Playdate sent. */
  fromPlaydate(text: string) {
    const m = readPlaydate(text), room = this.room;
    if (!m) return;
    if (m.t === 'join') return this.say({ t: 'join', name: m.name, code: m.code, token: m.token });
    if (m.t === 'leave') return this.say({ t: 'leave' });
    if (m.t === 'setup') return this.say({ t: 'setup' });
    if (m.t === 'start') {
      if (!room || room.phase === 'match') return;
      if (room.game !== this.game) this.say({ t: 'pick', game: this.game });
      return this.say({ t: 'start' });
    }
    // One for each tick it stands for, each as the room would take a browser's.
    const half = room?.phase === 'match' ? this.half(room.game) : undefined;
    if (!room || !half || !room.seated?.includes(this.me)) return;
    const data = half.input({ dx: m.dx, dy: m.dy, a: m.a, b: m.b, crank: m.c });
    for (let k = 0; k < m.n; k++) this.say({ t: 'input', match: room.matches, data: { seq: ++this.seq, ...data } });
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
    const seen = this.views.take(m), room = this.room, game = room ? this.games.find(g => g.info.id === room.game) : undefined;
    if (!seen || !room || !game?.playdate || room.phase === 'pick' || room.phase === 'setup') return;
    const view = game.wire ? game.wire.unpack(seen.view) : seen.view;
    this.tell({ ...game.playdate.frame(view, seen.own, this.me, room.settings), t: 'f' });
  }

  /** Told again only when something it shows changed, not the music and the clock, which change all the time. */
  private roomChanged(room: RoomView) {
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
