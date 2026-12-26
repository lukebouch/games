import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beside } from './watching.ts';

const any = () => true;
const solo = [1, 2, 3, -1].map(id => ({ id, team: -1 }));
test('goes round everyone else both ways', () => {
  assert.deepEqual(
    [0, 2, 3, -1].map(now => beside(solo, 1, now, 1, any)),
    [2, 3, -1, 2],
  );
  assert.deepEqual(
    [0, 2, 3, -1].map(now => beside(solo, 1, now, -1, any)),
    [-1, -1, 2, 3],
  );
});
test('passes over whoever can’t be watched, and goes on from someone who has just gone out', () => {
  assert.equal(
    beside(solo, 1, 2, 1, id => id === -1),
    -1,
  );
  assert.equal(
    beside(solo, 1, 2, 1, id => id === 2),
    0,
  );
  assert.equal(beside(solo, 1, 1, 1, any), 2, 'from where you fell');
  assert.equal(beside([{ id: 1, team: -1 }], 1, 0, 1, any), 0);
});
test('your own side comes first', () => {
  const sides = [
    { id: 1, team: 1 },
    { id: -1, team: 0 },
    { id: 2, team: 1 },
    { id: -2, team: 0 },
  ];
  assert.deepEqual(
    [0, 2, -1, -2].map(now => beside(sides, 1, now, 1, any)),
    [2, -1, -2, 2],
  );
});
