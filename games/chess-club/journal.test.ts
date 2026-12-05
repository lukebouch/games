import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from './chess.ts';
import * as G from './rules.ts';
import { chessClub, type ChessMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

type Line = { t: number; k: string } & Record<string, any>;
const lines = (m: ChessMatch) => m.journal()!.trim().split('\n').map(l => JSON.parse(l) as Line);
function checked(m: ChessMatch) {
  const all = lines(m), first = all[0];
  assert.equal(first.k, 'match');
  for (const k of new Set(all.map(l => l.k))) assert.ok(k in first.legend, k);
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
  return all;
}

test('a Bughouse match between robots is written down move by move, with what each robot thought, and how it ended', () => {
  // Robots think against the clock, which here stands still, so each finishes its thinking at once.
  Object.defineProperty(performance, 'now', { value: () => 0, configurable: true, writable: true });
  try {
    const t = testMatch(chessClub, 1, { mode: G.BUGHOUSE, minutes: 1, robots: 1 });
    const m = t.m;
    assert.equal(m.journal(), null);
    t.input(1, { a: 'sit', seat: -1 }); t.input(1, { a: 'ready' }); t.tick();
    t.run(G.COUNTDOWN + 5);
    t.m.leave(1);
    assert.equal(lines(m).at(-1)!.k, 'stopped');
    t.until(() => false, 400);
    assert.ok(m.result);
    const all = checked(m), first = all[0], kinds = new Set(all.map(l => l.k));
    assert.deepEqual([first.game, first.seats.length, first.seats[0].name], ['Bughouse', 4, 'robot']);
    for (const k of ['move', 'leave', 'over', 'end']) assert.ok(kinds.has(k), k);
    const end = all.at(-1)!;
    assert.equal(end.k, 'end'); assert.equal(end.result, m.result);
    const moves = all.filter(l => l.k === 'move');
    assert.equal(end.seats.reduce((n: number, s: { moves: number }) => n + s.moves, 0), moves.length);
    for (const l of moves) {
      assert.ok(l.robot && l.robot.depth >= 0 && l.robot.nodes >= 0 && l.spent >= 0, JSON.stringify(l));
      assert.equal(l.pockets.length, 2);
      assert.equal(C.fromFen(l.fen).squares.length, 64);
    }
    // The position is there to play through.
    const last = moves.filter(l => l.board === 0).at(-1)!;
    assert.equal(C.fromFen(last.fen).squares.join(''), m.boards[0].pos.squares.join(''));
  } finally { delete (performance as { now?: unknown }).now; }
});

test('a person’s moves, draw offers and resignation are written down', () => {
  const t = testMatch(chessClub, 1, { mode: G.CHESS, minutes: 5 });
  const m = t.m, at = m.seats.findIndex(s => s.id === 1);
  t.input(1, { a: 'ready' }); t.tick(); t.run(G.COUNTDOWN + 0.05);
  const board = at >> 1;
  if ((at & 1) === 1) t.until(() => m.boards[board].ply === 1, 30);
  const e2 = m.boards[board].pos.turn ? { from: 12, to: 28 } : { from: 52, to: 36 };
  t.input(1, { a: 'move', board, ply: m.boards[board].ply, move: e2 });
  t.input(1, { a: 'draw' }); t.input(1, { a: 'resign' });
  t.until(() => false, 30);
  const all = checked(m), mine = all.find(l => l.k === 'move' && l.id === 1)!;
  assert.equal(mine.name, 'p1'); assert.ok(!mine.robot); assert.ok(mine.clocks.length === 2);
  assert.ok(all.some(l => l.k === 'draw' && l.id === 1));
  const over = all.find(l => l.k === 'over')!;
  assert.equal(over.why, 'resign');
  assert.equal(all.at(-1)!.result, m.result);
  assert.equal(all.at(-1)!.seats[at].how, 'lost');
});
