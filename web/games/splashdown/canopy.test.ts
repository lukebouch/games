import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fly, opening, windAt, type Air } from './canopy.ts';
import { newBody } from './fight/guns.ts';
import { TICK } from '../../shared/protocol.ts';

/** Someone 300 m up under an open canopy, heading along -z as it flies left alone, unless told otherwise. */
function flyer(air: Partial<Air> = {}) {
  const b = { ...newBody(0, 300, 0), vy: -4.6, vz: -12.2 };
  let a: Air = { ...opening(0), open: 1, nose: -0.25, ...air };
  const go = (seconds: number, side = 0, fwd = 0) => {
    for (let i = 0; i < seconds / TICK; i++) {
      a = fly(b, a, { side, fwd }, 1e5, 1e5);
      b.x += b.vx * TICK;
      b.y += b.vy * TICK;
      b.z += b.vz * TICK;
    }
    return a;
  };
  return { b, go, flat: () => Math.hypot(b.vx, b.vz) };
}
test('left alone it settles into a straight glide, over two metres on for each one down', () => {
  const { b, go, flat } = flyer();
  const a = go(20);
  assert.ok(Math.abs(b.x) < 0.01 && Math.abs(a.bank) < 0.001);
  assert.ok(flat() > 10 && flat() < 14 && -b.vy > 3.5 && -b.vy < 6, `${flat()} on, ${b.vy} up`);
  assert.ok(flat() / -b.vy > 2);
});
test('a brake banks it to its own side and brings it round, sinking faster, and it levels out once let go', () => {
  for (const side of [1, -1]) {
    const { b, go } = flyer();
    const first = go(1.5, side);
    assert.ok(first.bank * side > 0.5, 'banked');
    assert.ok(b.x * side > 1, 'the way they pulled');
    assert.ok(first.head * side < -0.4, 'nose round too');
    go(4, side);
    assert.ok(-b.vy > 5.5, `${b.vy}`);
    const out = go(1);
    const after = go(4);
    assert.ok(out.bank * side < 0.3);
    assert.ok(Math.abs(after.bank) < 0.05 && Math.abs(after.rolling) < 0.05);
  }
});
test('nose down it drops fast, and nose up out of that it climbs, slowing as it does', () => {
  const { b, go } = flyer();
  const level = go(4).nose;
  const down = go(5, 0, 1);
  assert.ok(down.nose < level - 0.5 && -b.vy > 13, `${b.vy}`);
  const fast = Math.hypot(b.vx, b.vy, b.vz);
  let top = -Infinity;
  let up = down;
  for (let i = 0; i < 30; i++) {
    const a = go(0.1, 0, -1);
    if (b.vy > top) {
      top = b.vy;
      up = a;
    }
  }
  assert.ok(top > 1.5, `${top}`);
  assert.ok(up.nose > level + 0.3);
  assert.ok(Math.hypot(b.vx, b.vy, b.vz) < fast / 1.8);
});
test('held nose up it flies slower and sinks no faster, and never tumbles', () => {
  const { b, go, flat } = flyer();
  go(4);
  const { vy } = b;
  const was = flat();
  let least = 0;
  for (let i = 0; i < 300; i++) {
    const a = go(0.1, 0, -1);
    least = Math.min(least, a.nose);
  }
  assert.ok(flat() < was * 0.9, `${was} to ${flat()}`);
  assert.ok(b.vy > vy);
  assert.ok(least > -0.6, `${least}`);
});
test('nosing up just above the ground all but stops the sink', () => {
  const { b, go } = flyer();
  go(4);
  const was = b.vy;
  let least = was;
  for (let i = 0; i < 20; i++) {
    go(0.1, 0, -1);
    least = Math.max(least, b.vy);
  }
  assert.ok(least > was / 2, `${was} to ${least}`);
});
test('out of the plane it opens at once, whichever way they face, and is soon flying that way without a jolt no one could take', () => {
  for (const [vx, vz] of [
    [0, 27],
    [34, 0],
    [0, -41],
  ]) {
    const b = { ...newBody(0, 230, 0), vx, vy: -3, vz };
    let a = opening(0);
    let worst = 0;
    for (let i = 0; i < 4 / TICK; i++) {
      const { vx, vy, vz } = b;
      a = fly(b, a, { side: 0, fwd: 0 }, 1e5, 1e5);
      worst = Math.max(worst, Math.hypot(b.vx - vx, b.vy - vy, b.vz - vz) / TICK / 9.81);
      b.y += b.vy * TICK;
    }
    assert.equal(a.open, 1);
    assert.ok(worst < 8, `${worst} g`);
    assert.ok(-b.vz > 9, `${b.vz}`);
    assert.ok(b.y > 185, `${230 - b.y} m to open`);
  }
});
test('nobody flies out past the edge against the wind off the sea', () => {
  assert.equal(windAt(0, 300), 0);
  assert.ok(windAt(299, 300) < -15 && windAt(-299, 300) > 15);
  const b = { ...newBody(0, 300, -250), vy: -4.6, vz: -12.2 };
  let a: Air = { ...opening(0), open: 1, nose: -0.25 };
  let most = 0;
  for (let i = 0; i < 40 / TICK; i++) {
    a = fly(b, a, { side: 0, fwd: 0 }, 300, 300);
    b.x += b.vx * TICK;
    b.z += b.vz * TICK;
    most = Math.max(most, -b.z);
  }
  assert.ok(most < 299, `${most}`);
});
