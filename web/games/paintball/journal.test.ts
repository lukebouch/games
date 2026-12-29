import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { paintball, type PaintballMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: PaintballMatch) =>
  m
    .journal()!
    .trim()
    .split('\n')
    .map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, where everyone was, what robots were about and how it ended', () => {
  // Robots learn a map against the clock, which here stands still, so they learn it straight away.
  Object.defineProperty(performance, 'now', { value: () => 0, configurable: true, writable: true });
  try {
    const t = testMatch(paintball, 1, { ...G.defaults(), map: 0, mode: G.ELIMINATION, minutes: 3 });
    const m = t.m as PaintballMatch;
    t.run(5);
    t.m.leave(1);
    const early = lines(m);
    assert.equal(early.at(-1)!.k, 'stopped');
    t.until(() => false, 400);
    assert.ok(m.result);
    const all = lines(m);
    const first = all[0];
    const kinds = new Set(all.map(l => l.k));
    assert.equal(first.k, 'match');
    assert.deepEqual([first.map, first.mode, first.players.length], ['Old Town', 'Elimination', m.players.length]);
    for (const k of kinds) assert.ok(k in first.legend, k);
    for (const k of ['back', 'mind', 'at', 'leave', 'out', 'end']) assert.ok(kinds.has(k), k);
    assert.equal(all.at(-1)!.k, 'end');
    assert.equal(all.at(-1)!.result, m.result);
    // A robot's first thoughts come with who it is.
    const robot = m.players.find(p => p.bot)!;
    const mind = all.find(l => l.k === 'mind' && l.id === robot.id)!;
    assert.ok(mind.temper.style && mind.skill);
    const outs = all.filter(l => l.k === 'out' && l.by !== l.on);
    assert.equal(
      outs.length,
      m.players.reduce((n, p) => n + p.splats, 0),
    );
    for (const o of outs) assert.ok(o.with && o.far >= 0 && o.onMind, JSON.stringify(o));
    assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
  } finally {
    delete (performance as { now?: unknown }).now;
  }
});

test('round results record the attacking side and exclude the break and countdown', () => {
  const t = testMatch(paintball, 2, { map: -1, mode: G.ATTACK_DEFEND, fill: 0 });
  const m = t.m as PaintballMatch;
  t.run(2 * (G.COUNTDOWN + G.ROUND_SECONDS) + G.ROUND_BREAK);
  const log = lines(m);
  assert.equal(log[0].roundSeconds, G.ROUND_SECONDS);
  assert.deepEqual(
    log.filter(l => l.k === 'round').map(l => [l.number, l.attack, l.winner, l.reason, l.seconds, l.score]),
    [
      [1, G.RED, G.BLUE, 'time', G.ROUND_SECONDS, [0, 1]],
      [2, G.BLUE, G.RED, 'time', G.ROUND_SECONDS, [1, 1]],
    ],
  );
});
