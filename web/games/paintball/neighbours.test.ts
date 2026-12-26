import assert from 'node:assert/strict';
import test from 'node:test';
import { Frustum, Scene, Vector3 } from 'three';
import { Rig } from '../../kit/three/rig.ts';
import { countryOf, vistaOf } from '../../engine/land.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { Neighbours } from '../../engine/neighbours.ts';
import type { World } from '../../engine/world.ts';

// Rasterise top faces of the actual gameplay vista, including trees, houses
// and the changing terrain resolution. Check each wheel against what is drawn.
function skyline(w: World) {
  const it = vistaOf(w, Math.max(w.w, w.d) * 0.5 + 32);
  let next = it.next();
  while (!next.done) next = it.next();
  const { parts, trees = [], moving, water } = next.value;
  const width = w.w + 200;
  const depth = w.d + 200;
  const floor = new Float32Array(width * depth).fill(-Infinity);
  const wet = new Set<number>();
  const index = (x: number, z: number) => Math.floor(x + width / 2) + width * Math.floor(z + depth / 2);
  for (const { pos, nor } of [...parts, ...trees, ...moving, ...(water ? [{ pos: water.pos, nor: null }] : [])]) {
    for (let p = 0, n = 0; p < pos.length; p += 12, n += 16) {
      if (nor && nor[n + 1] <= 0) continue;
      const x0 = Math.max(Math.floor(pos[p]), -width / 2);
      const x1 = Math.min(pos[p + 6], width / 2);
      const z0 = Math.max(Math.floor(pos[p + 2]), -depth / 2);
      const z1 = Math.min(pos[p + 8], depth / 2);
      for (let x = x0; x < x1; x++) {
        for (let z = z0; z < z1; z++) {
          const i = index(x, z);
          if (nor) floor[i] = Math.max(floor[i], pos[p + 1]);
          else wet.add(i);
        }
      }
    }
  }
  return (x: number, z: number) => {
    const i = index(x, z);
    return wet.has(i) ? Math.max(w.backdrop.land!.water, floor[i]) : floor[i];
  };
}

test('each full lap stays inside its culling radius, with tyres, hooves and hulls on their surfaces', () => {
  const point = new Vector3();
  const offset = new Vector3();
  for (const [id, map] of MAPS.entries()) {
    const w = worldOf(id);
    const land = countryOf(w)!;
    const actors = new Neighbours(w);
    const floor = skyline(w);
    assert.ok(actors.trips.length, map.name);
    for (const trip of [...actors.trips]) {
      // Check complete laps including the U-turns. Isolate one vehicle so
      // the test includes the drawn trailer and wake, not just the route.
      actors.trips.splice(0, actors.trips.length, trip);
      for (let t = 0; trip.distance(t) < trip.length; t += 0.12) {
        trip.at(trip.distance(t), point);
        const on = land.on(point.x, point.z);
        if (trip.job === 'camper' || trip.job === 'van') assert.ok(on.road, map.name);
        if (trip.job === 'tractor') assert.ok(on.crop, map.name);
        actors.draw(point, t, true);
        const {
          count,
          instanceMatrix: { array: m },
        } = actors.mesh;
        assert.ok(count && count <= 75);
        for (let i = 0; i < count * 16; i += 16) {
          // The diagonal is a conservative bound even for a tilted fishing
          // rod or a turning trailer. All their local axes are orthogonal.
          const diagonal = Math.hypot(
            m[i],
            m[i + 1],
            m[i + 2],
            m[i + 4],
            m[i + 5],
            m[i + 6],
            m[i + 8],
            m[i + 9],
            m[i + 10],
          );
          const reach = offset.fromArray(m, i + 12).distanceTo(point) + 0.5 * diagonal;
          assert.ok(reach < trip.reach, map.name);
          const low = m[i + 13] - (Math.abs(m[i + 1]) + Math.abs(m[i + 5]) + Math.abs(m[i + 9])) / 2;
          assert.ok(land.out(m[i + 12], m[i + 14]) >= 3, map.name);
          if (low > point.y + 0.16) continue;
          if (trip.job === 'camper' || trip.job === 'van') assert.ok(land.on(m[i + 12], m[i + 14]).road, map.name);
          for (const a of [-0.5, 0.5]) {
            for (const b of [-0.5, 0.5]) {
              const x = m[i + 12] + m[i] * a + m[i + 8] * b;
              const z = m[i + 14] + m[i + 2] * a + m[i + 10] * b;
              const h = floor(x, z);
              if (Math.abs(h - point.y) > 0.001)
                assert.fail(`${map.name} ${trip.job} at ${x},${z}: expected ${point.y}, found ${h}`);
            }
          }
        }
      }
    }
    actors.dispose();
  }
});

test('a wake can stay on screen after the bow leaves, with no draw once the whole boat is out of view', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Adventure Island'));
  const frustum = new Frustum();
  const actors = new Neighbours(w, frustum);
  const trip = actors.trips[0];
  assert.equal(trip.job, 'boat');
  const point = trip.at(0, new Vector3());
  for (const p of frustum.planes) p.setComponents(0, 1, 0, 1000);
  frustum.planes[0].setComponents(1, 0, 0, -point.x - 5);
  actors.draw(point, 0, true);
  assert.ok(actors.mesh.visible);
  frustum.planes[0].setComponents(1, 0, 0, -point.x - trip.reach - 0.01);
  actors.draw(point, 0, true);
  assert.equal(actors.mesh.count, 0);
  assert.ok(!actors.mesh.visible);
  actors.dispose();
});

test('one bounded scenery batch, culled by distance and disabled immediately on request', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Mill Creek'));
  const before = w.boxes.length;
  const actors = new Neighbours(w);
  const scene = new Scene();
  const eye = new Vector3();
  const { mesh } = actors;
  scene.add(mesh);
  let spots = 0;
  const shade = new Rig(() => spots++);
  assert.ok(!mesh.visible);
  actors.draw(eye, 1, true, shade);
  assert.ok(mesh.visible && mesh.count > 100 && mesh.count < mesh.instanceMatrix.count);
  assert.equal(spots, 4);
  const a = mesh.instanceMatrix.array.slice();
  actors.draw(eye, 1.2, true);
  assert.notDeepEqual(mesh.instanceMatrix.array, a);
  actors.draw(eye, 1, true);
  assert.deepEqual(mesh.instanceMatrix.array, a);
  actors.draw(eye, 1, false);
  assert.ok(!mesh.visible && !mesh.count);
  actors.draw(eye.set(1e3, 1e3, 1e3), 1, true);
  assert.ok(!mesh.visible && !mesh.count);
  actors.dispose();
  assert.equal(mesh.parent, null);
  assert.equal(w.boxes.length, before);
});
