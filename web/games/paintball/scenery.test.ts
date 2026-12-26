import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Frustum, Matrix4, Mesh, PerspectiveCamera, Raycaster, Sphere, Vector3 } from 'three';
import { bake, rgb, type Baked, type Moving } from '../../engine/bake.ts';
import { Kit, spin } from '../../engine/kit.ts';
import { freight, vistaOf } from '../../engine/land.ts';
import { buildLevel } from './level.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { shape } from '../../engine/patches.ts';
import { POLE } from '../../engine/look.ts';
import { animate, bellNear, meteors, Outdoors, sweepRadius } from '../../engine/scenery.ts';
import { pieceOf } from './pieces/index.ts';
import { Rig } from '../../kit/three/rig.ts';
import { groundAt } from '../../engine/world.ts';

function finish<T>(it: Generator<number, T>) {
  for (;;) {
    const r = it.next();
    if (r.done) return r.value;
  }
}

/** Measure the actual corners after posing, leaving the cached map alone as the renderer does. */
function bounds(part: Moving) {
  const mesh = new Mesh(shape(part));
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
  const w = k.done();
  const { wheels } = finish(bake(w, true));
  assert.equal(wheels.length, 1);
  assert.ok(w.grid.ids.every(i => !w.boxes[i].axle));
  const at = bounds(wheels[0]);
  const start = at(0);
  const later = at(0.7);
  assert.ok(start.getCenter(new Vector3()).distanceTo(new Vector3(3, 5, 5)) < 0.001);
  assert.ok(later.getCenter(new Vector3()).distanceTo(start.getCenter(new Vector3())) < 0.001);
  assert.equal(start.max.z, later.max.z);
  assert.ok(Math.abs(start.max.x - later.max.x) > 0.01);
  assert.deepEqual(at(0), start);
});

test('bunting stays pinned to the cord and both halves of a pennant move together at the seam', () => {
  const k = new Kit({ name: 'bunting', w: 20, d: 20 });
  k.zone(7, 0, 7, 2, 2);
  k.placed(0, 4, 0, 0, () => pieceOf('bunting').build(k, { l: 3 }));
  const w = k.done();
  const scene = finish(bake(w, true));
  // On this short line each flag has its own colour. Check both the sloping and level sections.
  const flags = new Map(w.boxes.filter(b => b.breeze).map(b => [b.c, b.rz ?? 0]));
  assert.ok(flags.size > 1);
  for (const [colour, angle] of flags) {
    const c = rgb(colour);
    const rows = new Map<number, number>();
    for (const part of [scene, scene.detailMid, scene.detailNear]) {
      if (part) {
        for (let i = 0; i < part.pos.length / 3; i++) {
          if (!c.every((v, j) => Math.abs(part.col[i * 4 + j] / 65535 - v) < 0.0001)) continue;
          const height = part.pos[i * 3 + 1] * Math.cos(angle) - part.pos[i * 3] * Math.sin(angle);
          const mm = Math.round(height * 1000);
          const sway = Math.round((1 - part.col[i * 4 + 3] / 65535) * 1000);
          if (rows.has(mm)) assert.equal(sway, rows.get(mm), 'the wind pulls the flag apart');
          rows.set(mm, sway);
        }
      }
    }
    assert.equal(rows.size, 3, 'expected just the cord, seam and tip');
    const [top, seam, tip] = [...rows].sort(([a], [b]) => b - a).map(([, sway]) => sway);
    assert.equal(top, 0);
    assert.ok(tip > seam && seam > 0);
  }
});

test('the crossed slabs in round planters and fountains have distinct depths from above and below', () => {
  for (const name of ['orange-tree', 'plaza-fountain']) {
    const k = new Kit({ name, w: 20, d: 20 });
    k.zone(8, 0, 8, 3, 3);
    pieceOf(name).build(k);
    const scene = finish(bake(k.done(), true));
    const parts = [scene, scene.detailMid, scene.detailNear].flatMap(p => (p ? [new Mesh(shape(p))] : []));
    // Sample the overlap away from triangle edges. Even identical colours can have different baked light.
    for (const dy of [-1, 1]) {
      const ray = new Raycaster(new Vector3(0.23, dy < 0 ? 9 : 0.01, 0.14), new Vector3(0, dy, 0));
      const depths = ray.intersectObjects(parts).map(hit => Math.round(hit.point.y * 1000));
      assert.ok(depths.length > 1);
      assert.equal(new Set(depths).size, depths.length, `${name} has overlapping faces at ${depths} mm`);
    }
  }
});

