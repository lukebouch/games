import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from './space.ts';
import { maps } from './maps/index.ts';
import { read } from './input.ts';
import { BEHIND, place, roomFor } from '../../kit/three/camera.ts';

test('W walks where the camera looks, and D to its right, as the server reads it', () => {
  for (const aim of [0, 0.4, Math.PI / 2, 2, -2.5]) {
    const yaw = S.yawOf(aim), w = S.stepOn(yaw, 1, 0), d = S.stepOn(yaw, 0, 1);
    assert.ok(Math.abs(Math.atan2(w.dy, w.dx) - aim) < 0.02 || Math.abs(Math.abs(Math.atan2(w.dy, w.dx) - aim) - 2 * Math.PI) < 0.02, `${aim}`);
    // On the plan y runs south, so a quarter turn clockwise from where you face is to your right.
    assert.ok(Math.abs(Math.sin(Math.atan2(d.dy, d.dx) - aim - Math.PI / 2)) < 0.02 && Math.cos(Math.atan2(d.dy, d.dx) - aim - Math.PI / 2) > 0);
    assert.ok(Math.abs(S.aimOf(yaw) - Math.atan2(Math.sin(aim), Math.cos(aim))) < 1e-9);
    const both = S.stepOn(yaw, 1, 1), sent = read({ seq: 1, ...both, a: false, b: false, c: false, aim: null })!;
    assert.ok(Math.hypot(both.dx, both.dy) < 1.01);
    assert.deepEqual([sent.dx, sent.dy], [both.dx, both.dy]);
  }
});

test('the camera behind someone is never in a wall or through the ceiling, in every museum', () => {
  for (const m of maps) {
    const solid = S.solidOf(m);
    for (const p of [...m.exits, ...m.plinths.flatMap(q => [{ x: q.x + 1, y: q.y }, { x: q.x, y: q.y + 1 }]), m.post].filter(p => !m.solid(Math.floor(p.x), Math.floor(p.y)))) {
      for (let i = 0; i < 12; i++) for (const pitch of [-1, -0.3, 0, 0.45]) {
        const eye = { ...S.at(p, S.RACCOON_EYE), yaw: i * Math.PI / 6, pitch }, c = { ...eye };
        place(solid, eye, BEHIND, roomFor(solid, eye, BEHIND), c);
        assert.ok(!solid.overlaps(c.x - 0.05, c.y - 0.05, c.z - 0.05, c.x + 0.05, c.y + 0.05, c.z + 0.05), `${m.name} ${JSON.stringify(eye)}`);
      }
    }
  }
});

test('walls stop a look, and open floor does not', () => {
  const m = maps[0], solid = S.solidOf(m), from = S.at(m.post, 1);
  assert.ok(solid.cast(from.x, from.y, from.z, 0, -1, 0, 5)!.dist < 1.01);
  assert.ok(solid.cast(from.x, from.y, from.z, 0, 1, 0, 5)!.dist < S.WALL);
  // From the middle of a room, straight across it until the far wall.
  const hit = solid.cast(S.S * 1.5, 1, S.S * 4.5, 1, 0, 0, 200)!;
  assert.ok(hit && hit.dist > S.S * 5 && hit.dist < m.W * S.S);
});
