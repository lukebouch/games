import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { fieldFor, inRing, radiusOf, ringFor } from './ring.ts';
import { groundAt, overlaps } from './world.ts';

const seeded = (s: number) => () => (s = s * 16807 % 2147483647) / 2147483647;

test('every map has a ring: in its middle half, on open ground, taking in the whole map, closing at a walk by the end', () => {
  for (let i = 0; i < MAPS.length; i++) {
    const w = worldOf(i), rnd = seeded(i + 1);
    for (let n = 0; n < 20; n++) for (const minutes of [3, 5, 12]) {
      const q = ringFor(w, minutes, rnd), y = groundAt(w, q.x, q.z), name = `${MAPS[i].name} ${minutes}`;
      assert.ok(Math.abs(q.x) <= w.w / 4 && Math.abs(q.z) <= w.d / 4, name);
      assert.ok(q.x || q.z, `${name}: found open ground`);
      assert.ok(!overlaps(w, q.x - G.HALF, y + 0.05, q.z - G.HALF, q.x + G.HALF, y + G.TALL, q.z + G.HALF), name);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) assert.ok(inRing(q, minutes * 60, x * (w.w / 2 - 0.01), z * (w.d / 2 - 0.01)), `${name}: a corner`);
      assert.ok(q.s <= minutes * 60 + 1e-9, name);
      assert.ok(q.s === minutes * 60 || Math.abs(q.r / q.s - G.RING_PACE) < 1e-9, `${name}: at a walk`);
    }
  }
});

test('the ring holds still, then closes steadily to nothing', () => {
  const q = { x: 0, z: 0, r: 90, s: 60 };
  assert.equal(radiusOf(q, 300), 90);
  assert.equal(radiusOf(q, 60), 90);
  assert.equal(radiusOf(q, 30), 45);
  assert.equal(radiusOf(q, 0), 0);
  assert.ok(!inRing(q, 0, 0, 0), 'gone, it holds nobody');
});

test('only elimination opens the bases', () => {
  const w = worldOf(0);
  assert.ok(w.bases.length);
  for (const mode of [G.TEAM_BATTLE, G.FREE_FOR_ALL, G.CAPTURE_HILL, G.KING_HILL, G.CAPTURE_FLAG]) assert.equal(fieldFor(w, mode), w);
  for (const mode of [G.ELIMINATION, G.LAST_STANDING]) { assert.deepEqual(fieldFor(w, mode).bases, []); assert.equal(fieldFor(w, mode), fieldFor(w, G.ELIMINATION)); }
});
