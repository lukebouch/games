import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import { bake, type Moving } from './bake.ts';
import { Kit } from './kit.ts';
import { vistaOf } from './land.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { Rig } from '../../kit/three/rig.ts';
import { animate, bellNear, Outdoors } from './scenery.ts';
import { groundAt } from './world.ts';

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

test('Adventure Island rides loop, with level gondolas and clear tracks above the paths', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Adventure Island'));
  const { wheels } = finish(bake(w, true));
  assert.ok(w.grid.ids.every(i => !w.boxes[i].axle));
  const wheel = wheels.find(p => p.motion.kind === 'ferris')!.motion;
  const cabins = wheels.filter(p => p.motion.kind === 'gondola');
  assert.equal(cabins.length, 16);
  for (const part of cabins) {
    const at = bounds(part), size = at(0).getSize(new Vector3());
    for (const t of [0, 9, 21, 33, 48]) {
      const box = at(t), centre = box.getCenter(new Vector3());
      assert.ok(size.distanceTo(box.getSize(new Vector3())) < 0.001);
      assert.ok(Math.abs(Math.hypot(centre.x - wheel.x, box.max.y - wheel.y) - 25) < 0.01);
      assert.ok(box.min.y > 4);
    }
  }
  const engines = wheels.filter(p => p.motion.kind === 'train' && !p.motion.offset);
  assert.equal(engines.length, 2);
  for (const engine of engines) {
    const m = engine.motion;
    if (m.kind !== 'train') throw new Error('Missing train');
    const at = bounds(engine), { times, points } = m.track;
    assert.deepEqual(at(0), at(times.at(-1)!));
    for (const [i, [x, y, z]] of points.entries()) {
      const box = at(times[i]);
      assert.ok(box.min.y > 5 && box.min.x < x && box.max.x > x && box.min.z < z && box.max.z > z);
      // The car body and roof need headroom even inside the mountain.
      assert.ok(!w.boxes.some(b => !b.deco && b.x0 < x + 1.4 && b.x1 > x - 1.4 && b.z0 < z + 1.4 && b.z1 > z - 1.4 && b.y0 < y + 3 && b.y1 > y + 1.5));
    }
  }
});

test('blossom falls to the hillside above a tunnel and fireflies take its place at night', () => {
  const k = new Kit({ name: 'grove', w: 48, d: 48 });
  k.form(0, () => 4);
  k.placed(0, 4, 0, 0, () => k.tunnel('x', 0, -6, 6));
  k.deco(4, 1, 3, '#ffbbcc', 0, 8, 0, { emit: 'petals' });
  k.zone(5, 4, 5, 4, 4);
  const w = k.done(), grove = new Outdoors(w, []);
  const heights = (x: number, night: boolean) => {
    const out: number[] = [], rig = new Rig(m => { if (m[10] < w.ceiling) out.push(m[10]); });
    for (let t = 0; t < 12; t += 0.25) grove.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(x, 5, 0), t, night);
    return out;
  };
  const petals = heights(0, false), lights = heights(0, true);
  assert.ok(Math.min(...petals) >= 4 && Math.min(...petals) < 5 && Math.max(...petals) > 7);
  assert.ok(lights.length && lights.every(y => y > 4 && y < 6));
  assert.deepEqual(heights(40, false), []);
});

test('only the Lantern Express bell fox is found, by walking up to it rather than passing above', () => {
  const bellsOf = (i: number) => worldOf(i).boxes.filter(b => b.emit === 'bell');
  MAPS.forEach(({ name }, i) => { if (name !== 'Lantern Express') assert.deepEqual(bellsOf(i), [], name); });
  const i = MAPS.findIndex(m => m.name === 'Lantern Express'), w = worldOf(i), bells = bellsOf(i);
  const fox = MAPS[i].level.pieces.find(p => p.piece === 'bell-fox')!;
  assert.equal(bells.length, 1);
  const at = (dz: number, up = 0) => bellNear(bells, fox.x, groundAt(w, fox.x, fox.z + dz) + up, fox.z + dz);
  assert.equal(at(1.5), bells[0]);
  assert.equal(at(5), undefined);
  assert.equal(at(1.5, 3), undefined);
});

test('a found bell sparkles once, briefly, and gives off nothing before', () => {
  const k = new Kit({ name: 'shrine', w: 24, d: 24 });
  k.zone(5, 0, 5, 4, 4);
  k.deco(0.1, 0.1, 0.05, '#ffd36a', 0, 0.5, 0, { emit: 'bell' });
  const w = k.done(), out = new Outdoors(w, []), bell = w.boxes.find(b => b.emit === 'bell')!;
  const drawn = (t: number) => {
    let n = 0;
    const rig = new Rig(() => n++);
    out.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(0, 1.6, 2), t, true);
    return n;
  };
  assert.equal(drawn(0), 0);
  out.sparkle(bell, 10);
  assert.ok(drawn(10.2) > 10);
  assert.equal(drawn(13), 0);
  assert.equal(drawn(10.2), 0);
});
