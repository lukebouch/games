import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Latest, Tallies, comings, who } from './diary.ts';

test('a legend says what coming and going means, in the usual words unless told otherwise', () => {
  assert.deepEqual(Object.keys(comings()), ['join', 'leave', 'remove']);
  assert.equal(comings({ join: 'Came.' }).join, 'Came.');
  assert.equal(comings({ join: 'Came.' }).remove, 'A person left for good.');
});

test('robots are said to be, after anything else about them', () => {
  assert.deepEqual(who(3, 'Ann'), { id: 3, name: 'Ann' });
  assert.deepEqual(Object.keys(who(-1, 'Bot', { team: 0 })), ['id', 'name', 'team', 'robot']);
});

test('a change is noticed once, and totals are made when first wanted and kept', () => {
  const minds = new Latest();
  assert.equal(minds.changed(1, 'chase'), true);
  assert.equal(minds.changed(1, 'chase'), false);
  assert.equal(minds.changed(1, 'flee'), true);
  const t = new Tallies(() => ({ n: 0 }));
  t.of(2).n++;
  t.of(2).n++;
  assert.equal(t.of(2).n, 2);
  assert.equal(t.size, 1);
});
