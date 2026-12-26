import assert from 'node:assert/strict';
import test from 'node:test';
import { bake } from '../../engine/bake.ts';
import { Kit } from '../../engine/kit.ts';
import { pieceOf } from './pieces/index.ts';
import { pool, Ripples } from '../../engine/water.ts';

const run = <T>(g: Generator<number, T>): T => {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
};

function pond() {
  const k = new Kit({ name: 'Pond', w: 24, d: 24 });
  k.zone(8, 0, 8, 2, 2);
  k.dig(-4, -4, 4, 4, -1.3);
  for (let x = -4; x < 4; x++) k.water(x, -4, x + 1, 4, -0.6);
  return k.done();
}

test('joined strips share wave vertices and the shore stays sealed in the picture', () => {
  const w = pond();
  const g = pool(w, true);
  const p = g.getAttribute('position');
  assert.equal(p.count, 17 * 17);
  let low = 0;
  let high = 0;
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i) + 0.6;
    if (Math.abs(p.getX(i)) === 4 || Math.abs(p.getZ(i)) === 4) assert.ok(Math.abs(h) < 1e-6);
    low = Math.min(low, h);
    high = Math.max(high, h);
  }
  assert.ok(low < -0.04 && high > 0.04);
  assert.ok(w.water.every(q => q.y === -0.6));
});

test('the current follows the unrounded creek course after a quarter turn', () => {
  const k = new Kit({ name: 'Creek', w: 32, d: 32 });
  k.zone(8, 0, 8, 2, 2);
  k.placed(0, 0, 0, 1, () =>
    pieceOf('creek').build(k, {
      course: [
        [-8, -2],
        [8, 2],
      ],
    }),
  );
  const g = pool(k.done());
  const p = g.getAttribute('position');
  const c = g.getAttribute('channel');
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

test('fish wakes borrow empty slots for a single frame, without displacing footsteps or paint', () => {
  const r = new Ripples();
  const capacity = r.rings.value.length / 4;
  for (let i = 0; i < capacity - 1; i++) r.add(i, 0, 0.25);
  r.wake(-1, -1, -0.1, 0.5);
  r.wake(-1, -1, 1.5, 0.5);
  assert.equal(r.count.value, capacity - 1);
  r.wake(16, 4, 0.75, 0.5);
  r.wake(24, 7, 0.5, 0.5);
  assert.deepEqual([...r.rings.value.slice(-4)], [16, 4, 0.75, 0.5]);
  r.advance(0.25);
  assert.equal(r.count.value, capacity - 1);
  r.wake(16, 4, 1, 0.5);
  r.add(99, 2, 1);
  r.wake(24, 7, 0.75, 0.5);
  assert.equal(r.count.value, capacity);
  assert.deepEqual([...r.rings.value.slice(0, 4)], [0, 0, 0.25, 0.25]);
  assert.deepEqual([...r.rings.value.slice(-4)], [99, 2, 0, 1]);
});

test('a dry tunnel under the water keeps its floor and walls, while the open bed beside it stays hidden', () => {
  // A shelf 3 m down, a trench 4 m down across it under a roof, and water over all of it.
  const k = new Kit({ name: 'Basin', w: 24, d: 24 });
  k.zone(8, 0, 8, 2, 2);
  k.dig(-4, -4, 4, 4, -3);
  k.dig(-1, -4, 1, 4, -4);
  k.box(2, 0.3, 8, '#888888', 0, -1.3, 0);
  k.water(-4, -4, 4, 4, -0.6);
  const w = k.done();
  for (const textured of [false, true]) {
    const s = run(bake(w, textured));
    const meshes = [s, ...(s.ground ? [s.ground.mesh] : [])];
    // Whether a quad facing along `axis` (0 x, 1 y, 2 z) by `sign` covers a point.
    const drawn = (x: number, y: number, z: number, axis: number, sign: number) =>
      meshes.some(({ pos, nor }) => {
        for (let i = 0; i < pos.length / 3; i += 4) {
          if (nor[i * 4 + axis] !== 127 * sign) continue;
          if (
            [x, y, z].every(
              (v, j) =>
                v >= Math.min(pos[i * 3 + j], pos[i * 3 + j + 6]) - 1e-3 &&
                v <= Math.max(pos[i * 3 + j], pos[i * 3 + j + 6]) + 1e-3,
            )
          )
            return true;
        }
        return false;
      });
    assert.ok(drawn(0, -4, 0.5, 1, 1), `tunnel floor, textured ${textured}`);
    assert.ok(drawn(-1, -3.5, 0.5, 0, 1) && drawn(1, -3.5, 0.5, 0, -1), `tunnel walls, textured ${textured}`);
    assert.ok(!drawn(-2.5, -3, 0.5, 1, 1), `open bed, textured ${textured}`);
  }
});
