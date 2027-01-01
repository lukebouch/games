import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_QUEUE } from '../protocol.ts';
import { read } from '../server/messages.ts';
import { Room } from '../server/room.ts';
import { fake, setup } from './rooms.ts';

test('a host can queue unlocked games and repeat them. Stale saves never overwrite a newer plan', () => {
  const {
    room,
    ps: [host, guest, admin],
    run,
    seen,
  } = setup(3);
  admin.admin = true;
  room.queueGames(guest, 0, ['one']);
  room.queueGames(host, 0, ['duo', 'locked']);
  room.queueGames(host, 0, Array(MAX_QUEUE + 1).fill('one'));
  run(0.1);
  assert.deepEqual(seen(1).queue, { revision: 0, games: [] });
  room.unlock([fake('locked', [1, 8])]);
  room.queueGames(host, 0, ['locked', 'one', 'one']);
  room.queueGames(admin, 0, []);
  run(0.1);
  assert.deepEqual(seen(0).queue, { revision: 1, games: ['locked', 'one', 'one'] });
  assert.deepEqual(seen(2).queue, seen(0).queue);
  room.handOver(host, guest.id);
  room.queueGames(host, 1, []);
  run(0.1);
  assert.equal(seen(1).queue!.games.length, 3);
  room.queueGames(admin, 1, ['duo', 'one']);
  run(0.1);
  assert.deepEqual(seen(1).queue, { revision: 2, games: ['duo', 'one'] });
  room.queueGames(guest, 2, []);
  run(0.1);
  assert.deepEqual(seen(0).queue, { revision: 3, games: [] });
});

test('only a successful start of the first game advances the queue, including rematches', () => {
  const {
    room,
    ps: [host],
    run,
    seen,
    match,
  } = setup(1);
  room.queueGames(host, 0, ['duo', 'one', 'one', 'big']);
  room.pick(host, 'duo');
  room.start(host); // short a player
  room.pick(host, '');
  room.pick(host, 'big');
  room.start(host);
  room.queueGames(host, 1, []);
  run(0.1);
  assert.equal(seen(0).queue, undefined);
  room.toSetup(host);
  run(0.1);
  assert.deepEqual(seen(0).queue!.games, ['duo', 'one', 'one', 'big']);
  room.queueGames(host, 1, ['one', 'one', 'big']);
  room.pick(host, 'one');
  room.start(host);
  match().result = 'Finished';
  run(0.1);
  assert.equal(seen(0).phase, 'ended');
  assert.deepEqual(seen(0).queue, { revision: 3, games: ['one', 'big'] });
  room.start(host);
  room.toSetup(host);
  run(0.1);
  assert.deepEqual(seen(0).queue, { revision: 4, games: ['big'] });
});

test('the queue survives a server restart and forgets games no longer on offer', () => {
  const {
    room,
    ps: [host],
  } = setup(1);
  room.queueGames(host, 0, ['duo', 'one', 'duo', 'one']);
  const saved = room.save();
  const restored = Room.restore(saved, [fake('one', [1, 8])]);
  assert.deepEqual(restored.save().queue?.games, ['one', 'one']);
  assert.deepEqual(saved.queue?.games, ['duo', 'one', 'duo', 'one']);
  assert.doesNotThrow(() => Room.restore({ ...saved, queue: undefined }, []));
});

test('Quick Play sticks to its own rotation, even with an admin in the room', () => {
  const game = fake('one', [1, 8]);
  const room = Room.quick('TST', {
    ...game,
    playlist: () => ({ capacity: 8, next: () => ({ settings: { size: 2 }, label: 'One' }) }),
  });
  const admin = room.join('Admin', 'one', () => {}, undefined, false, true);
  assert.ok(typeof admin !== 'string');
  room.queueGames(admin, 0, ['one']);
  assert.equal(room.save().queue, undefined);
});

test('the queue message bounds the list and requires a revision', () => {
  const q = { t: 'queue', games: ['one', 'two'], revision: 0 };
  assert.deepEqual(read(JSON.stringify(q)), q);
  for (const bad of [
    { games: [7] },
    { games: [''] },
    { games: Array(MAX_QUEUE + 1).fill('one') },
    { revision: 1.1 },
    { revision: -1 },
    { revision: undefined },
  ]) {
    assert.equal(read(JSON.stringify({ ...q, ...bad })), null);
  }
});