test('the view test covers the wings throughout an eagle’s orbit, even with the pivot off screen', () => {
  const k = new Kit({ name: 'peak', w: 60, d: 60 });
  k.zone(0, 0, 0, 3, 3);
  k.placed(2, 40, -5, 0, () => pieceOf('eagle').build(k, { r: 16 }));
  const [bird] = finish(bake(k.done(), true)).wheels;
  const mesh = new Mesh(shape(bird));
  const pose = animate(mesh, bird.motion);
  const r = sweepRadius(mesh, bird.motion);
  const pivot = new Vector3(2, 40, -5);
  const pos = mesh.geometry.getAttribute('position');
  const point = new Vector3();
  for (let t = 0; t < 16; t++) {
    pose(t);
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix);
      assert.ok(point.distanceTo(pivot) <= r);
    }
  }
});

test('a waterfall stays in view when turning away at the foot of the falls with the lip off screen', () => {
  for (const [name, distance, drop, tilt] of [
    ['falls-head', 4, 8.65, -5],
    ['waterfall', 7.7, 15.05, 0],
  ] as const) {
    const k = new Kit({ name, w: 60, d: 60 });
    k.zone(19, 0, 19, 3, 3);
    pieceOf(name).build(k, name === 'waterfall' ? { h: 16, w: 5 } : { look: 'falls' });
    const sheet = finish(bake(k.done(), true)).wheels.find(p => p.motion.kind === 'rock' && p.motion.axis === 'along')!;
    const m = sheet.motion;
    const mesh = new Mesh(shape(sheet));
    const pose = animate(mesh, m);
    pose(0.7);
    const sphere = new Sphere(new Vector3(m.x, m.y, m.z), sweepRadius(mesh, m));
    const camera = new PerspectiveCamera(74, 16 / 9, 0.06, 1600);
    camera.position.set(m.x, m.y - drop, m.z + distance);
    const pos = mesh.geometry.getAttribute('position');
    const point = new Vector3();
    for (const yaw of [-52, -46, 0, 46, 52]) {
      const a = (yaw * Math.PI) / 180;
      camera.lookAt(
        camera.position.x + Math.sin(a),
        camera.position.y + Math.tan((tilt * Math.PI) / 180),
        camera.position.z - Math.cos(a),
      );
      camera.updateMatrixWorld();
      const view = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      let visible = 0;
      for (let i = 0; i < pos.count; i++) {
        if (view.containsPoint(point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix))) visible++;
      }
      assert.ok(visible, `expected to see water at ${yaw}° on ${name}`);
      assert.ok(view.intersectsSphere(sphere), `${name} vanished at ${yaw}°`);
    }
  }
});

test('reusing Old Town scenery keeps boats offshore on the next load', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Old Town'));
  const boats = finish(bake(w, true)).vista.moving.filter(p => p.motion.kind === 'boat');
  assert.ok(boats.length);
  for (const boat of boats) {
    const first = bounds(boat);
    const replay = bounds(boat);
    for (const t of [0, 1.5, 3, 4.5]) {
      const box = first(t);
      assert.ok(box.min.z > w.d / 2 || box.max.z < -w.d / 2 || box.min.x > w.w / 2 || box.max.x < -w.w / 2);
      assert.deepEqual(replay(t), box);
    }
  }
});

test('the hill flag clears the roof of Old Town’s bell tower', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Old Town'));
  const flag = w.flags.find(f => f.hill);
  assert.ok(flag);
  const roof = w.boxes.filter(
    b => b.y0 > flag.y && b.x0 <= flag.x && b.x1 >= flag.x && b.z0 <= flag.z && b.z1 >= flag.z,
  );
  assert.ok(roof.length && Math.min(...roof.map(b => b.y0)) > flag.y + POLE);
});

