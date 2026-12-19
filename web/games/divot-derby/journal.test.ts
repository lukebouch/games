import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { divotDerby, type DerbyMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: DerbyMatch) => m.journal()!.trim().split('\n').map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, every shot and where it went, and how it ended', () => {
  const t = testMatch(divotDerby, 2, { ...G.defaults(), course: 3, time: 45, limit: 6 }), m = t.m;
  t.run(4);
  t.leave(2);
  assert.equal(lines(m).at(-1)!.k, 'stopped');
  t.join(2);
  // Everyone putts toward the cup, a bit too hard, whenever their ball is still.
  t.until(() => {
    for (const p of m.players.list) if (m.phase.is('play') && p.life === 'play' && !p.ball.moving) {
      const [cx, cy] = m.course.level.cup;
      t.input(p.id, { a: 'shot', hole: m.hole, strokes: p.strokes, angle: Math.atan2(cy - p.ball.y, cx - p.ball.x) + 0.2, power: 0.5 });
    }
    return false;
  }, 600);
  assert.ok(m.result);
  const all = lines(m), first = all[0], kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.holes.length, first.players.length], [3, 2]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['hole', 'shot', 'at', 'rest', 'card', 'leave', 'join', 'end']) assert.ok(kinds.has(k), k);
  assert.equal(all.filter(l => l.k === 'hole').length, 3);
  // Each stroke on a card is a shot written down, or a splash.
  for (const card of all.filter(l => l.k === 'card')) for (const p of card.players) {
    const from = all.find(l => l.k === 'hole' && l.hole === card.hole)!.t;
    const mine = (k: string) => all.filter(l => l.k === k && l.id === p.id && l.t > from && l.t <= card.t).length;
    assert.equal(mine('shot') + mine('splash'), p.strokes, JSON.stringify(card));
  }
  const end = all.at(-1)!;
  assert.equal(end.k, 'end');
  assert.equal(end.result, m.result);
  assert.deepEqual(end.players.map((p: { total: number }) => p.total), m.players.list.map(p => m.totalOf(p)));
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
