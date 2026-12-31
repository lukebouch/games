import assert from 'node:assert/strict';
import test from 'node:test';
import { SPECTATOR } from '../../shared/protocol.ts';
import { PING } from './protocol.ts';
import { read } from './wire.ts';
import { FREE_FOR_ALL, ticks } from './rules.ts';
import { field, idsOf, setup } from './testing/match.ts';

const ping = { b: PING, yaw: 0, pitch: -Math.PI / 4 };

test('the field map takes points on the field and leaves height up to the match', () => {
  const corner = { a: 'mark', x: 0, z: 1000 };
  assert.deepEqual(read({ ...corner, y: 100, team: 2 }), corner);
  for (const n of [-1, 1001, 0.1, NaN, Infinity, '0', null, undefined]) {
    assert.equal(read({ ...corner, x: n }), null);
    assert.equal(read({ ...corner, z: n }), null);
  }
});

test('a map mark is private to that side and shares a cooldown with a call down the sights', () => {
  const { m, input, go, put } = setup(4);
  const [a, b] = idsOf(m, 0);
  const [c] = idsOf(m, 1);
  put(c, 16, -14);
  const mark = { a: 'mark', x: 750, z: 250 };
  input(a, mark);
  const spot = m.viewFor(b).ping;
  assert.deepEqual(spot, { by: a, at: m.ticks, p: [16, 0, -14] });
  for (const id of [c, SPECTATOR]) assert.equal(m.viewFor(id).ping, undefined);
  input(b, { ...mark, x: 500 });
  go({ [a]: ping });
  assert.deepEqual(m.viewFor(b).ping, spot);
  go({}, ticks(1));
  input(a, mark);
  assert.equal(m.viewFor(b).ping, undefined);
});

test('a call on the map needs a live player on a side in play', () => {
  const mark = { a: 'mark', x: 500, z: 500 };
  const queued = setup(2, {}, field(), false);
  queued.input(1, mark);
  while (queued.m.phase.is('ready')) queued.go();
  assert.equal(queued.m.viewFor(1).ping, undefined);
  const solo = setup(2, { mode: FREE_FOR_ALL });
  solo.input(1, mark);
  assert.equal(solo.m.viewFor(1).ping, undefined);
  const game = setup(4);
  const [a, b] = idsOf(game.m, 0);
  game.m.find(a)!.alive = false;
  game.input(a, mark);
  assert.equal(game.m.viewFor(b).ping, undefined);
});

test('a team ping lands where that press aimed and only goes to that side, never the public view', () => {
  const { m, go, put } = setup(4);
  const [a, b] = idsOf(m, 0);
  const [c, d] = idsOf(m, 1);
  put(a, 12, 7);
  put(c, -12, 7);
  go({ [a]: ping, [c]: ping });
  // JSON carries both signs of zero, where the ray meets the floor, as 0.
  const received = (id: number) => JSON.parse(JSON.stringify(m.viewFor(id))).ping;
  const red = received(a);
  assert.deepEqual(red, { by: a, at: m.ticks, p: [12, 0, 5.35] });
  assert.deepEqual(received(b), red);
  assert.deepEqual(received(c), { by: c, at: m.ticks, p: [-12, 0, 5.35] });
  assert.deepEqual(received(d), received(c));
  assert.equal(m.viewFor(SPECTATOR).ping, undefined);
  assert.equal(m.viewFor(999).ping, undefined);
  assert.doesNotMatch(JSON.stringify(m.view()), /"ping":/);
  put(a, 0, 0);
  go({}, ticks(6) - 1);
  assert.deepEqual(received(b), red);
  go();
  assert.equal(m.viewFor(b).ping, undefined);
});

test('the first wall stops a ping and aiming out into the sky keeps it on the field', () => {
  const { m, go, put } = setup(
    2,
    {},
    field(k => k.box(10, 4, 1, '#fff', 0, 0, 0)),
  );
  put(1, 0, 10);
  go({ 1: { b: PING, yaw: 0 } });
  assert.deepEqual(m.viewFor(1).ping?.p, [0, 1.65, 0.5]);
  go({}, ticks(1));
  put(1, 0, -24);
  go({ 1: { b: PING, pitch: 0.1, yaw: 0 } });
  assert.deepEqual(m.viewFor(1).ping?.p, [0, 0, -28]);
});

test('the latest call replaces one marker per side and a second press on your own spot takes it down', () => {
  const { m, go, put, leave, join, remove } = setup(4);
  const [a, b] = idsOf(m, 0);
  put(a, 12, 7);
  put(b, 0, 7);
  go({ [a]: ping });
  const first = m.viewFor(b).ping;
  go({ [a]: ping, [b]: ping }, 10);
  assert.deepEqual(m.viewFor(a).ping, first);
  go({}, ticks(1));
  go({ [b]: ping });
  assert.equal(m.viewFor(a).ping?.by, b);
  go({}, ticks(1));
  go({ [b]: ping });
  assert.equal(m.viewFor(a).ping, undefined);
  go({}, ticks(1));
  go({ [a]: ping });
  assert.ok(m.viewFor(b).ping);
  leave(a);
  assert.equal(m.viewFor(b).ping, undefined);
  join(a);
  go({ [b]: ping });
  assert.ok(m.viewFor(a).ping);
  remove(b);
  assert.equal(m.viewFor(a).ping, undefined);
});

test('no ping from a solo player, during a countdown, or while waiting to respawn', () => {
  const solo = setup(2, { mode: FREE_FOR_ALL });
  solo.go({ 1: ping });
  assert.equal(solo.m.viewFor(1).ping, undefined);
  const { m, go } = setup(4, {}, field(), false);
  const [a, b] = idsOf(m, 0);
  go({ [a]: ping });
  assert.equal(m.viewFor(b).ping, undefined);
  while (m.phase.is('ready')) go();
  m.find(a)!.alive = false;
  go({ [a]: ping });
  assert.equal(m.viewFor(b).ping, undefined);
});
