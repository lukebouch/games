import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { Rig } from '../../../kit/three/rig.ts';
import { bake } from '../../../engine/bake.ts';
import { carAt } from '../../../engine/coaster.ts';
import { Kit } from '../../../engine/kit.ts';
import { shape } from '../../../engine/patches.ts';
import { animate, Outdoors, sweepRadius } from '../../../engine/scenery.ts';
import { pieceOf } from './index.ts';

function station(turn: number) {
  const k = new Kit({ name: 'Station', w: 48, d: 48 });
  k.zone(0, 0, 0, 6, 6);
  k.placed(0, 0, 0, turn, () => pieceOf('station-clock').build(k));
  const w = k.done();
  const it = bake(w, true);
  for (;;) {
    const r = it.next();
    if (r.done) return { w, scene: r.value, cars: r.value.wheels.filter(p => p.motion.kind === 'train') };
  }
}

test('both faces of the departure board keep every lit stroke without the fine detail meshes', () => {
  const { w, scene } = station(0);
  const mesh = new Mesh(shape(scene));
  const z = 6.5;
  const strokes = w.boxes.filter(
    b => b.glow && b.y0 > 2.5 && b.y1 < 3.3 && Math.abs(b.x0) < 1.8 && b.z0 > z - 0.5 && b.z1 < z + 0.5,
  );
  for (const s of [-1, 1]) {
    const face = strokes.filter(b => s * ((b.z0 + b.z1) / 2 - z) > 0);
    assert.ok(face.length > 20);
    for (const b of face) {
      const eye = new Vector3((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, z + s);
      const [hit] = new Raycaster(eye, new Vector3(0, 0, -s)).intersectObject(mesh);
      assert.ok(hit && Math.abs(hit.point.z - (s > 0 ? b.z1 : b.z0)) < 1e-4);
    }
  }
  mesh.geometry.dispose();
});

test('the model railway stays on the cornice, clear of the station and out of play through a whole lap', () => {
  const { w, cars } = station(0);
  assert.equal(cars.length, 2);
  assert.equal(w.coaster, undefined);
  assert.ok(w.grid.ids.every(i => !w.boxes[i].axle));
  const engine = cars[0].motion;
  const coach = cars[1].motion;
  assert.ok(engine.kind === 'train' && coach.kind === 'train' && engine.track.miniature);
  assert.equal(engine.track, coach.track);
  const { times } = engine.track;
  const lap = times.at(-1)!;
  const solids = w.boxes
    .filter(b => !b.deco && b.y1 > engine.y)
    .map(b => new Box3(new Vector3(b.x0, b.y0, b.z0), new Vector3(b.x1, b.y1, b.z1)));
  for (const car of cars) {
    const m = car.motion;
    assert.ok(m.kind === 'train');
    const mesh = new Mesh(shape(car));
    const pose = animate(mesh, m);
    const radius = sweepRadius(mesh, m);
    const origin = new Vector3(m.x, m.y, m.z);
    const sphere = mesh.geometry.boundingSphere!;
    let travelled = 0;
    for (let t = 0; t < lap; t += 0.05) {
      pose(t);
      const bounds = new Box3().setFromObject(mesh, true);
      assert.ok(bounds.min.y > 5 && !solids.some(b => bounds.intersectsBox(b)), `roof clearance at ${t}`);
      const centre = sphere.center.clone().applyQuaternion(mesh.quaternion).add(mesh.position);
      assert.ok(centre.distanceTo(origin) + sphere.radius <= radius + 1e-5, 'whole train in the culling volume');
      travelled = Math.max(travelled, mesh.position.distanceTo(origin));
    }
    assert.ok(travelled > 20);
    for (const t of [lap, 0]) {
      pose(t);
      assert.ok(mesh.position.distanceTo(origin) < 1e-5, 'parks at the south entrance');
    }
    mesh.geometry.dispose();
  }
  for (const t of times) {
    const a = carAt(engine, t);
    const b = carAt(coach, t);
    // The cab and coach roofs fit inside circles of radius 1.28 and 1.23. Only the couplers meet.
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    assert.ok(d > 2.51 && d <= coach.offset + 1e-6);
  }
});

test('the locomotive leaves just a few puffs behind the moving chimney, also on a turned station', () => {
  const { w, cars } = station(1);
  const engine = cars[0].motion;
  assert.ok(engine.kind === 'train' && engine.chimney);
  const [forward, height] = engine.chimney;
  const out = new Outdoors(w, cars);
  const rig = new Rig(() => {});
  const steam = (eye: Vector3, t: number) => {
    const puffs: Vector3[] = [];
    const smoke = new Rig(m => puffs.push(new Vector3(m[9], m[10], m[11])));
    out.draw(w, { rig, light: [0, 0, 0, 1] }, smoke, eye, t, false);
    return puffs;
  };
  assert.equal(steam(new Vector3(), 0).length, 0);
  for (const t of [4.1, 11.38, 22.05, 33.7]) {
    const p = carAt(engine, t);
    const angle = engine.yaw + p.turn;
    const chimney = new Vector3(p.x + forward * Math.cos(angle), p.y + height, p.z - forward * Math.sin(angle));
    const puffs = steam(new Vector3(), t);
    assert.equal(puffs.length, 3);
    assert.ok(puffs[0].distanceTo(chimney) < 0.4);
    assert.ok(puffs[2].y > puffs[1].y && puffs[1].y > puffs[0].y && puffs[0].y > chimney.y);
    assert.equal(steam(new Vector3(70, 0, 70), t).length, 0);
  }
});
