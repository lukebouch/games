import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HULL as hull, channel, course, middle, width, type Route } from './river.ts';

test('rejoining a run reproduces the same bends, rocks, rapids and pups', () => {
  for (let river = 0; river < 3; river++) {
    const first = course(8501, river, 16);
    assert.deepEqual(course(8501, river, 16), first);
    assert.notDeepEqual(course(8502, river, 16).pups, first.pups);
    assert.equal(first.pups.length, 16);
    assert.ok(first.rocks.length > 16);
    assert.ok(first.rushes.length > 0);
  }
});

function check(r: Route) {
  const dots = r.pups;
  let x = 0;
  for (let d = 0; d < r.length; d += 0.5) {
    const next = channel(r, d);
    assert.ok(Math.abs(next - x) < 0.42, 'a bend sharper than the crew can paddle');
    assert.ok(Math.abs(next - middle(r, d)) + hull < width(r, d), 'route touches a bank');
    for (const b of r.rocks)
      if (Math.abs(b.d - d) < 4) assert.ok(Math.hypot(next - b.x, d - b.d) > b.r + hull + 0.15, 'route crosses a rock');
    x = next;
  }
  for (const [i, p] of dots.entries()) {
    assert.ok(p.d - (dots[i - 1]?.d ?? 0) >= 16);
    assert.ok(Math.abs(channel(r, p.d) - p.x) < 0.01);
  }
  assert.ok(r.length - dots.at(-1)!.d > 10);
}
test('there is a clear line through all the rescues in every river and length', () => {
  for (let seed = 1; seed <= 48; seed++)
    for (const river of [0, 1, 2]) for (const pups of [8, 16, 24]) check(course(seed, river, pups));
});
