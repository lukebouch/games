import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three';
import { bake, type Moving } from './bake.ts';
import { Kit, spin } from './kit.ts';
import { freight, vistaOf } from './land.ts';
import { buildLevel } from './level.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { animate, bellNear, meteors, Outdoors } from './scenery.ts';
import { pieceOf } from './pieces/index.ts';
import { Rig } from '../../kit/three/rig.ts';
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

test('a door rocks about its hinge wherever it is put, and a stamp only ever lifts', () => {
  const k = new Kit({ name: 'saloon', w: 32, d: 32 });
  k.zone(-5, 0, 0, 3, 3);
  k.placed(4, 0, 3, 1, () => {
    k.moving({ kind: 'rock', axis: 'up', x: -1.2, y: 1, z: 0, yaw: 0, swing: 0.5, rate: 1.3 }, () => k.deco(1.1, 1.1, 0.06, '#fff', -0.65, 0.6, 0));
    k.moving({ kind: 'rock', axis: 'lift', x: 2, y: 3, z: 0, yaw: 0, swing: 0.5, rate: 2.4, phase: 1 }, () => k.deco(0.3, 1, 0.3, '#888', 2, 3, 0));
  });
  const w = k.done(), { wheels } = finish(bake(w, true));
  assert.ok(w.grid.ids.every(i => !w.boxes[i].axle));
  const [door, stamp] = wheels.map(bounds), still = Math.PI / 1.3;
  // Turned a quarter, the leaf runs south from its hinge at 4, 1.8.
  assert.ok(door(0).min.distanceTo(new Vector3(3.97, 0.6, 1.8)) < 0.001 && door(0).max.distanceTo(new Vector3(4.03, 1.7, 2.9)) < 0.001);
  assert.ok(door(still).min.distanceTo(door(0).min) < 0.001);
  for (const t of [0.3, 1, 2, 3.1, 4.4]) {
    const b = door(t), swung = Math.max(Math.abs(b.min.x - 4), Math.abs(b.max.x - 4));
    assert.ok(Math.abs(Math.min(Math.abs(b.min.z - 1.8), Math.abs(b.max.z - 1.8))) < 0.05, `the hinge moved at ${t}`);
    assert.ok(swung <= 1.1 * Math.sin(0.5) + 0.04 && b.min.y === door(0).min.y);
    const s = stamp(t);
    assert.ok(s.min.y >= 3 - 1e-6 && s.max.y <= 4.5 + 1e-6 && s.min.x === stamp(0).min.x);
  }
  assert.ok(Math.abs(door(Math.PI / 2.6).max.x - door(0).max.x) > 0.4);
  assert.ok(Math.abs(stamp((Math.PI / 2 - 1) / 2.4).min.y - 3.5) < 1e-6);
  assert.equal(stamp((Math.PI * 1.5 - 1) / 2.4).min.y, 3);
});

test('a sign rocking along or across its piece swings the same way round the piece however it is turned', () => {
  for (let q = 0; q < 4; q++) {
    const k = new Kit({ name: 'sign', w: 32, d: 32 });
    k.zone(-10, 0, 0, 3, 3);
    k.placed(4, 0, 3, q, () => {
      for (const axis of ['along', 'across'] as const) k.moving({ kind: 'rock', axis, x: 0, y: 3, z: 0, yaw: 0, swing: 0.5, rate: 1 }, () => k.deco(0.1, 0.1, 0.1, '#fff', 0, 2, 0));
    });
    const { wheels } = finish(bake(k.done(), true)), [x, z] = spin(1, 0, q);
    for (const [part, sway] of [[wheels[0], [z, -x]], [wheels[1], [x, z]]] as const) {
      // Rocking along the piece's x axis swings the weight across it, first towards its north; across it, towards its east.
      const at = bounds(part), still = at(0).getCenter(new Vector3()), swung = at(Math.PI / 2).getCenter(new Vector3()).sub(still), far = 0.95 * Math.sin(0.5);
      assert.ok(Math.abs(swung.x - sway[0] * far) < 0.01 && Math.abs(swung.z - sway[1] * far) < 0.01, `${part.motion.kind === 'rock' && part.motion.axis} turned ${q}: ${swung.x.toFixed(3)}, ${swung.z.toFixed(3)}`);
    }
  }
});

test('only rides take light of their own at night: a circling vulture or a weather vane is as dark as the rock round it', () => {
  const k = new Kit({ name: 't', w: 40, d: 40 });
  k.zone(-10, 0, 0, 3, 3); k.lantern(0, 4, 0);
  k.placed(5, 0, 5, 0, () => pieceOf('vulture').build(k, { mode: 'circling', r: 4 }));
  k.placed(-5, 0, 5, 0, () => pieceOf('weather-vane').build(k));
  k.placed(10, 0, -10, 0, () => pieceOf('carousel').build(k));
  const lamplight = (m: Moving) => Math.max(...m.light.filter((_, i) => i % 4 < 3));
  const parts = finish(bake(k.done(), true)).wheels;
  for (const m of parts) assert.equal(lamplight(m) > 0, 'lit' in m.motion && !!m.motion.lit, m.motion.kind);
  assert.equal(parts.filter(m => lamplight(m) > 0).length, 3);
});

const valley = MAPS.find(m => m.level.surroundings?.base === 'valley')!.level.surroundings!;