test('cabins beyond the fence shuttle on separate cables without running through the towers', () => {
  const land = {
    base: 'alpine' as const,
    water: -0.6,
    seed: 34,
    grass: ['#74b456', '#62a052', '#86bd62', '#4f8c4d'],
    shore: '#c3bda9',
    rock: '#8e929c',
    rock2: '#787d89',
    wild: 'pine' as const,
    thick: 0.9,
    fence: { post: 1.5, thick: 0.24, rails: [0.45, 1.05], c: '#8c5a35', wood: '#6f4a30' },
    features: [{ kind: 'cableway' as const, x: 0, z: -186 }],
  };
  const w = buildLevel({ name: 't', w: 80, d: 80, surroundings: land, pieces: [{ piece: 'hill-zone', x: 0, z: 0 }] });
  const cars = finish(vistaOf(w))
    .moving.filter(m => m.motion.kind === 'car')
    .map(bounds);
  assert.equal(cars.length, 4);
  const start = cars.map(at => at(0));
  const centre = start.reduce((sum, b) => sum + b.getCenter(new Vector3()).z, 0) / cars.length;
  for (const [i, at] of cars.entries()) {
    const c = start[i].getCenter(new Vector3());
    let low = Infinity;
    let high = -Infinity;
    for (let t = 0; t < 72; t++) {
      const b = at(t);
      assert.equal(b.max.y, start[i].max.y);
      assert.equal(b.min.z, start[i].min.z);
      assert.ok(b.min.x > -126 && b.max.x < 126 && b.min.x * b.max.x > 0);
      low = Math.min(low, b.min.x);
      high = Math.max(high, b.min.x);
    }
    assert.ok(high - low > 100);
    const delta = at(3).getCenter(new Vector3()).x - c.x;
    assert.equal(Math.sign(delta), Math.sign(c.z - centre));
  }
});

test("the cableway's cabins go round without running through a pylon, a station or each other, east on the south cable and west on the north, over a clear way between every pylon's legs", () => {
  // A village at each end and a fort in a saddle 9 m above them, with gate towers on the road under the cables.
  const k = new Kit({ name: 't', w: 300, d: 60 });
  k.form(0, (x, _z, h) => h + 1 + Math.max(0, Math.min(9, 9 - (Math.abs(x) - 27) * 0.25)));
  k.zone(0, 10, 0, 3, 3);
  for (const x of [-24, 24]) {
    for (const z of [-5, 5]) k.box(3, 5.2, 3, '#b9b4a8', x, 10, z);
  }
  k.placed(0, k.surface(0, 0), 0, 0, () => pieceOf('cableway').build(k));
  const w = k.done();
  const cabins = finish(bake(w, true)).wheels.filter(p => p.motion.kind === 'train' && p.motion.upright);
  assert.equal(cabins.length, 4);
  const m = cabins[0].motion;
  const lap = m.kind === 'train' ? m.track.times.at(-1)! : 0;
  const at = cabins.map(bounds);
  const solid = w.boxes.filter(b => !b.deco);
  assert.ok(lap > 60 && lap < 150, `${lap} s a lap`);
  // Every pylon's legs stand clear of a 6 m way under the middle of the line, for a road.
  const legs = solid.filter(b => b.c === '#6d7280' && b.y1 - b.y0 > 4 && Math.abs(b.x0 + b.x1) / 2 < 120);
  assert.equal(legs.length, 8, 'two legs to each of the two portals and two plain pylons');
  for (const b of legs) assert.ok(b.z0 >= 3 || b.z1 <= -3, `a leg at ${b.x0}, ${b.z0}..${b.z1}`);
  const hits = (a: Box3, b: { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }) =>
    a.min.x < b.x1 && a.max.x > b.x0 && a.min.y < b.y1 && a.max.y > b.y0 && a.min.z < b.z1 && a.max.z > b.z0;
  const toBox = (b: Box3) => ({ x0: b.min.x, y0: b.min.y, z0: b.min.z, x1: b.max.x, y1: b.max.y, z1: b.max.z });
  let east = 0;
  let west = 0;
  for (let t = 0; t < lap; t += 0.5) {
    const now = at.map(f => f(t));
    const soon = at.map(f => f(t + 0.5));
    for (const [i, b] of now.entries()) {
      const c = b.getCenter(new Vector3());
      const into = solid.find(q => hits(b, q));
      assert.ok(!into, `cabin ${i} ${JSON.stringify(toBox(b))} runs into ${JSON.stringify(into)} at ${t} s`);
      assert.ok(b.min.y > groundAt(w, c.x, c.z) + 1.9, `cabin ${i} is near the ground at ${t} s`);
      for (const o of now.slice(i + 1)) assert.ok(!hits(b, toBox(o)), `two cabins meet at ${t} s`);
      // Over the fort's gate towers with room to spare.
      if (Math.abs(c.x) < 30) assert.ok(b.min.y > 10 + 5.2 + 5);
      if (Math.abs(c.x) > 115) continue;
      const dx = soon[i].getCenter(new Vector3()).x - c.x;
      assert.ok(
        Math.abs(c.z) > 2.5 && Math.sign(dx) === Math.sign(c.z),
        `cabin ${i} at ${c.x.toFixed(1)}, ${c.z.toFixed(1)} goes ${dx.toFixed(2)} at ${t} s`,
      );
      if (dx > 0) east++;
      else west++;
    }
  }
  assert.ok(east > 50 && west > 50);
});

