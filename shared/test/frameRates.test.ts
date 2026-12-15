import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameCounter } from '../client/frameRates.ts';

test('FPS windows count drawn frames across stalls and reset after reporting', () => {
  const frames = new FrameCounter(0);
  for (let ms = 20; ms <= 4000; ms += 20) assert.equal(frames.frame(ms), undefined);
  assert.deepEqual(frames.frame(5000), { min: 1, max: 50, avg: 40 });
  for (let ms = 5050; ms < 10000; ms += 50) assert.equal(frames.frame(ms), undefined);
  assert.deepEqual(frames.frame(10000), { min: 20, max: 20, avg: 20 });
});
