import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import { bake, type Moving } from './bake.ts';
import { Kit } from './kit.ts';
import { vistaOf } from './land.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { animate } from './scenery.ts';

function finish<T>(it: Generator<number, T>) {
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

/** Measure the actual corners after posing, leaving the cached map alone as the renderer does. */
function bounds(part: Moving) {
  const g = new BufferGeometry(), mesh = new Mesh(g);
  g.setAttribute('position', new BufferAttribute(part.pos.slice(), 3));
  const pose = animate(mesh, part.motion);
  return (t: number) => {
    pose(t);
    return new Box3().setFromObject(mesh, true);
  };
}

test('a wheel on a turned building rotates as one about the placed axle and stays out of collision', () => {
  const k = new Kit({ name: 'mill', w: 32, d: 32 });
  k.zone(-5, 0, 0, 3, 3);
  k.placed(4, 2, 3, 1, () => k.wheel(2, 3, 1));
  const w = k.done(), { wheels } = finish(bake(w, true));
  assert.equal(wheels.length, 1);
  assert.ok(w.grid.ids.every(i => !w.boxes[i].axle));
  const at = bounds(wheels[0]), start = at(0), later = at(0.7);
  assert.ok(start.getCenter(new Vector3()).distanceTo(new Vector3(3, 5, 5)) < 0.001);
  assert.ok(later.getCenter(new Vector3()).distanceTo(start.getCenter(new Vector3())) < 0.001);
  assert.equal(start.max.z, later.max.z);
  assert.ok(Math.abs(start.max.x - later.max.x) > 0.01);
  assert.deepEqual(at(0), start);
});

test('Alpine Pass cabins shuttle on separate cables without running through the towers', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Alpine Pass'));
  const cars = finish(vistaOf(w)).moving.filter(m => m.motion.kind === 'car').map(bounds);
  assert.equal(cars.length, 4);
  const start = cars.map(at => at(0));
  const centre = start.reduce((sum, b) => sum + b.getCenter(new Vector3()).z, 0) / cars.length;
  for (const [i, at] of cars.entries()) {
    const c = start[i].getCenter(new Vector3());
    let low = Infinity, high = -Infinity;
    for (let t = 0; t < 72; t++) {
      const b = at(t);
      assert.equal(b.max.y, start[i].max.y);
      assert.equal(b.min.z, start[i].min.z);
      assert.ok(b.min.x > -126 && b.max.x < 126 && b.min.x * b.max.x > 0);
      low = Math.min(low, b.min.x); high = Math.max(high, b.min.x);
    }
    assert.ok(high - low > 100);
    const delta = at(3).getCenter(new Vector3()).x - c.x;
    assert.equal(Math.sign(delta), Math.sign(c.z - centre));
  }
});
