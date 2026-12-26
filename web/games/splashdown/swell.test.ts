import assert from 'node:assert/strict';
import { test } from 'node:test';
import { swell } from './swell.ts';

test('pieces of a noise that each start halfway through the last are as loud all through', () => {
  const ramps: [value: number, at: number][] = [];
  const gain = {
    setValueAtTime: (v: number, t: number) => {
      ramps.push([v, t]);
    },
    linearRampToValueAtTime: (v: number, t: number) => {
      ramps.push([v, t]);
    },
  };
  const out = { context: { createGain: () => ({ gain, connect() {} }) } } as unknown as AudioNode;
  const len = 1.2;
  const vol = 0.7;
  swell({ t: 5, out }, vol, len);
  const at = (t: number) => {
    const i = Math.max(
      1,
      ramps.findIndex(r => r[1] >= t - 1e-9),
    );
    const [a, t0] = ramps[i - 1];
    const [b, t1] = ramps[i];
    return a + ((b - a) * (t - t0)) / (t1 - t0);
  };
  assert.deepEqual([ramps[0], Math.round(ramps.at(-1)![0] * 1e6)], [[0, 5], 0]);
  // Noise adds up by its squares.
  for (let t = 0; t <= len / 2; t += 0.01) {
    const both = Math.hypot(at(5 + t), at(5 + t + len / 2)) / vol;
    assert.ok(Math.abs(20 * Math.log10(both)) < 0.3, `${both} of it ${t} s in`);
  }
});
