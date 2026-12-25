import { test } from 'node:test';
import assert from 'node:assert/strict';
import { robotId } from '../../../kit/robots.ts';
import type { Player } from '../fight/players.ts';
import { groundAt, sees } from '../../../engine/world.ts';
import { island } from '../island.ts';
import type { Host } from '../parts.ts';
import { chauffeur } from './chauffeur.ts';
import { parked, type Drive } from './drive.ts';

const w = island();
const X = 8;
const Z = -21;
const Y = groundAt(w, X, Z);
/** Somewhere 12 m off that can be seen from the wheel. */
const seen = Array.from({ length: 16 }, (_, i) => ({
  x: X + Math.sin((i * Math.PI) / 8) * 12,
  z: Z + Math.cos((i * Math.PI) / 8) * 12,
}))
  .map(p => ({ ...p, y: groundAt(w, p.x, p.z) }))
  .find(p => sees(w, X, Y + 1.6, Z, p.x, p.y + 1.2, p.z))!;
/** Whether a robot of that id has got out within ten ticks, with somebody of the other side about there. */
function outFor(id: number, foe: { x: number; y: number; z: number }) {
  const q = parked(0, 'cart', X, Y, Z, 0);
  const at = { x: X, y: Y, z: Z };
  const p = { id, alive: true, team: 0, yaw: 0, body: { ...at } } as unknown as Player;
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
  const c = chauffeur(host, {
    count: () => 1,
    beside: () => at,
    free: () => q,
    leave: () => {
      left++;
    },
  });
  assert.equal(c.heed(p, { x: X + 100, y: Y, z: Z }), at);
  c.set(p);
  (p.body as unknown as { drive: Drive }).drive = q;
  for (let i = 0; i < 10 && !left; i++) {
    (host as { ticks: number }).ticks++;
    c.steps(p);
  }
  return left > 0;
}
test('every robot at the wheel gets out for somebody of the other side in sight, whatever its id, and drives on when they are far off', () => {
  assert.ok(seen);
  for (let n = 0; n < 12; n++) {
    const id = robotId(n);
    assert.ok(outFor(id, seen), `${id} drove on`);
    assert.ok(!outFor(id, { x: X + 60, y: Y, z: Z }), `${id} got out for nobody`);
  }
});
