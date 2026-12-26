import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from './rules.ts';
import { nightShift, type NightMatch } from './match.ts';
import { robber } from './robber.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: NightMatch) =>
  m
    .journal()
    .trim()
    .split('\n')
    .map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a night’s journal says what each line means, who played, where everyone was, what the night manager was about and how it ended', () => {
  const t = testMatch(nightShift, 3, { ...defaults(), map: 0, time: 120 });
  const m = t.m as NightMatch;
  assert.ok(t.until(() => m.phase.is('play')));
  // Nobody to guard: the night manager does, against simulated raccoons.
  t.leave(m.guard.id);
  const rs = m.thieves.map(q => robber(q.id));
  t.run(2);
  assert.equal(lines(m).at(-1)!.k, 'stopped');
  t.until(() => {
    for (const r of rs) t.lucky(() => r(m));
    return false;
  }, 200);
  assert.ok(m.result);
  const all = lines(m);
  const first = all[0];
  const kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.museum, first.raccoons.length, first.guard.id], [m.museum.name, 2, m.guard.id]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['leave', 'manager', 'mind', 'at', 'grab', 'won', 'end']) assert.ok(kinds.has(k), k);
  const end = all.at(-1)!;
  assert.equal(end.k, 'end');
  assert.equal(end.result, m.result);
  assert.equal(end.delivered, m.delivered);
  assert.deepEqual(
    end.raccoons.map((r: { stole: number }) => r.stole),
    m.thieves.map(q => q.stole),
  );
  assert.equal(all.filter(l => l.k === 'caught').length, m.guard.caught);
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
