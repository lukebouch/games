import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FrameCounter, FrameTimes, Refresh } from '../client/frameRates.ts';

test('FPS windows count drawn frames across stalls and reset after reporting', () => {
  const frames = new FrameCounter(0);
  for (let ms = 20; ms <= 4000; ms += 20) assert.equal(frames.frame(ms), undefined);
  assert.deepEqual(frames.frame(5000), { min: 1, max: 50, avg: 40 });
  for (let ms = 5050; ms < 10000; ms += 50) assert.equal(frames.frame(ms), undefined);
  assert.deepEqual(frames.frame(10000), { min: 20, max: 20, avg: 20 });
});

test('frame times give percentiles, slow frames and CPU per frame, then start afresh', () => {
  const t = new FrameTimes();
  assert.equal(t.take(), null);
  for (let i = 0; i < 90; i++) t.frame(16, 3, 5);
  for (let i = 0; i < 8; i++) t.frame(40, 9, 5);
  t.frame(60, 20, 5);
  t.frame(100, 40, 5);
  assert.deepEqual(t.take(), { p: [16, 40, 60], slow: 2, cpu: [4, 5], fps: 52 });
  t.frame(20, 1, 2);
  t.gpuTime(7);
  t.gpuTime(8);
  assert.deepEqual(t.take(), { p: [20, 20, 20], slow: 0, cpu: [1, 2], gpu: 7.5, fps: 50 });
});

test('frame times past what is kept still count towards the slow frames and CPU', () => {
  const t = new FrameTimes(4);
  for (let i = 0; i < 4; i++) t.frame(10, 1, 1);
  for (let i = 0; i < 4; i++) t.frame(80, 3, 1);
  assert.deepEqual(t.take(), { p: [10, 10, 10], slow: 4, cpu: [2, 1], fps: 22 });
});

test('the refresh rate is guessed from the quickest steady frames seen, and never goes up for slow ones', () => {
  const r = new Refresh();
  for (let i = 0; i < 119; i++) r.frame(1000 / 144);
  assert.equal(r.hz, 0);
  r.frame(1000 / 144);
  assert.equal(r.hz, 144);
  for (let i = 0; i < 240; i++) r.frame(i % 2 ? 33 : 50);
  assert.equal(r.hz, 144);
  const slow = new Refresh();
  for (let i = 0; i < 120; i++) slow.frame(i < 10 ? 4 : i % 3 ? 16.7 : 33.4); // a few quick frames after a stall don't count
  assert.equal(slow.hz, 60);
});
