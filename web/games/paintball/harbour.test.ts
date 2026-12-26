import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { waterAt } from '../../engine/world.ts';

const town = () => worldOf(MAPS.findIndex(m => m.name === 'Harbour Town'));

test('Harbour Town keeps both island shafts dry and the basin round them wet', () => {
  const w = town();
  for (const [x, z] of [
    [-46, 3],
    [8, 3],
  ])
    assert.equal(waterAt(w, x, -0.6, z), undefined, `water at ${x}, ${z}`);
  for (const [x, z] of [
    [-30, 0],
    [-60, 0],
    [30, 0],
    [-46, 12],
    [8, -16],
  ])
    assert.equal(waterAt(w, x, -0.8, z), -0.6, `no water at ${x}, ${z}`);
});

/** Stand someone on the roof at `from` and walk them to `to`, never dropping below the roof they started on. */
function cross(from: [number, number, number], to: [number, number]) {
  const w = town();
  const b = P.newBody(from[0], from[1] + 0.5, from[2]);
  for (let t = 0; t < 30; t++) P.step(w, b, K.IDLE);
  const roof = b.y;
  assert.ok(b.ground && Math.abs(roof - from[1]) < 1, `no roof to stand on at ${from}: landed at ${b.y}`);
  let low = roof;
  for (let t = 0; t < 600 && Math.hypot(to[0] - b.x, to[1] - b.z) > 0.5; t++) {
    P.step(w, b, K.tidy({ ...K.IDLE, fwd: 1, yaw: Math.atan2(-(to[0] - b.x), -(to[1] - b.z)) }));
    low = Math.min(low, b.y);
  }
  const at = `${from} → ${to}: stopped at ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}`;
  assert.ok(Math.hypot(to[0] - b.x, to[1] - b.z) <= 0.5, at);
  assert.ok(low > roof - 0.6, `${at}, fell to ${low.toFixed(1)}`);
}

test('Harbour Town rooftop crossings can be walked on both sides', () => {
  for (const s of [1, -1]) {
    cross([-76, 6, -69 * s], [-76, -46 * s]);
    cross([64, 6, 43 * s], [70, 43 * s]);
  }
});
