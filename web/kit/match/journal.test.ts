import test from 'node:test';
import assert from 'node:assert/strict';
import { Journal } from './journal.ts';

const lines = (j: Journal) => j.text().trim().split('\n').map(l => JSON.parse(l));

test('a journal begins with what each line means, says if it was stopped, ends with the result, and stops growing when full', () => {
  let ticks = 0;
  const j = new Journal({ goal: 'Someone scored.' }, () => ticks, { players: [1, 2] }, 3);
  ticks = 60; j.write('goal', { by: 1 });
  assert.deepEqual(lines(j).map(l => l.k), ['match', 'goal', 'stopped']);
  assert.ok(lines(j)[0].legend.goal && lines(j)[0].legend.stopped);
  j.write('goal', { by: 2 }); j.write('goal', { by: 1 });
  j.end({ result: 'p1 wins' });
  assert.deepEqual(lines(j).map(l => l.k), ['match', 'goal', 'goal', 'end', 'full']);
  assert.equal(lines(j).at(-1).dropped, 1);
  assert.ok(j.ended);
});
