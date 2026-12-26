import test from 'node:test';
import assert from 'node:assert/strict';
import { paintball } from '../../games/paintball/match.ts';
import { CODE, MAX_SPECTATORS } from '../protocol.ts';
import { LIMITS } from '../server/limits.ts';
import { quiet } from '../server/log.ts';
import { RoomManager } from '../server/rooms.ts';

const options = { draining: () => false, playable: () => [paintball], log: quiet, keep: () => 'journal' };
function ok<T>(result: T | string): T {
  if (typeof result === 'string') assert.fail(result);
  return result;
}

test('existing rooms and reconnects bypass creation limits, closing releases the creator slot', () => {
  const rooms = new RoomManager(options);
  const { room, created } = ok(rooms.joinOrCreate('', 'ip'));
  assert.ok(created);
  assert.match(room.code, /^[A-HJ-NP-Z2-9]{3}$/);
  for (let i = 1; i < LIMITS.openRoomsPerIp; i++) ok(rooms.joinOrCreate('', 'ip'));
  assert.match(String(rooms.joinOrCreate('', 'ip')), /too many open rooms/);
  assert.deepEqual(rooms.joinOrCreate(room.code, 'ip', true), { room, created: false });
  room.empty = 60;
  rooms.closeIfEmpty(room);
  assert.equal(rooms.get(room.code), room);
  room.empty++;
  rooms.closeIfEmpty(room);
  assert.equal(rooms.joinOrCreate(room.code, 'ip', true), 'That room has closed.');
  const replacement = ok(rooms.joinOrCreate(room.code, 'ip')).room;
  rooms.crash(room, Error('late failure'));
  assert.equal(rooms.get(room.code), replacement);
});

test('waiting spectators can cancel, are notified once after join, and can wait again on crash', () => {
  const events: string[] = [];
  const rooms = new RoomManager({
    ...options,
    monitoring: {
      follow: r => events.push('open ' + r.code),
      close: r => events.push('close ' + r.code),
    },
  });
  const cancel = ok(rooms.wait('ABC', () => assert.fail()));
  for (let i = 1; i < MAX_SPECTATORS; i++) ok(rooms.wait('ABC', () => {}));
  assert.equal(typeof rooms.wait('ABC', () => {}), 'string');
  cancel();
  ok(
    rooms.wait('ABC', r => {
      events.push('watch ' + r.code);
      r.watch({
        send: () => {},
        close: () => {
          assert.equal(rooms.get('ABC'), undefined);
          ok(rooms.wait('ABC', next => events.push('again ' + next.code)));
        },
      });
    }),
  );
  const { room } = ok(rooms.joinOrCreate('ABC', 'ip'));
  assert.deepEqual(events, ['open ABC']);
  ok(room.join('A', 'token', () => {}));
  rooms.ready(room);
  rooms.ready(room);
  rooms.crash(room, Error('broken'));
  rooms.ready(ok(rooms.joinOrCreate('ABC', 'ip')).room);
  assert.deepEqual(events, ['open ABC', 'watch ABC', 'close ABC', 'open ABC', 'again ABC']);
});

test('Quick Play shares capacity, reuses matches and keeps reconnect seats until removed', () => {
  const rooms = new RoomManager(options);
  const { room, token } = ok(rooms.quick('ip', 'unknown'));
  assert.equal(token, undefined);
  assert.ok(!CODE.test(room.code));
  const p = ok(room.join('', 'token', () => {}));
  assert.equal(rooms.quickPlayers, 1);
  for (let i = 0; i < 199; i++) ok(rooms.joinOrCreate(String(i).padStart(3, '0'), String(i)));
  assert.equal(rooms.size, 200);
  assert.match(String(rooms.joinOrCreate('', 'ip')), /server is full/);
  assert.equal(ok(rooms.quick('ip', '')).room, room);
  room.leave(p);
  rooms.closeIfEmpty(room);
  assert.equal(rooms.quickPlayers, 0);
  assert.deepEqual(rooms.quick('ip', 'token'), { room, token: 'token' });
  room.leave(p, true);
  room.tick();
  rooms.closeIfEmpty(room);
  assert.equal(rooms.get(room.code), undefined);
});

test('closing frees slots but private and Quick Play creations still share the rate limit', () => {
  const rooms = new RoomManager(options);
  for (let i = 0; i < LIMITS.createsPer10Min; i++) {
    const { room } = ok(rooms.joinOrCreate('', 'ip'));
    room.empty = 61;
    rooms.closeIfEmpty(room);
  }
  assert.match(String(rooms.quick('ip', '')), /Too many new matches/);
  assert.match(String(rooms.joinOrCreate('', 'ip')), /Too many new rooms/);
});

test('restart only restores occupied private rooms and follows each restored room', () => {
  const rooms = new RoomManager(options);
  ok(rooms.joinOrCreate('XYZ', 'ip'));
  ok(ok(rooms.quick('ip', '')).room.join('', 'public', () => {}));
  const { room } = ok(rooms.joinOrCreate('ABC', 'ip'));
  ok(room.join('A', 'private', () => {}));
  const saved = rooms.save();
  assert.deepEqual(saved, [room.save()]);
  const followed: string[] = [];
  const next = new RoomManager({ ...options, monitoring: { follow: r => followed.push(r.code), close: () => {} } });
  next.restore(saved);
  assert.deepEqual(followed, ['ABC']);
  const back = ok(next.joinOrCreate('ABC', 'ip', true));
  assert.equal(back.created, false);
  assert.equal(back.room.players[0].token, 'private');
  assert.equal(back.room.population, 0);
});

test('a failed restore is logged without blocking the remaining rooms', () => {
  const source = new RoomManager(options);
  const { room } = ok(source.joinOrCreate('ABC', 'ip'));
  ok(room.join('A', 'token', () => {}));
  const saved = room.save();
  const failures: unknown[] = [];
  const rooms = new RoomManager({
    ...options,
    log: (_, event, fields) => {
      if (event === 'room.restore.failed') failures.push(fields?.room);
    },
  });
  rooms.restore([
    {
      ...saved,
      code: 'BAD',
      get players(): never {
        throw Error('broken');
      },
    },
    saved,
  ]);
  assert.deepEqual(failures, ['BAD']);
  assert.equal(rooms.size, 1);
  assert.ok(rooms.get('ABC'));
});

test('draining blocks only creation and does not charge rejected attempts against the creation limit', () => {
  let draining = true;
  const rooms = new RoomManager({ ...options, draining: () => draining });
  assert.equal(rooms.joinOrCreate('ABC', 'ip', true), 'That room has closed.');
  for (let i = 0; i < LIMITS.createsPer10Min; i++) {
    assert.match(String(rooms.joinOrCreate('', 'ip')), /paused for an update/);
    assert.match(String(rooms.quick('ip', '')), /paused for an update/);
  }
  assert.equal(rooms.size, 0);
  draining = false;
  const privateRoom = ok(rooms.joinOrCreate('ABC', 'ip')).room;
  const match = ok(rooms.quick('ip', '')).room;
  const player = ok(match.join('', 'token', () => {}));
  draining = true;
  assert.equal(ok(rooms.joinOrCreate('ABC', 'ip')).room, privateRoom);
  assert.equal(ok(rooms.joinOrCreate('ABC', 'ip', true)).room, privateRoom);
  assert.equal(ok(rooms.quick('ip', '')).room, match);
  match.leave(player);
  assert.deepEqual(rooms.quick('ip', 'token'), { room: match, token: 'token' });
  assert.equal(rooms.size, 2);
});
