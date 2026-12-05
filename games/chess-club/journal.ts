// Everything that happens in a match, written down as it goes, to work out afterwards how it went and above all how robots played.
// A line for every move, with the position after it, so any game can be played through again.
import * as C from './chess.ts';
import * as G from './rules.ts';
import { LEVELS } from './bot.ts';
import { Journal, r1, r2 } from '../../kit/match/journal.ts';
import type { Thinker } from './bot.ts';
import type { ChessMatch } from './match.ts';

const LEGEND = {
  about: 'One Chess Club match. Seats are numbered from 0: seat = board * 2 + side, side 0 is white and 1 black. In Bughouse boards 2t and 2t+1 make table t, and team 0 is white on even boards and black on odd ones; in Chess each board is its own table. Squares are named as usual, a1 to h8. Clocks and times are seconds. Scores are hundredths of a pawn, for the side moving. id 0 is a robot.',
  match: 'This line: the game, clock, robots\' level, the tables, and who sits where.',
  move: 'A move: who made it (id, and name), as SAN and as from-to (or piece@square for a drop), what it took, the seconds it took to make, both clocks after it ([white, black]), the position after it as FEN, and in Bughouse both sides\' pockets ([white, black], uppercase). A robot\'s move has robot: how deep it looked, how many positions, how good it thought the move (score), whether it was blind (judging moves only by how they leave the board) or hasty (looking only one move ahead) this turn, how long it meant to take (planned), and how long it held back on purpose (held).',
  rethink: 'Bughouse: a robot started its move over, because pieces arrived in a pocket (pieces) or its partner asked for something (asked). wants is what a capture of each kind (none, pawn, knight, bishop, rook, queen) is now worth to it on top.',
  hold: 'Bughouse: a robot began sitting on its move on purpose, because it was about to be mated (doomed) or its partner asked it to stall (asked).',
  hurry: 'Bughouse: a robot was asked to hurry up, and cut its thinking time.',
  waits: 'Bughouse: a robot has no move until a piece arrives.',
  call: 'Bughouse: someone called to their partner.',
  draw: 'A person offered a draw.',
  over: 'A table is decided: winner is the side (Chess) or team (Bughouse) that won, or -1 for a draw; why is how (mate, time, resign, stalemate, repeat, fifty, material, agreed, or gone when its people all left); board is the one that decided it.',
  sit: 'A person took over a robot\'s empty seat during play.',
  join: 'A person joined or came back.',
  leave: 'A person\'s connection dropped. They may come back.',
  remove: 'A person left for good; a robot takes over their seat, clock and all.',
  end: 'The result, every table\'s ending, and for each seat: who ended up in it, moves made, pieces taken, pieces dropped, clock left and how it went for them.',
};

const square = (s: number) => 'abcdefgh'[s & 7] + (8 - (s >> 3));
const uci = (m: G.Move) => ('drop' in m ? m.drop.toUpperCase() + '@' : square(m.from)) + square(m.to) + ('promo' in m && m.promo ? m.promo : '');
const pocket = (p: number[]) => p.map((n, k) => G.POCKET[k].toUpperCase().repeat(n)).join('');
function fen(pos: C.Position, fifty: number, ply: number) {
  const rows = Array.from({ length: 8 }, (_, r) => pos.squares.slice(r * 8, r * 8 + 8).join('').replace(/\.+/g, e => String(e.length)));
  return `${rows.join('/')} ${'wb'[pos.turn]} ${pos.castle || '-'} ${pos.ep < 0 ? '-' : square(pos.ep)} ${fifty} ${(ply >> 1) + 1}`;
}

type Tally = { moves: number; took: number; dropped: number };

export class Diary {
  private j: Journal;
  private m: ChessMatch;
  private name: (id: number) => string;
  private now: () => number;
  /** When each board's last move was made, and what each seat has done. */
  private since: number[];
  private tally: Tally[];