test('each cableway station stands on its own ground, its stairs climbing from it to the deck and nothing above that out of reach, below a fort on a plateau 9 m higher', () => {
  const k = new Kit({ name: 't', w: 300, d: 60 });
  k.form(0, (x, _z, h) => h + 1 + Math.max(0, Math.min(9, 9 - (Math.abs(x) - 40) * 0.25)));
  k.zone(0, 10, 0, 3, 3);
  k.placed(0, k.surface(0, 0), 0, 0, () => pieceOf('cableway').build(k, { h: 17 }));
  const w = k.done();
  for (const s of [-1, 1]) {
    const sx = s * 126;
    const solid = w.boxes.filter(b => !b.deco && Math.abs(b.z0 + b.z1) < 20);
    const deck = solid.find(b => b.c === '#b8784d' && b.x0 <= sx && b.x1 >= sx)!;
    // The steps are what stands outside the base on the far side.
    const steps = solid
      .filter(b => (s < 0 ? b.x1 <= deck.x0 + 1e-6 && b.x0 > sx - 7 : b.x0 >= deck.x1 - 1e-6 && b.x1 < sx + 7))
      .sort((a, b) => a.y1 - b.y1);
    assert.ok(steps.length >= 5, `${steps.length} steps`);
    assert.ok(
      steps[0].y1 - groundAt(w, (steps[0].x0 + steps[0].x1) / 2, (steps[0].z0 + steps[0].z1) / 2) <= 0.55,
      'the first step is a step up',
    );
    for (let i = 1; i < steps.length; i++) assert.ok(steps[i].y1 - steps[i - 1].y1 <= 0.55);
    assert.ok(Math.abs(deck.y1 - steps.at(-1)!.y1) <= 0.55, `top step ${steps.at(-1)!.y1}, deck ${deck.y1}`);
    assert.ok(Math.abs(deck.y1 - 4.5) < 0.01, `deck at ${deck.y1}`);
    // Nothing on the deck that is out of a jump's reach is there to be stood on.
    for (const b of solid) {
      if (b.x0 >= deck.x0 - 1e-6 && b.x1 <= deck.x1 + 1e-6 && b.y0 >= deck.y1 - 1e-6 && b.y1 - deck.y1 > 1.15)
        assert.ok(b.off, `${JSON.stringify(b)} is out of reach`);
    }
  }
});

