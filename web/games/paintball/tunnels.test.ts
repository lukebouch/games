import assert from 'node:assert/strict';
import test from 'node:test';
import { decoNear } from '../../engine/bake.ts';
import { spin } from '../../engine/kit.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { fits } from '../../engine/body.ts';
import { newBody, step } from './physics.ts';
import { IDLE } from '../../engine/control.ts';
import { HALF, TALL } from '../../engine/numbers.ts';
import { groundAt, inZone } from '../../engine/world.ts';

test('the fox trail goes under the hill and all the way up to the shrine without a jump', () => {
  const i = MAPS.findIndex(m => m.name === 'Lantern Express');
  const w = worldOf(i);
  const crate = MAPS[i].level.pieces.find(p => p.piece === 'bell-crate')!;
  const fox = MAPS[i].level.pieces.find(p => p.piece === 'bell-fox')!;
  const b = newBody(crate.x, groundAt(w, crate.x, crate.z), crate.z - 2);
  const north = { ...IDLE, fwd: 1 };
  const walkTo = (z: number) => {
    for (let t = 0; t < 900 && b.z > z; t++) step(w, b, north);
    assert.ok(b.z <= z, `stuck at ${b.x}, ${b.y}, ${b.z}`);
  };
  walkTo(w.zone.z);
  assert.ok(b.y + TALL < w.zone.y);
  assert.ok(!inZone(w.zone, b.x, b.y, b.z));
  walkTo(fox.z + 1);
  assert.equal(b.y, groundAt(w, fox.x, fox.z));
});

// A room can still be reachable by another route when a tunnel into it is blocked.
// Walk both ways without jumping, and watch for trim that looks like a wall.
MAPS.forEach(({ name, level }, i) => {
  const ways = level.pieces.filter(p => ['tunnel', 'crawlway', 'ramp', 'subway-entrance'].includes(p.piece));
  if (!ways.length) return;
  test(`${name} has a clear path down the middle of every tunnel`, () => {
    const w = worldOf(i);
    const near = decoNear(w);
    for (const p of ways) {
      const ramp = p.piece === 'ramp' || p.piece === 'subway-entrance';
      const length = ramp ? Number(p.set?.depth ?? 3) * 2 : Number(p.set?.l ?? (p.piece === 'crawlway' ? 10 : 14));
      // Tunnels can end at a bend. Walk through both thresholds of the connecting passages.
      const distance = p.piece === 'tunnel' ? length - 1 : length + 1;
      const [dx, dz] = spin(ramp ? 0 : 1, ramp ? 1 : 0, p.turn ?? 0);
      for (const offset of [-HALF, HALF]) {
        for (const sign of [-1, 1]) {
          const start = (ramp ? length / 2 : 0) - (sign * distance) / 2;
          const x = p.x + dx * start + dz * offset;
          const z = p.z + dz * start + dx * offset;
          const body = newBody(x, groundAt(w, x, z), z);
          const control = { ...IDLE, fwd: 1, yaw: Math.atan2(-sign * dx, -sign * dz) };
          const where = () => `${p.piece} at ${p.x}, ${p.z} blocked at ${body.x}, ${body.y}, ${body.z}`;
          assert.ok(fits(w, x, body.y, z), where());
          const left = () => distance - sign * ((body.x - x) * dx + (body.z - z) * dz);
          for (let t = 0; t < length * 30 && left() > 0; t++) {
            step(w, body, control);
            for (const b of near(body.x, body.z)) {
              if (b.y1 <= body.y + 0.5 || b.y0 >= body.y + TALL) continue;
              if (b.x0 < body.x + HALF && b.x1 > body.x - HALF && b.z0 < body.z + HALF && b.z1 > body.z - HALF)
                assert.fail(where() + ' by ' + JSON.stringify(b));
            }
          }
          assert.ok(left() <= 0, where());
        }
      }
    }
  });
});
