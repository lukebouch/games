import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inKey, recorded } from './styles.ts';

test('a recorded song has its key and speed but no notes, and something in its key has a speed of its own', () => {
  const s = recorded(seed => ({ bpm: 100 + seed, root: 40, scale: [0, 2, 3] }));
  assert.equal(s.bpm(2), 102);
  assert.deepEqual(s.key(0), { root: 40, scale: [0, 2, 3] });
  assert.deepEqual(s.notes({ mode: 'battle', seed: 0, start: 0, from: 0 }, 0), []);
  const k = inKey(
    90,
    () => ({ root: 50, scale: [0] }),
    (key, step) => [{ v: 'bass', n: key.root + step, d: 1, g: 1 }],
  );
  assert.equal(k.bpm(7), 90);
  assert.equal(k.notes({ mode: 'battle', seed: 3, start: 0, from: 0 }, 2)[0].n, 52);
});
