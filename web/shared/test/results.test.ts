import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RoomView, ServerMsg } from '../protocol.ts';
import { setup } from './rooms.ts';

test('only completed matches appear in the lobby, including the ones before a rematch', () => {
  const {
    room,
    ps: [host],
    seen,
    run,
    match,
  } = setup(2);
  room.pick(host, 'one');
  run(0.1);
  assert.equal(seen(0).results, undefined);
  room.start(host);
  run(72);
  match().result = 'Green wins!';
  run(2);
  assert.equal(seen(0).results, undefined);
  room.start(host);
  run(4);
  assert.equal(seen(1).results, undefined);
  match().result = 'Draw!';
  run(1);
  room.pick(host, 'duo');
  room.start(host);
  run(2);
  room.toSetup(host);
  run(0.1);
  const results = [
    { match: 2, game: 'one', result: 'Draw!', seconds: 4 },
    { match: 1, game: 'one', result: 'Green wins!', seconds: 72 },
  ];
  assert.deepEqual(seen(1).results, results);
  room.pick(host, '');
  let spectator: RoomView | undefined;
  room.watch({
    send(text) {
      const m: ServerMsg = JSON.parse(text);
      if (m.t === 'room') spectator = m.room;
    },
    close() {},
  });
  run(0.1);
  assert.deepEqual(spectator?.results, results);
  assert.deepEqual(seen(0).results, results);
  assert.equal('results' in room.save(), false);
});

test('the lobby keeps the latest eight finishes across games', () => {
  const {
    room,
    ps: [host],
    run,
    match,
    seen,
  } = setup(1);
  for (let n = 1; n <= 11; n++) {
    room.pick(host, n % 2 ? 'one' : 'big');
    room.start(host);
    match().result = 'Done ' + n;
    run(0.1);
  }
  room.toSetup(host);
  run(0.1);
  const entries = seen(0).results!;
  assert.deepEqual(
    entries.map(r => r.match),
    [11, 10, 9, 8, 7, 6, 5, 4],
  );
  assert.equal(entries[0].game, 'one');
  assert.equal(entries.at(-1)?.game, 'big');
});

test('a persistent room never hands the next group the last group’s results', () => {
  const {
    room,
    ps: [host],
    run,
    match,
    seen,
  } = setup(1);
  room.keepOpenUntil = 'manual';
  host.admin = true;
  room.pick(host, 'one');
  room.start(host);
  match().result = 'Orange wins!';
  run(0.1);
  assert.equal(seen(0).phase, 'ended');
  room.toSetup(host);
  run(0.1);
  assert.equal(seen(0).results, undefined);
});
