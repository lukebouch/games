import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as rules from '../rules.ts';
import * as land from '../land.ts';
import { PACE, Parade, champions } from './parade.ts';

const flier = (id: number, score: number, team = rules.SOLO) => ({ id, score, team, color: 0 });
const crowd = (score: (i: number) => number, team = (_: number) => rules.SOLO) =>
  Array.from({ length: rules.MOST }, (_, i) => flier(i + 1, score(i), team(i)));
test('whoever won leads it: one, all who tied, or a side together', () => {
  assert.deepEqual(
    champions([flier(1, 3), flier(2, 9), flier(3, 4)], []).map(p => p.id),
    [2],
  );
  assert.deepEqual(
    champions([flier(1, 9), flier(2, 9), flier(3, 4)], []).map(p => p.id),
    [1, 2],
  );
  assert.deepEqual(
    champions([flier(1, 30, 0), flier(2, 9, 1), flier(3, 4, 1)], [30, 41]).map(p => p.id),
    [2, 3],
  );
  assert.deepEqual(champions([flier(1, 0), flier(2, 0)], []), []);
});
test('the faster pilot leads the rally parade alone with a clear tail', () => {
  const pilots = [1, 2, 3].map(id => ({ ...flier(id, 15), rally: { last: 73 - id, since: 50, best: 47 } }));
  const parade = new Parade(pilots, []);
  assert.equal(parade.lead, 3);
  assert.equal(parade.front, 1);
  assert.equal(parade.line(3), '');
  pilots[0].rally.last = pilots[2].rally.last;
  assert.equal(new Parade(pilots, []).front, 2);
});
test('they trail what they delivered, as much as a line holds, and nobody else trails any', () => {
  const p = new Parade([flier(1, 44), flier(2, 3)], []);
  assert.equal(p.lead, 1);
  assert.equal(p.line(1).length, rules.FULL);
  assert.equal(p.line(2), '');
});
test('nobody in it ever hits anything, or each other', () => {
  for (const [all, teams] of [
    [crowd(i => i), []],
    [crowd(() => 5), []],
    [
      crowd(
        i => i,
        i => i % 2,
      ),
      [12, 16],
    ],
    [crowd(() => 0), []],
  ] as const) {
    const p = new Parade(all, teams);
    for (let t = 0; t < 60; t += 0.25) {
      const at = all.map(q => p.at(q.id, t));
      for (const a of at) assert.ok(a.y > land.surface(a.x, a.z) + 18 && !land.blocked(a.x, a.y, a.z, 8), `at ${t}`);
      for (const [i, a] of at.entries()) {
        for (const b of at.slice(0, i)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 9, `apart at ${t}`);
      }
    }
    const a = p.at(1, 5);
    const b = p.at(1, 5.01);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < PACE * 0.02);
  }
});
