import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { repoDerby, type DerbyMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: DerbyMatch) => m.journal()!.trim().split('\n').map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who drove, where everyone was, what robots were about and how it ended', () => {
  const t = testMatch(repoDerby, 2, { track: 0, bots: 4, laps: 1, time: 3 }), { m } = t;
  t.run(G.GRID + 5);
  t.leave(2);
  assert.equal(lines(m).at(-1)!.k, 'stopped');
  t.until(() => false, 3 * 60 + G.LAST_HAUL + G.OVER + 5);
  assert.ok(m.result);
  const all = lines(m), first = all[0], kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.laps, first.players.length], [1, 4]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['phase', 'at', 'mind', 'fire', 'hook', 'leave', 'end']) assert.ok(kinds.has(k), k);
  const end = all.at(-1)!;
  assert.equal(end.k, 'end');
  assert.equal(end.result, m.result);
  assert.deepEqual(end.players.map((p: { id: number }) => p.id), m.standings().map(p => p.id));
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
