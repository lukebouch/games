import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FASTEST, closingRing } from './closing.ts';
import { island } from './island.ts';
import { FORETOLD, aheadOf, circleOf, inRing, isClosing, radiusOf } from './fight/ring.ts';

const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const w = island();
const rings = [336, 504, 672].flatMap(s => Array.from({ length: 40 }, (_, i) => closingRing(w, s, seeded(i * 7 + s))));

test('it takes in the whole island, then each circle lies inside the last', () => {
  for (const q of rings) {
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) assert.ok(inRing(q, q.s, x * (w.w / 2 - 0.01), z * (w.d / 2 - 0.01)));
    }
    const all = q.stages!;
    for (const [i, b] of all.entries()) {
      if (!i) continue;
      const a = all[i - 1];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) + b.r <= a.r + 1e-6);
      assert.ok(b.from <= a.to && b.to < b.from);
      const { x, z, r } = circleOf(q, b.to);
      assert.deepEqual({ x, z, r }, { x: b.x, z: b.z, r: b.r });
    }
    const penultimate = all.at(-2)!;
    const final = all.at(-1)!;
    assert.equal(penultimate.r, 40);
    assert.ok(penultimate.to - final.from >= 30);
    assert.equal(final.r, 15);
    assert.ok(final.to >= 25);
    assert.equal(circleOf(q, 0).r, 15);
    assert.ok(inRing(q, 0, q.x, q.z));
    assert.equal(aheadOf(q, 0), null);
    assert.ok(!isClosing(q, 0));
  }
});
test('no part of its edge is faster than FASTEST, and nowhere once outside is inside again', () => {
  for (const q of rings) {
    for (let t = q.s; t > 0; t -= 0.5) {
      const a = circleOf(q, t);
      const b = circleOf(q, t - 0.5);
      const moved = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(a.r - b.r + moved <= (a.r <= 105 ? 1.5 : FASTEST) * 0.5 + 1e-6);
      assert.ok(moved + b.r <= a.r + 1e-6);
    }
  }
});
test('it stops between circles, and the next one is known by then', () => {
  for (const q of rings) {
    assert.equal(aheadOf(q, q.s + FORETOLD + 1), null);
    assert.ok(!isClosing(q, q.s + 1));
    const first = aheadOf(q, q.s + FORETOLD - 1)!;
    assert.equal(first.r, q.stages![1].r);
    assert.equal(Math.round(first.wait), FORETOLD - 1);
    for (const [i, s] of q.stages!.entries()) {
      if (i > 1) {
        const still = (s.from + q.stages![i - 1].to) / 2;
        const next = aheadOf(q, still)!;
        assert.ok(!isClosing(q, still) && isClosing(q, s.from - 1));
        assert.equal(next.n, i);
        assert.ok(next.wait > 5);
        assert.equal(aheadOf(q, s.from - 1)!.wait, 0);
      }
    }
  }
});
test('robots go by a circle round where it ends, all of which is inside it', () => {
  for (const q of rings) {
    for (let t = q.s + 5; t > 0; t -= 3) {
      const r = radiusOf(q, t);
      assert.ok(r > 0);
      for (let a = 0; a < 6.3; a += 0.3)
        assert.ok(inRing(q, t, q.x + Math.cos(a) * r * 0.999, q.z + Math.sin(a) * r * 0.999));
    }
  }
});
