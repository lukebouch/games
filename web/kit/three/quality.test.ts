import assert from 'node:assert/strict';
import test from 'node:test';
import { Quality, drawing, type Lighting } from './quality.ts';

function run(q: Quality, fps: number, seconds: number, setting: Lighting = 'Auto', saver = false) {
  for (let i = 0; i < fps * seconds; i++) q.frame(1 / fps, setting, saver, 2);
}

test('Auto waits for steady frames, then drops shafts and glow before resolution', () => {
  const q = new Quality();
  run(q, 60, 3);
  assert.equal(q.level, 'Medium');
  run(q, 60, 1);
  assert.equal(q.level, 'High');
  run(q, 25, 1);
  assert.equal(q.level, 'Medium');
  run(q, 25, 1);
  assert.equal(q.level, 'Low');
  assert.equal(q.ratio, 1.75);
  run(q, 25, 1);
  assert.ok(q.ratio < 1.75);
  run(q, 60, 16);
  assert.equal(q.ratio, 1.75);
  assert.equal(q.level, 'Low');
  run(q, 60, 16);
  assert.equal(q.level, 'Medium');
});

test('a single stutter and uneven frames around 55 FPS do not keep switching tiers', () => {
  const q = new Quality();
  run(q, 60, 5);
  q.frame(0.5, 'Auto', false, 2);
  run(q, 60, 2);
  assert.equal(q.level, 'High');
  run(q, 45, 1);
  assert.equal(q.level, 'Medium');
  run(q, 55, 20);
  assert.equal(q.level, 'Medium');
});

test('battery saver overrides manual lighting and tolerates half-speed rendering', () => {
  const q = new Quality();
  run(q, 45, 3, 'High');
  assert.equal(q.level, 'High');
  run(q, 30, 5, 'High', true);
  assert.equal(q.level, 'Low');
  assert.equal(q.ratio, 1);
  run(q, 60, 1, 'High');
  assert.equal(q.level, 'High');
  assert.equal(q.ratio, 1.75);
  run(q, 60, 12, 'Low');
  assert.equal(q.level, 'Low');
});

test('Auto can start higher, and the sharpest can be sharper', () => {
  const q = new Quality({ start: 'High', most: 2 });
  run(q, 60, 1);
  assert.equal(q.level, 'High');
  assert.equal(q.ratio, 2);
  run(q, 25, 2);
  assert.equal(q.level, 'Low');
  run(q, 30, 3, 'Auto', true);
  assert.equal(q.ratio, 1);
});

test('frame rates name a game\'s tier above High, unless the battery saver drops it', () => {
  const q = new Quality();
  q.above = 'Ultra';
  run(q, 60, 1, 'High');
  assert.equal(drawing()?.level, 'Ultra');
  run(q, 60, 1, 'High', true);
  assert.equal(drawing()?.level, 'Low');
});

test('a frame rate held down by the FPS cap is no reason to lower the lighting', async () => {
  const { setCap } = await import('../canvas/battery.ts');
  setCap(30);
  try {
    const q = new Quality();
    run(q, 30, 20);
    assert.equal(q.level, 'High');
    assert.equal(q.ratio, 1.75);
  } finally { setCap(0); }
});
