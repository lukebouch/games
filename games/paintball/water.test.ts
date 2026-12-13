import assert from 'node:assert/strict';
import test from 'node:test';
import { Kit } from './kit.ts';
import { pieceOf } from './pieces/index.ts';
import { pool, Ripples } from './water.ts';

function pond() {
  const k = new Kit({ name: 'Pond', w: 24, d: 24 });
  k.zone(8, 0, 8, 2, 2);
  k.dig(-4, -4, 4, 4, -1.3);
  for (let x = -4; x < 4; x++) k.water(x, -4, x + 1, 4, -0.6);
  return k.done();
}

test('joined strips share wave vertices and the shore stays sealed in the picture', () => {
  const w = pond(), g = pool(w, true), p = g.getAttribute('position');
  assert.equal(p.count, 17 * 17);
  let low = 0, high = 0;
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) + 0.6;
    if (Math.abs(p.getX(i)) === 4 || Math.abs(p.getZ(i)) === 4) assert.ok(Math.abs(h) < 1e-6);
    low = Math.min(low, h); high = Math.max(high, h);
  }
  assert.ok(low < -0.04 && high > 0.04);
  assert.ok(w.water.every(q => q.y === -0.6));
});

test('the current follows the unrounded creek course after a quarter turn', () => {
  const k = new Kit({ name: 'Creek', w: 32, d: 32 });
  k.zone(8, 0, 8, 2, 2);
  k.placed(0, 0, 0, 1, () => pieceOf('creek').build(k, { course: [[-8, -2], [8, 2]] }));
  const g = pool(k.done()), p = g.getAttribute('position'), c = g.getAttribute('channel');
  let checked = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getX(i) || Math.abs(p.getZ(i)) > 6) continue;
    assert.equal(c.getX(i), p.getZ(i));
    assert.equal(c.getY(i), -p.getZ(i) / 4 + 0);
    assert.equal(c.getZ(i), 1);
    checked++;
  }
  assert.equal(checked, 25);
});

test('overlapping rings keep the newest ripples and expire independently', () => {
  const r = new Ripples();
  for (let i = 0; i < 50; i++) r.add(i, 0, 1);
  assert.equal(r.count.value * 4, r.rings.value.length);
  r.advance(1);
  r.add(50, 1, 0.5);
  r.advance(0.5);
  assert.equal(r.count.value, 1);
  assert.deepEqual([...r.rings.value.slice(0, 4)], [50, 1, 0.5, 0.5]);
  r.advance(1);
  assert.equal(r.count.value, 0);
});
