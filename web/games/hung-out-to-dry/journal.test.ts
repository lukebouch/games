import test from 'node:test';
import assert from 'node:assert/strict';
import { hungOutToDry, type HungOutToDryMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

/** What this looks at in a line. Which of it a line has depends on its kind, `k`. */
type Line = {
  t: number;
  k: string;
  id: number;
  n: number;
  skill: number;
  mode: string;
  minutes: number;
  legend: Record<string, string>;
  players: { id: number; score: number }[];
  result: unknown;
  teams: unknown;
};
const lines = (m: HungOutToDryMatch) =>
  m
    .journal()!
    .trim()
    .split('\n')
    .map(l => JSON.parse(l) as Line);

test('a match’s journal says what each line means, who flew, where everyone was, what robots were after and how it ended', () => {
  const t = testMatch(hungOutToDry, 2, { mode: 1, robots: 3, skill: 2, minutes: 2 }, { seed: 3 });
  const m = t.m;
  t.run(5);
  t.leave(1);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.until(() => false, 200);
  assert.ok(m.result);
  const all = lines(m);
  const first = all[0];
  const kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.mode, first.minutes, first.players.length], ['Two teams', 2, m.seats.list.length]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['phase', 'at', 'mind', 'take', 'bank', 'hoop', 'leave', 'end']) assert.ok(kinds.has(k), k);
  const end = all.at(-1)!;
  assert.equal(end.k, 'end');
  assert.equal(end.result, m.result);
  assert.deepEqual(end.teams, m.won);
  for (const p of end.players) assert.equal(p.score, m.seats.find(p.id)!.score);
  // Whoever has left is flown by a robot, which says what it is after.
  assert.ok(all.some(l => l.k === 'mind' && l.id === 1));
  const robot = m.seats.robots[0];
  const mind = all.find(l => l.k === 'mind' && l.id === robot.id)!;
  assert.equal(mind.skill, 2);
  assert.equal(
    all.filter(l => l.k === 'bank').reduce((n, l) => n + l.n, 0),
    m.tally.delivered,
  );
  assert.equal(all.filter(l => l.k === 'cut').length, m.tally.wing + m.tally.pin);
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
