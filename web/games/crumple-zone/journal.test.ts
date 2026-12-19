import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { crumpleZone, type CrumpleZoneMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: CrumpleZoneMatch) => m.journal().trim().split('\n').map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who drove, where every car was, what robots were about and how it ended', () => {
  const t = testMatch(crumpleZone, 2, { ...G.defaults(), arena: 1, mode: G.POINTS, minutes: 3, fill: 6 });
  const m = t.m;
  t.run(10);
  t.leave(2);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.join(2);
  t.remove(1);
  t.until(() => false, 200);
  assert.ok(m.result);
  const all = lines(m), first = all[0], kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.arena, first.mode, first.players.length], ['The Crumble', 'Points for damage', 6]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['at', 'mind', 'crash', 'leave', 'join', 'remove', 'end']) assert.ok(kinds.has(k), k);
  const end = all.at(-1)!;
  assert.equal(end.k, 'end');
  assert.equal(end.result, m.result);
  assert.deepEqual(end.players.map((p: { id: number }) => p.id), m.standings().map(s => s.id));
  // The robot that took over the one who left for good says so.
  const gone = all.find(l => l.k === 'remove')!;
  assert.equal(gone.id, 1); assert.ok(gone.robot < 0);
  const wrecks = all.filter(l => l.k === 'wreck' && l.by);
  assert.equal(wrecks.length, m.seats.list.reduce((n, s) => n + s.wrecks, 0));
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
  // Bounded: about a line a second for each kind of thing, not one a tick.
  assert.ok(all.length < 200 * 30, `${all.length} lines`);
});

test('Last car running ends with whoever is out and the car left running', () => {
  const t = testMatch(crumpleZone, 1, { ...G.defaults(), arena: 0, mode: G.LAST, minutes: 3, fill: 4 });
  t.until(() => false, 200);
  const all = lines(t.m), end = all.at(-1)!;
  assert.equal(end.result, t.m.result);
  assert.equal(end.players.length, 4);
  assert.ok(all.some(l => l.k === 'wreck'));
});
