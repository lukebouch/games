import { test } from 'node:test';
import assert from 'node:assert/strict';
import { falling, fly, opened, windAt, type Air } from './canopy.ts';
import { newBody } from '../paintball/physics.ts';
import { TICK } from '../../shared/protocol.ts';

/** Someone 300 m up under an open canopy, heading along -z as it flies left alone, unless told otherwise. */
function flyer(air: Partial<Air> = {}) {
  const b = { ...newBody(0, 300, 0), vy: -4.6, vz: -12.2 };
  let a: Air = { ...falling(0), open: 1, nose: -0.25, ...air };
  const go = (seconds: number, side = 0, fwd = 0) => { for (let i = 0; i < seconds / TICK; i++) { a = fly(b, a, { side, fwd, yaw: 0 }, 1e5, 1e5); b.x += b.vx * TICK; b.y += b.vy * TICK; b.z += b.vz * TICK; } return a; };
  return { b, go, flat: () => Math.hypot(b.vx, b.vz) };
}
test('left alone it settles into a straight glide, over two metres on for each one down', () => {
  const { b, go, flat } = flyer(), a = go(20);
  assert.ok(Math.abs(b.x) < 0.01 && Math.abs(a.bank) < 0.001);
  assert.ok(flat() > 10 && flat() < 14 && -b.vy > 3.5 && -b.vy < 6, `${flat()} on, ${b.vy} up`);
  assert.ok(flat() / -b.vy > 2);
});
test('a brake banks it to its own side and brings it round, sinking faster, and it levels out once let go', () => {
  for (const side of [1, -1]) {
    const { b, go } = flyer(), first = go(1.5, side);
    assert.ok(first.bank * side > 0.5, 'banked'); assert.ok(b.x * side > 1, 'the way they pulled'); assert.ok(first.head * side < -0.4, 'nose round too');
    go(4, side); assert.ok(-b.vy > 5.5, `${b.vy}`);
    const out = go(1), after = go(4);
    assert.ok(out.bank * side < 0.3); assert.ok(Math.abs(after.bank) < 0.05 && Math.abs(after.rolling) < 0.05);
  }
});
test('it dives fast, and coming out of the dive turns that speed back into lift', () => {
  const { b, go } = flyer(); go(5, 0, 1);
  assert.ok(-b.vy > 8, `${b.vy}`);
  go(5); assert.ok(-b.vy < 4.5, `${b.vy}`);
});
test('both brakes flare: the sink all but stops for a moment, then it flies slowly', () => {
  const { b, go, flat } = flyer(); go(4); const was = b.vy;
  let least = was; for (let i = 0; i < 20; i++) { go(0.1, 0, -1); least = Math.max(least, b.vy); }
  assert.ok(least > was / 2, `${was} to ${least}`);
  go(8, 0, -1); assert.ok(flat() < 9);
});
test('falling is fast, and a canopy slows it without a jolt no one could take', () => {
  const b = { ...newBody(0, 500, 0), vz: -34 }; let a = falling(0), worst = 0;
  const tick = () => { const { vx, vy, vz } = b; a = fly(b, a, { side: 0, fwd: 0, yaw: 0 }, 1e5, 1e5); worst = Math.max(worst, Math.hypot(b.vx - vx, b.vy - vy, b.vz - vz) / TICK / 9.81); b.y += b.vy * TICK; };
  for (let i = 0; i < 6 / TICK; i++) tick();
  assert.ok(b.vy < -38); const from = b.y; a = opened(a); worst = 0;
  while (b.vy < -12) tick();
  assert.ok(from - b.y < 60, `${from - b.y} m to open`); assert.ok(worst < 8, `${worst} g`);
});
test('nobody flies out past the edge against the wind off the sea', () => {
  assert.equal(windAt(0, 300), 0); assert.ok(windAt(299, 300) < -15 && windAt(-299, 300) > 15);
  const b = { ...newBody(0, 300, -250), vy: -4.6, vz: -12.2 }; let a: Air = { ...falling(0), open: 1, nose: -0.25 }, most = 0;
  for (let i = 0; i < 40 / TICK; i++) { a = fly(b, a, { side: 0, fwd: 0, yaw: 0 }, 300, 300); b.x += b.vx * TICK; b.z += b.vz * TICK; most = Math.max(most, -b.z); }
  assert.ok(most < 299, `${most}`);
});
