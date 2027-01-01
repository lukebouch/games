// What a game deals of the next match while the room waits for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ServerMsg, Settings } from '../protocol.ts';
import { Room, type Player } from '../server/room.ts';
import { inTurn } from '../server/simulation.ts';
import { Fake, fake } from './rooms.ts';

test('what is dealt of the next match while the room waits is told to all, is that match’s, and is dealt afresh for each', () => {
  let n = 0;
  const game = { ...fake('one', [1, 8]), ahead: { by: ['size'], deal: (s: Settings) => ({ n: ++n, size: s.size }) } };
  const room = new Room('TST', [game, fake('two', [1, 8])]);
  const heard: { ahead?: unknown }[] = [];
  const hear = (s: string) => {
    const m = JSON.parse(s) as ServerMsg;
    if (m.t === 'room') heard.push(m.room);
  };
  const told = () => {
    room.tick();
    room.tick();
    return heard.at(-1)!.ahead;
  };
  const a = room.join('p0', 't0', hear) as Player;
  assert.equal(told(), undefined);
  room.pick(a, 'one');
  assert.deepEqual(told(), { n: 1, size: 1 });
  // It holds until a setting it goes by changes, whoever comes and goes.
  room.configure(a, 'loud', 0);
  assert.deepEqual(told(), { n: 1, size: 1 });
  room.configure(a, 'size', 2);
  assert.deepEqual(told(), { n: 2, size: 2 });
  room.leave(a);
  assert.equal(room.join('p0', 't0', hear), a);
  room.watch({ send: hear, close() {} });
  assert.deepEqual(told(), { n: 2, size: 2 });
  room.start(a);
  assert.deepEqual((room.match as Fake).ctx.ahead, { n: 2, size: 2 });
  assert.equal(told(), undefined);
  // On the results, and after a match that was stopped.
  (room.match as Fake).result = 'done';
  room.tick();
  assert.deepEqual(told(), { n: 3, size: 2 });
  room.start(a);
  assert.deepEqual((room.match as Fake).ctx.ahead, { n: 3, size: 2 });
  room.toSetup(a);
  assert.deepEqual(told(), { n: 4, size: 2 });
  // Changed and started before anyone could be told.
  room.configure(a, 'size', 1);
  room.start(a);
  assert.deepEqual((room.match as Fake).ctx.ahead, { n: 5, size: 1 });
  room.toSetup(a);
  room.tick();
  room.pick(a, 'two');
  assert.equal(told(), undefined);
  room.start(a);
  assert.ok(!('ahead' in (room.match as Fake).ctx));
  // A room that comes back after a restart deals again.
  room.toSetup(a);
  room.pick(a, 'one');
  const back = Room.restore(room.save(), [game]);
  back.join('p0', 't0', hear);
  back.tick();
  back.tick();
  assert.deepEqual(heard.at(-1)!.ahead, { n: 7, size: 1 });
});

test('a room whose next match can’t be dealt says so once, and the match deals its own', () => {
  const deal = () => {
    throw new Error('no cards');
  };
  const logged: string[] = [];
  const room = new Room('TST', [{ ...fake('one', [1, 8]), ahead: { by: ['size'], deal } }], undefined, (_, event) =>
    logged.push(event),
  );
  const a = room.join('p0', 't0', () => {}) as Player;
  room.pick(a, 'one');
  for (let i = 0; i < 5; i++) room.tick();
  assert.deepEqual(
    logged.filter(e => e.startsWith('ahead')),
    ['ahead.failed'],
  );
  room.start(a);
  assert.ok(room.match && !('ahead' in (room.match as Fake).ctx));
});

test('a game that breaks getting ready is said to once for each match dealt, and the room goes on and starts', () => {
  const asked: unknown[][] = [];
  const prepare = (...of: unknown[]) => {
    asked.push(of.slice(1));
    throw new Error('not ready');
  };
  let n = 0;
  const game = { ...fake('one', [1, 8]), prepare, ahead: { by: ['size'], deal: () => ({ n: ++n }) } };
  const logged: string[] = [];
  const room = new Room('TST', [game, { ...fake('two', [1, 8]), prepare }], undefined, (_, event) =>
    logged.push(event),
  );
  const failed = () => logged.splice(0).filter(e => e === 'ahead.failed').length;
  const a = room.join('p0', 't0', () => {}) as Player;
  room.pick(a, 'one');
  for (let i = 0; i < 5; i++) room.tick(i);
  assert.deepEqual(
    asked.splice(0),
    Array.from({ length: 5 }, (_, i) => [{ n: 1 }, i]),
  );
  assert.equal(failed(), 1);
  room.configure(a, 'size', 2);
  for (let i = 0; i < 5; i++) room.tick();
  assert.equal(failed(), 1);
  room.start(a);
  assert.deepEqual((room.match as Fake).ctx.ahead, { n: 2 });
  (room.match as Fake).ctx.failed!(new Error('no good'));
  assert.equal(failed(), 1);
  room.toSetup(a);
  room.pick(a, 'two');
  for (let i = 0; i < 5; i++) room.tick();
  assert.equal(failed(), 1);
});

test('rooms with a match on take their turn before those that may be getting ready for one', () => {
  const rooms = ['A', 'B', 'C', 'D'].map(code => new Room(code, [fake('one', [1, 8])]));
  for (const r of [rooms[1], rooms[3]]) {
    const a = r.join('p0', 't0', () => {}) as Player;
    r.pick(a, 'one');
    r.start(a);
  }
  assert.deepEqual(
    inTurn(rooms).map(r => r.code),
    ['B', 'D', 'A', 'C'],
  );
});
