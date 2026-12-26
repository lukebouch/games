import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import { groundAt } from '../../../engine/world.ts';
import { island } from '../island.ts';
import type { Cable } from '../rides/lines.ts';
import { EASES, gone, halt, halted } from './halts.ts';
import { CLOUD, CORE, FAILS, LASTS, TOUCHES, Twister, bends, newFoot, newWind, windAt } from './wind.ts';

const w = island();
const IDS = [3, 5, 77, 1234, 987654321];

test('two twisters with the same number go the very same way, and those with others do not', () => {
  const a = new Twister(w, 5);
  const b = new Twister(w, 5);
  const c = new Twister(w, 6);
  const p = newFoot();
  const q = newFoot();
  let apart = 0;
  for (let t = 0; t < LASTS / TICK; t += 37) {
    assert.deepEqual(a.at(t, p), b.at(t, q));
    c.at(t, q);
    apart = Math.max(apart, Math.hypot(p.x - q.x, p.z - q.z));
  }
  assert.ok(apart > 40);
});
test('it wanders over the island at a pace someone can run from, never leaps, and stands on whatever is under it', () => {
  for (const id of IDS) {
    const t = new Twister(w, id);
    const p = newFoot();
    const q = newFoot();
    let over = 0;
    let far = 0;
    for (let s = TOUCHES; s < FAILS; s += 0.5) {
      t.at(s / TICK, p);
      t.at((s + 0.5) / TICK, q);
      const v = Math.hypot(q.x - p.x, q.z - p.z) / 0.5;
      assert.ok(v < 9, `${id} goes ${v} m/s`);
      far += v / 2;
      if (Math.abs(p.x) < w.w / 2 && Math.abs(p.z) < w.d / 2) {
        over++;
        assert.ok(Math.abs(p.y - Math.max(-1, groundAt(w, p.x, p.z))) < 12);
      }
    }
    assert.ok(over > (FAILS - TOUCHES) * 1.6, `${id} is over the island`);
    assert.ok(far > 150);
  }
});
test('it leans the way it is about to go', () => {
  let right = 0;
  let all = 0;
  for (const id of IDS) {
    const t = new Twister(w, id);
    const p = newFoot();
    const q = newFoot();
    for (let s = TOUCHES; s < FAILS; s += 3) {
      t.at(s / TICK, p);
      t.at((s + 3) / TICK, q);
      if (p.lx * (q.x - p.x) + p.lz * (q.z - p.z) > 0) right++;
      all++;
    }
  }
  assert.ok(right > all * 0.97);
});
test('its wind goes round it, in along the ground, up round the core, and is still in the middle and far off', () => {
  const f = { ...newFoot(), force: 1, down: 1 };
  const o = newWind();
  const v = (x: number, y = 1) => ({ ...windAt(f, x, y, 0, o) });
  assert.ok(v(0).v < 1);
  assert.equal(v(95).v, 0);
  assert.equal(v(20, CLOUD + 1).v, 0);
  const near = v(CORE + 1);
  assert.ok(near.z > 25, 'round');
  assert.ok(near.x < -8, 'in');
  assert.ok(near.y > 3, 'up');
  assert.ok(windAt(f, CORE + 5, 40, 0, o).x > 0, 'and out again, higher up');
  // Harder the nearer it is, all the way in to the core.
  for (let r = CORE + 1, last = Infinity; r < 92; r += 3) {
    const n = v(r).v;
    assert.ok(n < last);
    last = n;
  }
});
test('paint that flies through it is carried round, and paint far off is let be', () => {
  const f = { ...newFoot(), force: 1, down: 1 };
  const near = { x: 9, y: 2, z: 0, vx: -40, vy: 0, vz: 0 };
  const far = { ...near, x: 85 };
  for (let i = 0; i < 12; i++) {
    bends(f, near);
    bends(f, far);
  }
  assert.ok(near.vz > 8);
  assert.deepEqual(far, { ...far, vx: -40, vy: 0, vz: 0 });
});
test('cable cars that are stopped lose just that much time, ease down and up again, and never go back', () => {
  const c = {} as Cable;
  const from = 1000;
  const until = 2500;
  assert.equal(gone(c, 5000), 0);
  halt(c, [from, until]);
  let last = 0;
  for (let t = from - 50; t < until + 50; t++) {
    const n = gone(c, t);
    assert.ok(n - last > -1e-9 && n - last < 1 + 1e-9, `${t}`);
    last = n;
  }
  assert.equal(gone(c, from), 0);
  assert.ok(Math.abs(gone(c, until + 1) - (until - from - EASES)) < 1);
  assert.ok(halted(c, from + 1) && !halted(c, until + 1));
});
