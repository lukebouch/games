import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read } from '../server/messages.ts';
import { fake, setup } from './rooms.ts';

test('one public vote per guest, for a game on this shelf, without picking it', () => {
  const {
    room,
    ps: [host, a, b],
    seen,
    run,
    got,
  } = setup(3);
  const tally = () => {
    run(0.05);
    return seen(0).votes;
  };
  assert.deepEqual(tally(), {});
  room.vote(a, 'duo');
  room.vote(b, 'duo');
  assert.deepEqual(tally(), { [a.id]: 'duo', [b.id]: 'duo' });
  const n = got[0].length;
  room.vote(host, 'one');
  room.vote(a, 'duo');
  room.vote(b, 'locked');
  run(0.05);
  assert.equal(got[0].length, n);
  assert.equal(room.phase, 'pick');
  assert.equal(room.game, null);
  room.unlock([fake('locked', [1, 8])]);
  room.vote(b, 'locked');
  room.vote(a, '');
  assert.deepEqual(tally(), { [b.id]: 'locked' });
  assert.deepEqual(seen(1).votes, seen(0).votes);
  room.leave(b);
  room.vote(b, 'one');
  assert.deepEqual(tally(), {});
  assert.deepEqual(read(JSON.stringify({ t: 'vote', game: 'duo', id: b.id })), { t: 'vote', game: 'duo' });
  assert.equal(read('{"t":"vote"}'), null);
});

test('votes survive browsing but end when play starts or a voter takes over as host', () => {
  const {
    room,
    ps: [host, a, b],
    seen,
    run,
  } = setup(3);
  room.vote(a, 'one');
  room.vote(b, 'big');
  room.handOver(host, a.id);
  run(0.05);
  assert.deepEqual(seen(0).votes, { [b.id]: 'big' });
  room.pick(a, 'duo');
  room.vote(b, 'one');
  run(0.05);
  assert.equal(seen(0).votes, undefined);
  room.pick(a, '');
  run(0.05);
  assert.deepEqual(seen(0).votes, { [b.id]: 'big' });
  room.pick(a, 'duo');
  room.start(a);
  room.vote(host, 'one');
  room.toSetup(a);
  room.pick(a, '');
  run(0.05);
  assert.deepEqual(seen(0).votes, {});
});
