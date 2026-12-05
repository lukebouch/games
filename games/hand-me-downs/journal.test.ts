import test from 'node:test';
import assert from 'node:assert/strict';
import { handMeDowns, type HandMeDownsMatch } from './match.ts';
import { testMatch } from '../../kit/testing/match.ts';

const lines = (m: HandMeDownsMatch) => m.journal().trim().split('\n').map(l => JSON.parse(l) as { t: number; k: string } & Record<string, any>);

test('a match’s journal says what each line means, who drove, where everyone was, what robots were doing, who took what and how it ended', () => {
  const t = testMatch(handMeDowns, 2, { track: 0, laps: 3, fill: 4 });
  const m = t.m as HandMeDownsMatch;
  t.run(12);
  t.leave(2);
  const early = lines(m);
  assert.equal(early.at(-1)!.k, 'stopped');
  t.run(2);
  t.join(2);
  t.until(() => false, 900);
  assert.ok(m.result);
  const all = lines(m), first = all[0], kinds = new Set(all.map(l => l.k));
  assert.equal(first.k, 'match');
  assert.deepEqual([first.track, first.laps, first.players.length], ['Cul-de-Sac Circuit', 3, m.racers.list.length]);
  for (const k of kinds) assert.ok(k in first.legend, k);
  for (const k of ['lap', 'at', 'mind', 'hit', 'done', 'pick', 'took', 'leave', 'join', 'end']) assert.ok(kinds.has(k), k);
  assert.equal(all.at(-1)!.k, 'end');
  assert.equal(all.at(-1)!.result, m.result);
  assert.equal(all.filter(l => l.k === 'done').length, 3);
  // Robots are given the best ride going.
  for (const l of all.filter(l => l.k === 'took' && l.id < 0)) assert.deepEqual([l.chose, l.rank], [false, 1], JSON.stringify(l));
  // Whoever dropped out was driven for them meanwhile.
  assert.ok(all.some(l => l.k === 'at' && l.cars.some((c: any) => c.id === 2 && c.auto)));
  assert.ok(all.every((l, i) => i === 0 || l.t >= all[i - 1].t));
});