test('on a map with turf the top of each open side of the ground is green, and soil shows below it, under rock, and in a room', () => {
  const k = new Kit({ name: 't', w: 40, d: 40, soil: '#8897ae', turf: '#3a8a3a' });
  k.zone(-15, 0, -15, 3, 3);
  // A pit 2 m deep, its east side under rock, and a room beside it.
  k.dig(-5, -5, 5, 5, -2, '#c2a77d');
  k.tint(5, -5, 6, 5, '#9a9a9a');
  k.room(10, -3, 14, 3, { depth: 3, lamp: false });
  const w = k.done();
  const s = finish(bake(w, true));
  const turf = rgb('#3a8a3a');
  const soil = rgb('#8897ae');
  const is = (m: Baked, v: number, c: readonly number[]) =>
    [0, 1, 2].every(j => Math.abs(m.col[v * 4 + j] / 65535 - c[j]) < 1e-3);
  // Every side triangle's middle, and whether it is turf or soil.
  const sides: { x: number; y: number; z: number; turf: boolean; soil: boolean }[] = [];
  for (const m of [s, s.ground?.mesh].filter(m => m) as Baked[]) {
    for (let i = 0; i < m.idx.length; i += 3) {
      const [a, b, c] = [m.idx[i], m.idx[i + 1], m.idx[i + 2]];
      if (m.nor[a * 4 + 1] !== 0) continue;
      const at = (j: number) => (m.pos[a * 3 + j] + m.pos[b * 3 + j] + m.pos[c * 3 + j]) / 3;
      sides.push({ x: at(0), y: at(1), z: at(2), turf: is(m, a, turf), soil: is(m, a, soil) });
    }
  }
  const west = sides.filter(q => Math.abs(q.x + 5) < 0.01 && Math.abs(q.z) < 5);
  assert.ok(west.some(q => q.turf) && west.some(q => q.soil));
  for (const q of west) {
    if (q.y > -0.6 && q.y < -0.35) assert.ok(q.turf, `turf at ${q.y}`);
    else if (q.y < -0.6) assert.ok(q.soil, `soil at ${q.y}`);
  }
  // Under rock, and in the room, it is soil all the way up.
  assert.ok(
    sides.every(q => !q.turf || (q.x < 4.9 && q.x > -15)),
    JSON.stringify(sides.find(q => q.turf && q.x >= 4.9)),
  );
  assert.ok(sides.some(q => q.x >= 9.9 && q.soil));
  // And on a map without it, nothing is turf.
  const plain = new Kit({ name: 't', w: 40, d: 40, soil: '#8897ae' });
  plain.zone(-15, 0, -15, 3, 3);
  plain.dig(-5, -5, 5, 5, -2, '#c2a77d');
  assert.equal(plain.done().terrain.turf, undefined);
});

test('Adventure Island rides loop, with level gondolas and clear tracks above the paths', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Adventure Island'));
  const { wheels } = finish(bake(w, true));
  assert.ok(w.grid.ids.every(i => !w.boxes[i].axle));
  const wheel = wheels.find(p => p.motion.kind === 'ferris')!.motion;
  const cabins = wheels.filter(p => p.motion.kind === 'gondola');
  assert.equal(cabins.length, 16);
  for (const part of cabins) {
    const at = bounds(part);
    const size = at(0).getSize(new Vector3());
    for (const t of [0, 9, 21, 33, 48]) {
      const box = at(t);
      const centre = box.getCenter(new Vector3());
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
    const at = bounds(engine);
    const { times, points } = m.track;
    assert.deepEqual(at(0), at(times.at(-1)!));
    for (const [i, [x, y, z]] of points.entries()) {
      const box = at(times[i]);
      assert.ok(box.min.y > 5 && box.min.x < x && box.max.x > x && box.min.z < z && box.max.z > z);
      // The car body and roof need headroom even inside the mountain.
      assert.ok(
        !w.boxes.some(
          b =>
            !b.deco &&
            b.x0 < x + 1.4 &&
            b.x1 > x - 1.4 &&
            b.z0 < z + 1.4 &&
            b.z1 > z - 1.4 &&
            b.y0 < y + 3 &&
            b.y1 > y + 1.5,
        ),
      );
    }
  }
});

