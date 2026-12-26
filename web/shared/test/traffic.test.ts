import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, type Player } from '../server/room.ts';
import { Traffic } from '../server/traffic.ts';

const socket = (bufferedAmount = 0) => ({ bufferedAmount, OPEN: 1 as const, readyState: 1 as 1 | 2 });
const enter = (room: Room, token = 'token') => room.join('Private', token, () => {}) as Player;

test('traffic counts payload bytes and complete messages, with one elapsed interval for all reads', () => {
  let now = 0;
  const traffic = new Traffic(() => now);
  const room = new Room('ABC', []);
  const p = enter(room);
  const ws = socket();
  traffic.join(ws, room, p);
  traffic.received(ws, Buffer.from('é🦊'));
  traffic.input(ws);
  now = 300;
  traffic.received(ws, [Buffer.from('α'), Buffer.from('b')]);
  traffic.received(ws, new ArrayBuffer(1));
  traffic.sent(ws, '⛵', false);
  traffic.sent(ws, 'a🙂', false);
  now = 1250;
  traffic.sample([room]);
  const player = traffic.player(room, p);
  const all = traffic.room(room);
  for (const m of [player, all]) {
    assert.deepEqual([m.bytesIn, m.messagesIn, m.bytesOut, m.messagesOut], [10, 3, 8, 2]);
    assert.deepEqual(
      [m.bytesInPerSecond, m.messagesInPerSecond, m.bytesOutPerSecond, m.messagesOutPerSecond],
      [8, 2.4, 6.4, 1.6],
    );
    assert.deepEqual([m.inputs, m.lastInputAt, m.lastReceivedAt], [1, 0, 300]);
    assert.ok(Object.values(m).every(v => v === null || Number.isFinite(v)));
  }
  traffic.sample([room]); // no time passed
  now += 200;
  assert.deepEqual(traffic.room(room), all);
  assert.deepEqual(traffic.player(room, p), player);
  traffic.sent(ws, 'again', false);
  assert.equal(traffic.player(room, p).bytesOutPerSecond, 6.4);
  now = 3750;
  traffic.sample([room]);
  assert.equal(traffic.room(room).bytesOutPerSecond, 2);
  assert.equal(traffic.player(room, p).messagesOutPerSecond, 0.4);
  assert.equal(traffic.player(room, p).bytesInPerSecond, 0);
  now += 1000;
  traffic.sample([room]);
  assert.equal(traffic.room(room).bytesOutPerSecond, 0);
  assert.equal(traffic.player(room, p).bytesOut, 13);
  assert.equal(player.bytesOut, 8); // an earlier snapshot stays put
});

test('spectators and TVs contribute to their current room, including live queues and answered heartbeats', () => {
  let now = 0;
  const traffic = new Traffic(() => now);
  const a = new Room('AAA', []);
  const b = new Room('BBB', []);
  const p = enter(a);
  const ws = socket(4);
  const fan = socket(5);
  const tv = socket(6);
  traffic.sent(tv, 'idle', false);
  traffic.join(ws, a, p);
  traffic.join(fan, a);
  traffic.join(tv, a);
  traffic.pong(ws); // unsolicited
  assert.equal(traffic.room(a).avgRttMs, null);
  for (const s of [ws, fan, tv]) {
    traffic.ping(s);
    traffic.sent(s, 'view', false);
    traffic.received(s, Buffer.from('request'));
    traffic.resync(s);
  }
  now = 20;
  traffic.pong(ws);
  now = 80;
  traffic.pong(ws);
  traffic.pong(tv);
  const all = traffic.room(a);
  const one = traffic.player(a, p);
  assert.deepEqual([all.queuedBytes, all.rttSamples, all.avgRttMs, all.maxRttMs], [15, 2, 50, 80]);
  assert.deepEqual([all.bytesOut, all.bytesIn, all.resyncRequests], [12, 21, 3]);
  assert.deepEqual([one.queuedBytes, one.rttMs, one.bytesOut, one.bytesIn, one.resyncRequests], [4, 20, 4, 7, 1]);
  traffic.ping(tv);
  traffic.join(tv, b);
  now += 50;
  traffic.pong(tv);
  tv.bufferedAmount = 7;
  traffic.sent(tv, 'hello', false);
  traffic.leave(fan, true);
  assert.equal(traffic.room(a).queuedBytes, 4);
  assert.equal(traffic.room(a).avgRttMs, 20);
  assert.equal(traffic.room(a).disconnections, 1);
  assert.equal(traffic.room(a).bytesOut, 12);
  assert.equal(traffic.room(b).bytesOut, 5);
  assert.equal(traffic.room(b).queuedBytes, 7);
  assert.equal(traffic.room(b).rttSamples, 0);
  assert.deepEqual(traffic.player(a, p), one);
  now = 1000;
  traffic.sample([a, b]);
  // What the TV and spectator were sent still counts after both have gone.
  assert.equal(traffic.room(a).bytesOutPerSecond, 12);
  assert.equal(traffic.player(a, p).bytesOutPerSecond, 4);
  assert.equal(traffic.room(b).bytesOutPerSecond, 5);
});

