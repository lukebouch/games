import { test } from 'node:test';
import assert from 'node:assert/strict';
import { robotId } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { groundAt, sees } from '../../../engine/world.ts';
import { island } from '../island.ts';
import type { Host } from '../parts.ts';
import { landOf } from '../wildlife/land.ts';
import type { Steed } from './move.ts';
import { riders } from './riders.ts';

const w = island();
const X = 8;
const Z = -21;
const Y = groundAt(w, X, Z);
/** Somewhere 12 m off that can be seen from the saddle. */
const seen = Array.from({ length: 16 }, (_, i) => ({
  x: X + Math.sin((i * Math.PI) / 8) * 12,
  z: Z + Math.cos((i * Math.PI) / 8) * 12,
}))
  .map(p => ({ ...p, y: groundAt(w, p.x, p.z) }))
  .find(p => sees(w, X, Y + 1.6, Z, p.x, p.y + 1.2, p.z))!;
/** Whether a robot of that id has got off within ten ticks, with somebody of the other side about there. */
function offFor(id: number, foe: { x: number; y: number; z: number }) {
  const q = { kind: 'horse', id: 0, x: X, y: Y, z: Z, yaw: 0, vx: 0, vy: 0, vz: 0 } as unknown as Steed;
  const to = { x: X + 100, y: Y, z: Z };
  const p = { id, alive: true, team: 0, yaw: 0, weapon: { gun: 0 }, body: { x: X, y: Y, z: Z } } as unknown as Player;
  const other = { id: 1, alive: true, team: 1, body: foe } as unknown as Player;
  const host = {
    world: w,
    ticks: 600,
    teams: true,
    players: [p, other],
    rnd: () => 0,
    hid: () => false,
  } as unknown as Host;
  let left = 0;
  const r = riders(host, {
    land: () => landOf(w),
    needs: () => ({ wide: 1, tall: 2.4, step: 0.56, wade: 0.7 }),
    ones: () => [q],
    free: () => true,
    leave: () => {
      left++;
    },
  });
  assert.equal(r.heed(p, to), q);
  r.set(p);
  (p.body as unknown as { mount: Steed }).mount = q;
  for (let i = 0; i < 10 && !left; i++) {
    (host as { ticks: number }).ticks++;
    r.steps(p);
  }
  return left > 0;
}
test('every robot in the saddle gets off for somebody of the other side in sight, whatever its id, and rides on when they are far off', () => {
  assert.ok(seen);
  for (let n = 0; n < 12; n++) {
    const id = robotId(n);
    assert.ok(offFor(id, seen), `${id} rode on`);
    assert.ok(!offFor(id, { x: X + 60, y: Y, z: Z }), `${id} got off for nobody`);
  }
});
