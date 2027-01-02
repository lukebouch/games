import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read } from '../server/messages.ts';
import { setup } from './rooms.ts';

test('a guest can get ready or change their mind, and the host can start without waiting', () => {
  const {
    room,
    ps: [host, a, b],
    run,
    seen,
  } = setup(3);
  run(0.05);
  assert.equal(seen(0).ready, undefined);
  room.pick(host, 'one');
  run(0.05);
  const { revision } = seen(1).ready!;
  room.ready(host, revision, true);
  room.ready(a, revision, true);
  room.ready(a, revision, true);
  room.ready(b, revision, true);
  run(0.05);
  assert.deepEqual(seen(0).ready!.ids, [a.id, b.id]);
  room.ready(a, revision, false);
  run(0.05);
  assert.deepEqual(seen(1).ready!.ids, [b.id]);
  room.leave(b);
  run(0.05);
  assert.deepEqual(seen(1).ready!.ids, []);
  room.start(host);
  run(0.05);
  assert.equal(seen(0).phase, 'match');
  assert.equal(seen(0).ready, undefined);
  room.toSetup(host);
  room.ready(a, revision, true);
  run(0.05);
  assert.deepEqual(seen(0).ready!.ids, []);
});

test('a late reply cannot put a guest down for a game or settings they have not seen', () => {
  const {
    room,
    ps: [host, a],
    run,
    seen,
  } = setup(2);
  room.pick(host, 'one');
  run(0.05);
  for (const change of [
    () => room.configure(host, 'size', 2),
    () => room.reset(host),
    () => {
      room.pick(host, '');
      room.pick(host, 'duo');
    },
  ]) {
    const { revision } = seen(0).ready!;
    room.ready(a, revision, true);
    room.configure(host, 'size', room.settings.size);
    room.configure(a, 'size', 0);
    room.configure(host, 'size', 42);
    run(0.05);
    assert.deepEqual(seen(0).ready, { revision, ids: [a.id] });
    change();
    room.ready(a, revision, true);
    run(0.05);
    assert.notEqual(seen(0).ready!.revision, revision);
    assert.deepEqual(seen(0).ready!.ids, []);
  }
  assert.equal(read('{"t":"ready","revision":1,"on":1}'), null);
  assert.equal(read('{"t":"ready","on":true}'), null);
});

test('the new host no longer counts as a ready guest, even after handing the room back', () => {
  const {
    room,
    ps: [host, a, b],
    run,
    seen,
  } = setup(3);
  room.pick(host, 'one');
  run(0.05);
  const { revision } = seen(0).ready!;
  room.ready(a, revision, true);
  room.ready(b, revision, true);
  room.handOver(host, a.id);
  run(0.05);
  assert.deepEqual(seen(1).ready, { revision, ids: [b.id] });
  room.handOver(a, host.id);
  run(0.05);
  assert.deepEqual(seen(0).ready, { revision, ids: [b.id] });
});
