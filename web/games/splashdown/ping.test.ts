import assert from 'node:assert/strict';
import test from 'node:test';
import { SPECTATOR, TICK } from '../../shared/protocol.ts';
import { PING } from './fight/messages.ts';
import { COUNTDOWN } from './fight/numbers.ts';
import { SIDES, SOLO } from './rules.ts';
import { setup } from './testing.ts';

test('from the plane a landing ping reaches the island and stays put as the plane moves', () => {
  const { m, me, go, body } = setup({ party: SIDES, fill: 0 }, 4);
  go(COUNTDOWN + 3);
  assert.ok(body.aboard);
  // Look toward the centre of the island, well beyond the range of a call on foot.
  const yaw = Math.atan2(body.x, body.z);
  go(TICK, { b: PING, yaw, pitch: -Math.atan2(body.y, Math.hypot(body.x, body.z)) });
  const ping = m.viewFor(me.id).ping!;
  assert.ok(ping);
  assert.ok(Math.hypot(ping.p[0], ping.p[2]) < 60);
  assert.ok(ping.p[1] < body.y - 100);
  const friend = m.players.find(q => q.team === me.team && q !== me)!;
  assert.deepEqual(m.viewFor(friend.id).ping, ping);
  for (const q of m.players.filter(q => q.team !== me.team)) assert.equal(m.viewFor(q.id).ping, undefined);
  assert.equal(m.viewFor(SPECTATOR).ping, undefined);
  assert.doesNotMatch(JSON.stringify(m.view()), /"ping":/);
  go(1);
  assert.deepEqual(m.viewFor(friend.id).ping, ping);
  m.leave(me.id);
  assert.equal(m.viewFor(friend.id).ping, undefined);
  m.join(me.id, me.color);
  assert.equal(m.viewFor(me.id).ping, undefined);
  go(TICK, { b: PING }, friend.id);
  assert.ok(m.viewFor(me.id).ping);
  m.remove(friend.id);
  assert.equal(m.viewFor(me.id).ping, undefined);
});

test('nobody can call out a spot in solo play', () => {
  const { m, go } = setup({ party: SOLO, fill: 0 }, 2);
  go(COUNTDOWN + 1);
  go(TICK, { b: PING });
  assert.equal(m.viewFor(1).ping, undefined);
  assert.equal(m.viewFor(2).ping, undefined);
});
