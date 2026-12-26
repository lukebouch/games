import assert from 'node:assert/strict';
import test from 'node:test';
import { CALM, Easier, LOSES, TRY, lower } from './easier.ts';
import { LIGHTING } from './lighting.ts';

test('each lighting they chose has the next one down, and says what it loses, and Auto and Low have none', () => {
  assert.deepEqual((['Ultra', 'High', 'Medium', 'Low', 'Auto'] as const).map(lower), [
    'High',
    'Medium',
    'Low',
    null,
    null,
  ]);
  for (const l of LIGHTING) {
    const to = lower(l);
    if (to) assert.ok(LOSES[to]);
  }
});

test('it is asked only while it is slow, and a no is for that lighting alone', () => {
  const e = new Easier();
  assert.equal(e.offer('Ultra', false), null);
  assert.equal(e.offer('Ultra', true), 'High');
  e.keep('Ultra');
  assert.equal(e.offer('Ultra', true), null);
  assert.equal(e.offer('High', true), 'Medium');
});

test('nobody is stopped in the middle of a fight', () => {
  const e = new Easier();
  assert.ok(e.calm(0));
  e.fought(10);
  assert.ok(!e.calm(10 + CALM / 2));
  assert.ok(e.calm(10 + CALM));
});

test('the lighting they went down to has a while to show what it can do', () => {
  const e = new Easier();
  e.answered(10);
  assert.ok(!e.calm(10 + TRY / 2));
  assert.ok(e.calm(10 + TRY));
});
