import test from 'node:test';
import assert from 'node:assert/strict';
import { IDLE, tidy } from './protocol.ts';
import { newBody, step } from './physics.ts';
import { Kit } from '../../engine/kit.ts';
import { pieceOf } from './pieces/index.ts';
import { baseAt } from '../../engine/world.ts';

const yard = (harbour: boolean, turn = 0) => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  const base = pieceOf('spawn-base');
  k.zone(0, 0, 20, 6, 6);
  k.placed(-20, 0, 0, turn, () => base.build(k, { team: 'red', harbour }));
  k.placed(20, 0, 0, 2, () => base.build(k, { team: 'blue', harbour }));
  return k.done();
};

test('a harbour spawn base runs everyone straight out of its front doors by holding forward', () => {
  for (const turn of [0, 1, 3]) {
    const w = yard(true, turn);
    assert.equal(w.spawns.filter(s => s.side === 0).length, 8);
    for (const s of w.spawns) {
      const b = newBody(s.x, s.y, s.z, s.side);
      for (let t = 0; t < 60; t++) step(w, b, tidy({ ...IDLE, fwd: 1, yaw: s.yaw }));
      assert.ok(
        !baseAt(w, b.x, b.y, b.z) && Math.hypot(b.x - s.x, b.z - s.z) > 4,
        `turn ${turn}: stuck from ${s.x}, ${s.z} at ${b.x}, ${b.z}`,
      );
    }
  }
});

test('a spawn base keeps its spawns where they were, harbour or not, at least 2 m apart', () => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.base(0, 0, 0, 's');
  for (const harbour of [false, true]) {
    const w = yard(harbour, 0);
    const red = w.spawns.filter(s => s.side === 0);
    assert.deepEqual(
      red.map(s => [+(s.x + 20).toFixed(6), s.z]),
      k.spawns.map(s => [s.x, s.z]),
    );
    for (const s of red) {
      for (const t of red) {
        if (s !== t) assert.ok(Math.hypot(s.x - t.x, s.z - t.z) >= 2);
      }
    }
  }
});
