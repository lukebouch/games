import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearest } from '../finale/trip.ts';
import { PLACES } from '../places.ts';
import { Air, lasts } from './air.ts';

test('the place something is said to be at is the one it is nearest to', () => {
  for (const p of PLACES) assert.equal(nearest(p.x, p.z), p.name.replace(/^The /, 'the '));
});

test('warnings are told one at a time and in order, with anything urgent first', () => {
  const air = new Air();
  const said: string[] = [];
  const go = (s: number) => {
    for (let i = 0; i < s * 20; i++) {
      if (air.tick(0.05)) said.push(air.on!);
    }
  };
  go(1);
  air.news('One.');
  air.news('Two.');
  air.news('Two.');
  go(1);
  assert.deepEqual(said, ['One.']);
  assert.equal(air.on, 'One.');
  air.news('Now!', true);
  go(1);
  assert.deepEqual(said, ['One.', 'Now!']);
  go(lasts('Now!') + 1);
  assert.deepEqual(said, ['One.', 'Now!', 'Two.']);
  go(12);
  assert.equal(air.on, null);
});

test('an old warning is not told at all, unless it was urgent', () => {
  const air = new Air();
  let n = 0;
  for (let i = 0; i < 9; i++) air.news(`${i}`.padEnd(120, '.'));
  air.news('Mind out!', true);
  for (let i = 0; i < 1200; i++) {
    if (air.tick(0.05)) n++;
  }
  assert.ok(n >= 2 && n < 6, `${n}`);
});