test('replacements and reconnects keep totals, while late callbacks cannot affect the new connection', () => {
  const traffic = new Traffic();
  const room = new Room('ABC', []);
  const p = enter(room);
  const old = socket(90);
  const current = socket(8);
  const back = socket(2);
  traffic.join(old, room, p);
  traffic.sent(old, 'first', false);
  traffic.ping(old);
  traffic.join(current, room, p);
  traffic.pong(old);
  traffic.received(old, Buffer.from('late'));
  traffic.input(old);
  traffic.sent(old, 'late', false);
  traffic.resync(old);
  traffic.blocked(old);
  traffic.leave(old, true);
  const m = traffic.player(room, p);
  assert.deepEqual(
    [m.queuedBytes, m.rttMs, m.bytesIn, m.bytesOut, m.inputs, m.resyncRequests, m.blockedViews],
    [8, null, 0, 5, 0, 0, 0],
  );
  assert.deepEqual([m.disconnections, m.reconnections], [0, 1]);
  traffic.sent(current, 'next', false);
  traffic.leave(current, true);
  traffic.leave(current, true);
  assert.equal(traffic.player(room, p).queuedBytes, 0);
  traffic.join(back, room, p);
  traffic.leave(back);
  traffic.leave(back, true);
  for (const n of [traffic.room(room), traffic.player(room, p)]) {
    assert.deepEqual([n.bytesOut, n.disconnections, n.reconnections, n.queuedBytes], [9, 1, 2, 0]);
  }
});

test('a Quick Play transfer and a reused room code start fresh even with the same player id', () => {
  const traffic = new Traffic();
  const a = new Room('quick-a', []);
  const b = new Room('quick-b', []);
  const ws = socket(3);
  const first = enter(a);
  const next = enter(b);
  assert.equal(first.id, next.id);
  traffic.join(ws, a, first);
  traffic.sent(ws, 'first', false);
  traffic.leave(ws);
  traffic.join(ws, b, next);
  traffic.sent(ws, 'next', false);
  assert.equal(traffic.player(a, first).bytesOut, 5);
  assert.equal(traffic.player(a, first).queuedBytes, 0);
  assert.equal(traffic.player(b, first).bytesOut, 0);
  assert.equal(traffic.player(b, next).bytesOut, 4);
  assert.equal(traffic.room(b).reconnections, 0);
  assert.equal(traffic.room(a).disconnections, 0);
  traffic.close(a);
  assert.equal(traffic.room(b).queuedBytes, 3);

  const old = new Room('ABC', []);
  const fresh = new Room('ABC', []);
  const tv = socket(9);
  traffic.join(tv, old);
  traffic.sent(tv, 'old', false);
  traffic.close(old);
  traffic.sent(tv, 'waiting', false);
  traffic.join(tv, fresh);
  traffic.close(old);
  traffic.sent(tv, 'new!', false);
  assert.equal(traffic.room(fresh).bytesOut, 4);
  assert.equal(traffic.room(fresh).queuedBytes, 9);
});

test('several slow checks cost one blocked view per connection per tick, and closing sockets send nothing', () => {
  const traffic = new Traffic();
  const room = new Room('ABC', []);
  const p = enter(room);
  const ws = socket();
  const fan = socket();
  traffic.join(ws, room, p);
  traffic.join(fan, room);
  traffic.blocked(ws);
  traffic.blocked(ws);
  traffic.blocked(fan);
  traffic.nextTick();
  traffic.blocked(ws);
  traffic.sent(ws, 'room', true);
  traffic.ping(ws);
  traffic.pong(ws);
  ws.readyState = 2;
  ws.bufferedAmount = 99;
  traffic.sent(ws, 'late', true);
  traffic.nextTick();
  traffic.blocked(ws);
  assert.equal(traffic.room(room).blockedViews, 3);
  assert.equal(traffic.room(room).queuedBytes, 0);
  assert.equal(traffic.room(room).rttSamples, 0);
  const m = traffic.player(room, p);
  assert.deepEqual(
    [m.blockedViews, m.slowSends, m.messagesOut, m.bytesOut, m.queuedBytes, m.rttMs],
    [2, 1, 1, 4, 0, null],
  );
});
