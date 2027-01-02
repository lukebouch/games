import assert from 'node:assert/strict';
import test from 'node:test';
import { channel, course, HULL, middle, width, type Route } from './river.ts';
import { advance, cast, closest, combine, launch, RANGE, rescue, type Raft } from './physics.ts';

function inside(r: Route, b: Raft) {
  assert.ok(Number.isFinite(b.x + b.d + b.vx + b.speed));
  assert.ok(Math.abs(b.x - middle(r, b.d)) + HULL <= width(r, b.d) + 1e-6);
  for (const q of r.rocks)
    if (Math.abs(b.d - q.d) < 4)
      assert.ok(Math.hypot(q.x - b.x, q.d - b.d) + 1e-6 >= q.r + HULL, 'stayed outside the rock');
}
test('a raft cannot wedge on either side of a boulder or go ashore even with the brakes held', () => {
  for (const seed of [5, 81, 3107])
    for (const dx of [-1, 0, 1]) {
      const r = course(seed, seed % 3, 8);
      const b = launch();
      for (let i = 0; i < 10000 && b.d < r.length; i++) {
        const x = b.x;
        advance(r, b, { dx, dy: -1 }, 4);
        assert.ok(Math.abs(b.x - x) <= 0.21, 'slides around a rock without jumping across it');
        if (i % 4 === 0) inside(r, b);
      }
      assert.equal(b.d, r.length);
      assert.ok(b.bumps > 0);
    }
});
test('a steerable line exists even on white water', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const r = course(seed, seed % 3, 8),
      b = launch();
    for (let i = 0; i < 5000 && b.d < r.length; i++) {
      const dx = (channel(r, b.d + 2) - b.x) * 0.55;
      advance(r, b, { dx, dy: 0 }, 6);
      rescue(r, b);
    }
    assert.equal(b.d, r.length);
    assert.equal(b.saved, 8);
    assert.equal(b.bumps, 0);
  }
});
test('paddlers share steering, idle seats have no weight, and robots cannot outvote a person', () => {
  const left = { dx: -1, dy: 0 },
    right = { dx: 1, dy: 0 },
    still = { dx: 0, dy: 0 };
  assert.deepEqual(combine([left, right]), still);
  assert.deepEqual(combine([still, left, still]), left);
  assert.ok(combine([left, ...Array(7).fill({ ...right, bot: true })]).dx < 0);
  assert.equal(combine([]).dx, 0);
  assert.ok(combine([{ ...right, bot: true }]).dx > 0);
});
test('a throw rescues at most one pup and only inside the ring', () => {
  const r = course(615, 1, 8);
  const b = launch();
  const pup = r.pups[0];
  Object.assign(b, { x: pup.x, d: pup.d - RANGE - 0.1 });
  assert.equal(closest(r, b), -1);
  assert.equal(cast(r, b), -1);
  b.d += 0.2;
  assert.equal(closest(r, b), 0);
  assert.equal(cast(r, b), 0);
  assert.equal(cast(r, b), -1);
  assert.equal(b.saved, 1);
  assert.equal(b.best, 1);
  b.d = r.pups[1].d + RANGE + 0.1;
  rescue(r, b);
  assert.equal(b.missed, 1);
  assert.equal(b.streak, 0);
  assert.equal(b.saved, 1);
});
