import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAND, LINES, along, approaching, where } from './tracks.ts';
import { DEPOT, END, PLATFORMS } from './rail.ts';

test('the two drawn ends of every rail meet the chosen switches and platforms', () => {
  assert.equal(new Set(LINES.map(l => l.to)).size, END + 1);
  for (const l of LINES) {
    assert.equal(approaching(l.to), l);
    for (const [distance, node] of [
      [0, l.from],
      [l.length, l.to],
    ]) {
      const { x, y, angle } = along(l, distance);
      assert.deepEqual({ x, y }, where(node));
      assert.ok(Number.isFinite(angle));
    }
    if (l.from !== DEPOT) {
      const prev = approaching(l.from);
      assert.deepEqual(along(l, -25), along(prev, prev.length - 25));
    }
    for (const { x, y } of l.samples) assert.ok(x > 45 && x < LAND.w - 45 && y > 45 && y < LAND.h - 45);
  }
});
test('neighbouring switches have room for fingers even at a third of the board size', () => {
  for (const a of PLATFORMS)
    for (const b of PLATFORMS) {
      if (a === b) continue;
      assert.ok(Math.hypot(where(a).x - where(b).x, where(a).y - where(b).y) / 3 >= 48);
    }
});
