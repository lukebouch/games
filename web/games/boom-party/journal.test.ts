import test from 'node:test';
import assert from 'node:assert/strict';
import { boomParty, type BoomMatch } from './match.ts';
import { isRobot } from '../../kit/robots.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: BoomMatch) =>
  m
    .journal()
    .trim()
    .split('\n')
    .map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, where everyone was, what robots were about and how it ended', () => {
  const t = testMatch(boomParty, 1, { robots: 3, lives: 2 });
  const m = t.m;
  t.run(5);
  t.leave(1);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.until(() => false, 400);
  assert.ok(m.result);
  const all = lines(m);
  const first = all[0];
  const kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.equal(first.players.length, 4);
  assert.equal(first.map.length, first.size[1]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['go', 'at', 'mind', 'drop', 'boom', 'out', 'life', 'leave', 'over', 'end'])
    assert.ok(kinds.has(k), k);
  assert.equal(all.at(-1)!.k, 'end');
  assert.equal(all.at(-1)!.result, m.result);
  // Every kill is down, and a robot's comes with what it was about.
  const outs = all.filter(l => l.k === 'out');
  assert.equal(
    outs.filter(o => o.by !== o.on).length,
    m.players.list.reduce((n, p) => n + p.kills, 0),
  );
  for (const o of outs) {
    if (isRobot(o.on)) assert.ok(o.onMind?.doing, JSON.stringify(o));
  }
  for (const b of all.filter(l => l.k === 'boom')) assert.notEqual(b.by, undefined, JSON.stringify(b));
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
