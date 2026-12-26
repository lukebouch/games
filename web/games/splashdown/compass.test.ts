import assert from 'node:assert/strict';
import { test } from 'node:test';
import { degrees } from './compass.ts';

test('the compass reads clockwise from north, though yaw grows to the left', () => {
  // Someone looks along -sin(yaw), -cos(yaw), and east is +x.
  for (const [x, z, want] of [
    [0, -1, 0],
    [1, 0, 90],
    [0, 1, 180],
    [-1, 0, 270],
  ])
    assert.equal(Math.round(degrees(Math.atan2(-x, -z))) % 360, want);
  for (const yaw of [-20, 20, 0]) {
    const d = degrees(yaw);
    assert.ok(d >= 0 && d <= 360);
  }
});
