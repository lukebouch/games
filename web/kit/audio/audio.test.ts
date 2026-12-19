import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blend, perContext, v8, type V8 } from './engine.ts';
import { inKey, recorded } from './styles.ts';
import { random } from '../../shared/music.ts';

test('three engine loops blend to the same loudness at every speed', () => {
  for (let rpm = 300; rpm < 9000; rpm += 37) assert.ok(Math.abs(blend([900, 2100, 4200], rpm).reduce((a, g) => a + g * g, 0) - 1) < 1e-9);
  assert.deepEqual(blend([900, 2100, 4200], 100), [1, 0, 0]);
});

test('an engine loop is the same every time, and as loud whatever its speed', () => {
  const v: V8 = { strength: [0.8, 0.4], bang: [0.9, 0.2], quiet: 0.8, tail: 0.06, jitter: 0.06, thump: [90, 80, 60], pipe: [240, 200, 95, 0.6], bark: [600, 500, 170, 0.4], grit: [0.3, 0.9, 130], drive: 1.3 };
  assert.deepEqual(v8(8000, 1000, random(1), v), v8(8000, 1000, random(1), v));
  for (const rpm of [1000, 4000]) { const d = v8(8000, rpm, random(2), v); assert.ok(Math.abs(Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length) - 0.3) < 0.01); }
});

test('what is made for an audio context is made once', () => {
  let n = 0;
  const made = perContext(() => ++n), a = {} as BaseAudioContext, b = {} as BaseAudioContext;
  assert.deepEqual([made(a), made(a), made(b)], [1, 1, 2]);
});

test('a recorded song has its key and speed but no notes, and something in its key has a speed of its own', () => {
  const s = recorded(seed => ({ bpm: 100 + seed, root: 40, scale: [0, 2, 3] }));
  assert.equal(s.bpm(2), 102);
  assert.deepEqual(s.key(0), { root: 40, scale: [0, 2, 3] });
  assert.deepEqual(s.notes({ mode: 'battle', seed: 0, start: 0, from: 0 }, 0), []);
  const k = inKey(90, () => ({ root: 50, scale: [0] }), (key, step) => [{ v: 'bass', n: key.root + step, d: 1, g: 1 }]);
  assert.equal(k.bpm(7), 90);
  assert.equal(k.notes({ mode: 'battle', seed: 3, start: 0, from: 0 }, 2)[0].n, 52);
});
