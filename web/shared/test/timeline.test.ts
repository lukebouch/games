import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Timeline } from '../client/timeline.ts';

/** Views a thirtieth of a second apart, each arriving just as it was made. */
function line(n: number) {
  const t = new Timeline<{ time: number }>();
  for (let i = 0; i < n; i++) t.push({ time: i / 30 }, i / 30);
  return t;
}

test('between two views it blends them, and past the newest it stops there unless asked to go on', () => {
  const t = line(4);
  const at = (now: number, ahead = 0) => {
    const { a, b, f } = t.at(now, 0.1, ahead);
    return [a.time * 30, b.time * 30, Math.round(f * 100) / 100];
  };
  assert.deepEqual(at(0.1 + 1.5 / 30), [1, 2, 0.5]);
  assert.deepEqual(at(0.2), [3, 3, 0]);
  // Late views: what the last two show goes on, but only so far.
  assert.deepEqual(at(0.1 + 3.5 / 30, 0.1), [2, 3, 1.5]);
  assert.deepEqual(at(1, 0.1), [2, 3, 4]);
  assert.deepEqual(at(0.1 + 1.5 / 30, 0.1), [1, 2, 0.5], 'and never before it is past the newest');
  assert.deepEqual(line(1).at(1, 0.1, 0.1).f, 0, 'one view is nothing to go on');
});
