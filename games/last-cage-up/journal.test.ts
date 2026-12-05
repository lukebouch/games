import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { lastCageUp, type CageMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: CageMatch) => m.journal().trim().split('\n').map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who played, where everyone was, what robots were about and how it ended', () => {
  const t = testMatch(lastCageUp, 1, { ...G.defaults(), trips: 3, time: 40, fill: 4 });
  const m = t.m as CageMatch;
  t.run(10);
  t.leave(1);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.until(() => false, 400);
  assert.ok(m.result);
  const all = lines(m), first = all[0], kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.equal(first.players.length, m.miners.length);
  assert.ok(first.players.filter((p: any) => p.robot).every((p: any) => p.kind));
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['at', 'mind', 'leave', 'trip', 'bell', 'bank', 'take', 'end']) assert.ok(kinds.has(k), k);
  assert.equal(all.at(-1)!.k, 'end');
  assert.equal(all.at(-1)!.result, m.result);
  // The bank lines add up to what everyone banked.
  const end = all.at(-1)!;
  for (const p of end.players) {
    const banked = all.filter(l => l.k === 'bank').flatMap(l => l.lines).filter((b: G.Line) => b.id === p.id).reduce((s: number, b: G.Line) => s + b.ore + b.bonus + b.split, 0);
    assert.equal(banked, p.banked, JSON.stringify(p));
  }
  // Whoever went quiet is driven by a robot, and its thoughts are written down too.
  assert.ok(all.some(l => l.k === 'mind' && l.id === 1));
  assert.ok(all.some(l => l.k === 'at' && l.players.some((p: any) => p.id === 1 && p.away)));
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