  /** `now` is the match's clock in seconds. Made as the countdown begins, so play starts COUNTDOWN later. */
  constructor(m: ChessMatch, now: () => number, ticks: () => number, name: (id: number) => string) {
    this.m = m; this.now = now; this.name = name;
    this.since = m.boards.map(() => now() + G.COUNTDOWN);
    this.tally = m.seats.map(() => ({ moves: 0, took: 0, dropped: 0 }));
    const s = m.settings, level = LEVELS[s.robots]?.[m.house ? 'house' : 'chess'];
    this.j = new Journal(LEGEND, ticks, {
      game: m.house ? 'Bughouse' : 'Chess', clock: m.clock, bonus: s.bonus,
      robots: { level: ['Beginner', 'Casual', 'Sharp'][s.robots], ...level },
      tables: m.ends.length, boards: m.boards.length,
      seats: m.seats.map((q, i) => this.who(i, q.id)),
    });
  }

  private who(seat: number, id: number) {
    const board = seat >> 1, side = seat & 1;
    return { seat, board, side: side ? 'black' : 'white', ...(this.m.house && { team: G.teamOf(board, side as G.Side) }), id, name: id ? this.name(id) : 'robot' };
  }
  private clocks(board: number) { return this.m.clock ? [r1(this.m.seats[board * 2].left), r1(this.m.seats[board * 2 + 1].left)] : undefined; }

  /** Just after a move on board `i`, by seat `at`. `bot` is the robot's turn that made it, if it was one. */
  move(i: number, at: number, m: G.Move, bot: { thinker: Thinker | null; due: number; held: number } | null) {
    const b = this.m.boards[i], seat = this.m.seats[at], tally = this.tally[at], now = this.now();
    tally.moves++;
    if (b.last.took) tally.took++;
    if ('drop' in m) tally.dropped++;
    this.j.write('move', {
      board: i, seat: at, id: seat.id, ...(seat.id && { name: this.name(seat.id) }), ply: b.ply, san: b.last.san, move: uci(m),
      ...(b.last.took && { took: b.last.took }), spent: r2(now - this.since[i]), clocks: this.clocks(i),
      fen: fen(b.pos, b.fifty, b.ply), ...(this.m.house && { pockets: [pocket(this.m.seats[i * 2].pocket), pocket(this.m.seats[i * 2 + 1].pocket)] }),
      ...(!seat.id && bot?.thinker && { robot: { ...bot.thinker.facts(), planned: r2(bot.due), held: r2(bot.held) } }),
    });
    this.since[i] = now;
  }
  rethink(seat: number, why: 'pieces' | 'asked', wants: number[]) { this.j.write('rethink', { seat, why, ...(wants.some(Boolean) && { wants }) }); }
  hold(seat: number, why: 'doomed' | 'asked', score: number) { this.j.write('hold', { seat, why, score, clocks: this.clocks(seat >> 1) }); }
  hurry(seat: number) { this.j.write('hurry', { seat }); }
  waits(seat: number) { this.j.write('waits', { seat }); }
  call(seat: number, call: number) { const id = this.m.seats[seat].id; this.j.write('call', { seat, id, ...(id && { name: this.name(id) }), call: G.CALLS[call] }); }
  draw(seat: number) { this.j.write('draw', { seat, id: this.m.seats[seat].id }); }
  over(table: number, e: G.TableEnd, text: string) { this.j.write('over', { table, ...e, ply: this.m.boards[e.board]?.ply, clocks: this.clocks(e.board), text }); }
  /** Someone came, went or sat down. `seat` is theirs, or -1. */
  note(k: 'join' | 'leave' | 'remove' | 'sit', id: number, seat: number) { this.j.write(k, { id, name: this.name(id), ...(seat >= 0 && { seat }) }); }

  end(result: string) {
    const { m } = this;
    this.j.end({
      result, ends: m.ends,
      seats: m.seats.map((s, i) => {
        const e = m.ends[G.tableOf(i >> 1, m.settings.mode)], mine = m.house ? G.teamOf(i >> 1, (i & 1) as G.Side) : i & 1;
        const how = !e || e.why === 'gone' ? 'unfinished' : e.winner < 0 ? 'drew' : e.winner === mine ? 'won' : 'lost';
        return { ...this.who(i, s.id), ...this.tally[i], ...(m.clock && { left: r1(s.left) }), how };
      }),
    });
  }
  text() { return this.j.text(); }
}
