import assert from 'node:assert/strict';
import test from 'node:test';
import { SPECTATOR, TICK } from '../../shared/protocol.ts';
import { PING } from './fight/messages.ts';
import { COUNTDOWN } from './fight/numbers.ts';
import { SIDES, SOLO } from './rules.ts';
import { setup } from './testing.ts';
import { read } from './wardrobe/wish.ts';

test('pick a landing point across the island before jumping, even facing the other way', () => {
  const { m, me, go } = setup({ party: SIDES, fill: 0 }, 4);
  const friend = m.players.find(q => q.team === me.team && q !== me)!;
  const mark = { a: 'mark', x: 250, z: 625 } as const;
  assert.deepEqual(read({ ...mark, y: 500 }), mark);
  assert.equal(read({ ...mark, z: 1001 }), null);
  m.input(me.id, mark);
  go(COUNTDOWN + 0.25);
  assert.equal(m.viewFor(friend.id).ping, undefined);
  m.input(me.id, mark);
  const spot = m.viewFor(friend.id).ping!;
  assert.ok(spot);
  assert.ok(Math.abs(spot.p[0] + m.world.w / 4) < 0.002);
  assert.ok(Math.abs(spot.p[2] - m.world.d / 8) < 0.002);
  assert.ok(spot.p[1] < m.world.ceiling);
  assert.equal(m.viewFor(SPECTATOR).ping, undefined);
  for (const q of m.players.filter(q => q.team !== me.team)) assert.equal(m.viewFor(q.id).ping, undefined);
  m.input(me.id, { ...mark, x: 500 });
  assert.deepEqual(m.viewFor(friend.id).ping, spot);
  go(1.2);
  m.input(me.id, mark);
  assert.equal(m.viewFor(friend.id).ping, undefined);
});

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
  m.input(1, { a: 'mark', x: 500, z: 500 });
  go(TICK, { b: PING });
  assert.equal(m.viewFor(1).ping, undefined);
  assert.equal(m.viewFor(2).ping, undefined);
});