test('a door rocks about its hinge wherever it is put, and a stamp only ever lifts', () => {
  const k = new Kit({ name: 'saloon', w: 32, d: 32 });
  k.zone(-5, 0, 0, 3, 3);
  k.placed(4, 0, 3, 1, () => {
    k.moving({ kind: 'rock', axis: 'up', x: -1.2, y: 1, z: 0, yaw: 0, swing: 0.5, rate: 1.3 }, () =>
      k.deco(1.1, 1.1, 0.06, '#fff', -0.65, 0.6, 0),
    );
    k.moving({ kind: 'rock', axis: 'lift', x: 2, y: 3, z: 0, yaw: 0, swing: 0.5, rate: 2.4, phase: 1 }, () =>
      k.deco(0.3, 1, 0.3, '#888', 2, 3, 0),
    );
  });
  const w = k.done();
  const { wheels } = finish(bake(w, true));
  assert.ok(w.grid.ids.every(i => !w.boxes[i].axle));
  const [door, stamp] = wheels.map(bounds);
  const still = Math.PI / 1.3;
  // Turned a quarter, the leaf runs south from its hinge at 4, 1.8.
  assert.ok(
    door(0).min.distanceTo(new Vector3(3.97, 0.6, 1.8)) < 0.001 &&
      door(0).max.distanceTo(new Vector3(4.03, 1.7, 2.9)) < 0.001,
  );
  assert.ok(door(still).min.distanceTo(door(0).min) < 0.001);
  for (const t of [0.3, 1, 2, 3.1, 4.4]) {
    const b = door(t);
    const swung = Math.max(Math.abs(b.min.x - 4), Math.abs(b.max.x - 4));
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
      for (const axis of ['along', 'across'] as const)
        k.moving({ kind: 'rock', axis, x: 0, y: 3, z: 0, yaw: 0, swing: 0.5, rate: 1 }, () =>
          k.deco(0.1, 0.1, 0.1, '#fff', 0, 2, 0),
        );
    });
    const { wheels } = finish(bake(k.done(), true));
    const [x, z] = spin(1, 0, q);
    for (const [part, sway] of [
      [wheels[0], [z, -x]],
      [wheels[1], [x, z]],
    ] as const) {
      // Rocking along the piece's x axis swings the weight across it, first towards its north; across it, towards its
      // east.
      const at = bounds(part);
      const still = at(0).getCenter(new Vector3());
      const swung = at(Math.PI / 2)
        .getCenter(new Vector3())
        .sub(still);
      const far = 0.95 * Math.sin(0.5);
      assert.ok(
        Math.abs(swung.x - sway[0] * far) < 0.01 && Math.abs(swung.z - sway[1] * far) < 0.01,
        `${part.motion.kind === 'rock' && part.motion.axis} turned ${q}: ${swung.x.toFixed(3)}, ${swung.z.toFixed(3)}`,
      );
    }
  }
});

test('only rides take light of their own at night: a circling vulture or a weather vane is as dark as the rock round it', () => {
  const k = new Kit({ name: 't', w: 40, d: 40 });
  k.zone(-10, 0, 0, 3, 3);
  k.lantern(0, 4, 0);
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
  const w = buildLevel({
    name: 't',
    w: 60,
    d: 60,
    surroundings: { ...valley, features: [{ kind: 'train', x: 8, z: -205, l: 190, h: 18 }] },
    pieces: [{ piece: 'hill-zone', x: 0, z: 0 }],
  });
  const trains = finish(vistaOf(w)).moving.filter(m => m.motion.kind === 'freight');
  assert.equal(trains.length, 1);
  assert.ok(trains[0].idx.length / 3 < 1000);
  const at = bounds(trains[0]);
  const start = at(0);
  const size = start.getSize(new Vector3());
  // Half way over as the picture is taken, its wheels on the deck, with room between the rails.
  assert.ok(
    Math.abs(start.getCenter(new Vector3()).x - 8) < 3 &&
      Math.abs(start.min.y - 19.2) < 1e-4 &&
      size.x > 60 &&
      size.x < 80,
  );
  let seen = 0;
  let hidden = 0;
  let east = 0;
  let west = 0;
  for (let t = 0; t < 240; t += 0.5) {
    const b = at(t);
    const f = freight(t, 190);
    const x = b.getCenter(new Vector3()).x;
    assert.ok(Math.abs(b.getSize(new Vector3()).x - size.x) < 0.01 && b.min.z > -205 - 3.5 && b.max.z < -205 + 3.5);
    if (f.hid) {
      hidden++;
      assert.ok(b.max.y < -900);
      continue;
    }
    seen++;
    assert.ok(Math.abs(b.min.y - 19.2) < 1e-4);
    assert.ok(Math.abs(x - 8) <= 165 + 3);
    // The stack, at the front, leads both ways.
    const ahead = at(t + 0.5).getCenter(new Vector3()).x - x;
    if (!freight(t + 0.5, 190).hid) {
      assert.equal(Math.sign(ahead), f.dir);
      assert.ok(Math.abs(Math.abs(ahead) - 4.5) < 0.01);
    }
    if (f.dir > 0) east++;
    else west++;
  }
  // A crossing a minute, with a wait of some twenty seconds.
  assert.ok(Math.abs(seen / 2 - (4 * 330) / 9) < 4 && hidden / 2 > 85 && east > 100 && west > 100);
  assert.deepEqual(at(120), at(0));
});