test('a freight train crosses its viaduct there and back, and waits out of sight between', () => {
  const w = buildLevel({ name: 't', w: 60, d: 60, surroundings: { ...valley, features: [{ kind: 'train', x: 8, z: -205, l: 190, h: 18 }] }, pieces: [{ piece: 'hill-zone', x: 0, z: 0 }] });
  const trains = finish(vistaOf(w)).moving.filter(m => m.motion.kind === 'freight');
  assert.equal(trains.length, 1);
  assert.ok(trains[0].idx.length / 3 < 1000);
  const at = bounds(trains[0]), start = at(0), size = start.getSize(new Vector3());
  // Half way over as the picture is taken, its wheels on the deck, with room between the rails.
  assert.ok(Math.abs(start.getCenter(new Vector3()).x - 8) < 3 && Math.abs(start.min.y - 19.2) < 1e-4 && size.x > 60 && size.x < 80);
  let seen = 0, hidden = 0, east = 0, west = 0;
  for (let t = 0; t < 240; t += 0.5) {
    const b = at(t), f = freight(t, 190), x = b.getCenter(new Vector3()).x;
    assert.ok(Math.abs(b.getSize(new Vector3()).x - size.x) < 0.01 && b.min.z > -205 - 3.5 && b.max.z < -205 + 3.5);
    if (f.hid) { hidden++; assert.ok(b.max.y < -900); continue; }
    seen++;
    assert.ok(Math.abs(b.min.y - 19.2) < 1e-4);
    assert.ok(Math.abs(x - 8) <= 165 + 3);
    // The stack, at the front, leads both ways.
    const ahead = at(t + 0.5).getCenter(new Vector3()).x - x;
    if (!freight(t + 0.5, 190).hid) { assert.equal(Math.sign(ahead), f.dir); assert.ok(Math.abs(Math.abs(ahead) - 4.5) < 0.01); }
    if (f.dir > 0) east++; else west++;
  }
  // A crossing a minute, with a wait of some twenty seconds.
  assert.ok(Math.abs(seen / 2 - 4 * 330 / 9) < 4 && hidden / 2 > 85 && east > 100 && west > 100);
  assert.deepEqual(at(120), at(0));
});

test('a tumbleweed keeps to its run, on the ground, and comes round again', () => {
  const level = (turn: number) => buildLevel({ name: 't', w: 80, d: 80, pieces: [{ piece: 'hill-zone', x: 30, z: 30 }, { piece: 'tumbleweed', x: -10, z: 5, y: 2, turn, set: { l: 30 } }] });
  for (const turn of [0, 1]) {
    const w = level(turn), run = w.boxes.find(b => b.emit === 'tumbleweed')!, drawn: number[][] = [];
    const rig = new Rig(m => drawn.push([m[9], m[10], m[11]])), out = new Outdoors(w, []);
    let rolling = 0, last = NaN, gone = 0;
    for (let t = 0; t < 90; t += 0.25) {
      drawn.length = 0;
      out.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(-10, 3, 125), t, true);
      assert.equal(drawn.length, 0);
      out.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(-10, 3, 5), t, true);
      if (!drawn.length) { gone++; last = NaN; continue; }
      rolling++;
      assert.equal(drawn.length, 16);
      const mid = drawn.reduce((s, p) => [s[0] + p[0] / 16, s[1] + p[1] / 16, s[2] + p[2] / 16], [0, 0, 0]);
      for (const [x, y, z] of drawn) assert.ok(x > run.x0 - 0.6 && x < run.x1 + 0.6 && z > run.z0 - 0.6 && z < run.z1 + 0.6 && y > 2 - 0.05 && y < 4.5, `${[x, y, z]} at ${t}`);
      // With the wind: east, or south when the run is turned.
      const along = turn ? mid[2] : mid[0];
      if (!Number.isNaN(last)) assert.ok(along > last);
      last = along;
    }
    assert.ok(rolling > 60 && gone > 40, `${rolling} ${gone}`);
  }
});

test('shooting stars cross the side of the sky their box is on, a few seconds apart, and none hangs there', () => {
  const sky = meteors({ x0: -0.5, y0: 0, z0: -60.5, x1: 0.5, y1: 1, z1: -59.5, c: '#fff' });
  const pos = sky.mesh.geometry.getAttribute('position'), col = sky.mesh.geometry.getAttribute('color');
  let lit = 0, starts = 0, was = false;
  for (let t = 0.01; t < 120; t += 0.05) {
    sky.pose(t);
    let any = false;
    for (let i = 0; i < 3; i++) {
      const head = new Vector3().fromBufferAttribute(pos, i * 3), tail = new Vector3().fromBufferAttribute(pos, i * 3 + 2);
      assert.equal(col.getX(i * 3 + 2), 0);
      if (!col.getX(i * 3)) continue;
      any = true;
      // In the north, up in the sky, and falling.
      assert.ok(head.z < 0 && head.y > 0 && Math.abs(head.length() - 1300) < 5 && tail.y > head.y - 3 && head.distanceTo(tail) < 340);
    }
    if (any) lit++;
    if (any && !was) starts++;
    was = any;
  }
  assert.ok(starts >= 20 && starts <= 45, `${starts} in two minutes`);
  assert.ok(lit / 2400 < 0.35);
  sky.pose(7); sky.pose(7);
  assert.ok([0, 3, 6].every(i => col.getX(i) === 0));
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