test('a tumbleweed keeps to its run, on the ground, and comes round again', () => {
  const level = (turn: number) =>
    buildLevel({
      name: 't',
      w: 80,
      d: 80,
      pieces: [
        { piece: 'hill-zone', x: 30, z: 30 },
        { piece: 'tumbleweed', x: -10, z: 5, y: 2, turn, set: { l: 30 } },
      ],
    });
  for (const turn of [0, 1]) {
    const w = level(turn);
    const run = w.boxes.find(b => b.emit === 'tumbleweed')!;
    const drawn: number[][] = [];
    const rig = new Rig(m => drawn.push([m[9], m[10], m[11]]));
    const out = new Outdoors(w, []);
    let rolling = 0;
    let last = NaN;
    let gone = 0;
    for (let t = 0; t < 90; t += 0.25) {
      drawn.length = 0;
      out.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(-10, 3, 125), t, true);
      assert.equal(drawn.length, 0);
      out.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(-10, 3, 5), t, true);
      if (!drawn.length) {
        gone++;
        last = NaN;
        continue;
      }
      rolling++;
      assert.equal(drawn.length, 16);
      const mid = drawn.reduce((s, p) => [s[0] + p[0] / 16, s[1] + p[1] / 16, s[2] + p[2] / 16], [0, 0, 0]);
      for (const [x, y, z] of drawn)
        assert.ok(
          x > run.x0 - 0.6 && x < run.x1 + 0.6 && z > run.z0 - 0.6 && z < run.z1 + 0.6 && y > 2 - 0.05 && y < 4.5,
          `${[x, y, z]} at ${t}`,
        );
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
  const pos = sky.mesh.geometry.getAttribute('position');
  const col = sky.mesh.geometry.getAttribute('color');
  let lit = 0;
  let starts = 0;
  let was = false;
  for (let t = 0.01; t < 120; t += 0.05) {
    sky.pose(t);
    let any = false;
    for (let i = 0; i < 3; i++) {
      const head = new Vector3().fromBufferAttribute(pos, i * 3);
      const tail = new Vector3().fromBufferAttribute(pos, i * 3 + 2);
      assert.equal(col.getX(i * 3 + 2), 0);
      if (!col.getX(i * 3)) continue;
      any = true;
      // In the north, up in the sky, and falling.
      assert.ok(
        head.z < 0 &&
          head.y > 0 &&
          Math.abs(head.length() - 1300) < 5 &&
          tail.y > head.y - 3 &&
          head.distanceTo(tail) < 340,
      );
    }
    if (any) lit++;
    if (any && !was) starts++;
    was = any;
  }
  assert.ok(starts >= 20 && starts <= 45, `${starts} in two minutes`);
  assert.ok(lit / 2400 < 0.35);
  sky.pose(7);
  sky.pose(7);
  assert.ok([0, 3, 6].every(i => col.getX(i) === 0));
});

test('blossom falls to the hillside above a tunnel and fireflies take its place at night', () => {
  const k = new Kit({ name: 'grove', w: 48, d: 48 });
  k.form(0, () => 4);
  k.placed(0, 4, 0, 0, () => k.tunnel('x', 0, -6, 6));
  k.deco(4, 1, 3, '#ffbbcc', 0, 8, 0, { emit: 'petals' });
  k.zone(5, 4, 5, 4, 4);
  const w = k.done();
  const grove = new Outdoors(w, []);
  const heights = (x: number, night: boolean) => {
    const out: number[] = [];
    const rig = new Rig(m => {
      if (m[10] < w.ceiling) out.push(m[10]);
    });
    for (let t = 0; t < 12; t += 0.25) grove.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(x, 5, 0), t, night);
    return out;
  };
  const petals = heights(0, false);
  const lights = heights(0, true);
  assert.ok(Math.min(...petals) >= 4 && Math.min(...petals) < 5 && Math.max(...petals) > 7);
  assert.ok(lights.length && lights.every(y => y > 4 && y < 6));
  assert.deepEqual(heights(40, false), []);
});

test('only the Lantern Express bell fox is found, by walking up to it rather than passing above', () => {
  const bellsOf = (i: number) => worldOf(i).boxes.filter(b => b.emit === 'bell');
  MAPS.forEach(({ name }, i) => {
    if (name !== 'Lantern Express') assert.deepEqual(bellsOf(i), [], name);
  });
  const i = MAPS.findIndex(m => m.name === 'Lantern Express');
  const w = worldOf(i);
  const bells = bellsOf(i);
  const fox = MAPS[i].level.pieces.find(p => p.piece === 'bell-fox')!;
  assert.equal(bells.length, 1);
  const at = (dz: number, up = 0) => bellNear(bells, fox.x, groundAt(w, fox.x, fox.z + dz) + up, fox.z + dz);
  assert.equal(at(1.5), bells[0]);
  assert.equal(at(5), undefined);
  assert.equal(at(1.5, 3), undefined);
});

test('a player can walk through waterfall spray without a drop filling the view', () => {
  const k = new Kit({ name: 'falls', w: 24, d: 24 });
  k.zone(5, 0, 5, 4, 4);
  k.deco(0.5, 0.3, 0.5, '#fff', 0, -0.3, 0, { hide: true, emit: 'spray' });
  const w = k.done();
  const out = new Outdoors(w, []);
  const spray = (eye: Vector3) => {
    const drops: { at: Vector3; height: number }[] = [];
    const rig = new Rig((m, _width, height) => drops.push({ at: new Vector3(m[9], m[10], m[11]), height }));
    out.draw(w, { rig, light: [0, 0, 0, 1] }, rig, eye, 0.4, true);
    return drops;
  };
  const far = spray(new Vector3(0, 2, 10));
  const eye = far[0].at;
  const close = spray(eye);
  assert.ok(close.some(drop => drop.height === far[0].height));
  assert.ok(close.some(drop => drop.height < far[0].height));
  for (const { at, height } of close) assert.ok(height > 0 && height < at.distanceTo(eye) / 10);
});

test('a found bell sparkles once, briefly, then six paper lanterns rise and fade', () => {
  const k = new Kit({ name: 'shrine', w: 24, d: 24 });
  k.zone(5, 0, 5, 4, 4);
  k.deco(0.1, 0.1, 0.05, '#ffd36a', 0, 0.5, 0, { emit: 'bell' });
  const w = k.done();
  const out = new Outdoors(w, []);
  const bell = w.boxes.find(b => b.emit === 'bell')!;
  const drawn = (t: number) => {
    let sparks = 0;
    const lanterns: number[] = [];
    const rig = new Rig((m, width, height, depth) => {
      if (width === height && height === depth) sparks++;
      if (width === 0.33 && height === 0.42) lanterns.push(m[10]);
    });
    out.draw(w, { rig, light: [0, 0, 0, 1] }, rig, new Vector3(0, 1.6, 2), t, true);
    return { sparks, lanterns };
  };
  const empty = { sparks: 0, lanterns: [] };
  assert.deepEqual(drawn(0), empty);
  out.sparkle(bell, 10);
  assert.deepEqual(drawn(10.2), { sparks: 16, lanterns: [] });
  assert.equal(drawn(10.7).lanterns.length, 1);
  const first = drawn(13);
  const later = drawn(16);
  assert.equal(first.sparks, 0);
  assert.equal(first.lanterns.length, 6);
  assert.ok(first.lanterns.every((y, i) => y < later.lanterns[i]));
  assert.deepEqual(drawn(23), empty);
  assert.deepEqual(drawn(10.2), empty);
});
