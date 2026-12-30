import test from 'node:test';
import assert from 'node:assert/strict';
import { paintball } from '../../games/paintball/match.ts';
import { CODE, MAX_PLAYERS, MAX_SPECTATORS } from '../protocol.ts';
import { LIMITS } from '../server/limits.ts';
import { quiet } from '../server/log.ts';
import { RoomManager } from '../server/rooms.ts';
import { fake } from './rooms.ts';

const options = { draining: () => false, playable: () => [paintball], log: quiet, keep: () => 'journal' };
function ok<T>(result: T | string | Promise<T | string>): T {
  if (result instanceof Promise) assert.fail('it had to ask');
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

test('an admin can post to an empty room before spectators arrive, without replacing an existing room', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const rooms = new RoomManager(options);
  const input = { code: 'ABC', text: '  Starting at 7! ', hours: 2 } as const;
  const messages: string[] = [];
  ok(rooms.wait('ABC', room => messages.push(room.lobbyMessage)));
  const room = ok(rooms.createForAdmin(input, 'ip'));
  assert.deepEqual(messages, ['Starting at 7!']);
  assert.deepEqual([room.population, room.host, room.keepOpenUntil], [0, 0, 7201000]);
  assert.match(String(rooms.createForAdmin({ ...input, text: 'changed' }, 'ip')), /already in use/);
  assert.equal(room.lobbyMessage, 'Starting at 7!');
  assert.equal(ok(rooms.joinOrCreate('ABC', 'ip')).created, false);
  room.empty = 7199;
  t.mock.timers.tick(7199000);
  rooms.closeIfEmpty(room);
  assert.equal(rooms.get('ABC'), room);
  assert.deepEqual(rooms.save(), [room.save()]);
  t.mock.timers.tick(1000);
  rooms.closeIfEmpty(room);
  assert.equal(rooms.size, 0);
  const paused = new RoomManager({ ...options, draining: () => true });
  assert.match(String(paused.createForAdmin(input, 'ip')), /paused for an update/);
});

test('persistent rooms wait for an admin, including after the host leaves, and allow an explicit handover', () => {
  const rooms = new RoomManager(options);
  const room = ok(rooms.createForAdmin({ code: '', text: 'Wait', hours: 'manual' }, 'ip'));
  assert.match(room.code, CODE);
  const join = (name: string, admin = false) => ok(room.join(name, name, () => {}, undefined, false, admin));
  const guest = join('guest');
  room.call(guest, true, false);
  room.pick(guest, 'paintball');
  room.tick();
  assert.deepEqual([room.host, room.game, guest.asking], [0, null, true]);
  assert.equal(room.setLobbyMessage(guest, 'No'), false);
  const first = join('first', true);
  const second = join('second', true);
  assert.equal(room.host, first.id);
  room.answer(first, guest.id, true);
  room.leave(first);
  room.tick();
  assert.equal(room.host, first.id);
  assert.equal(join('first', true), first);
  room.leave(first, true);
  room.tick();
  assert.equal(room.host, second.id);
  room.leave(second, true);
  room.tick();
  assert.equal(room.host, 0, 'even a trusted guest cannot inherit the role');
  const next = join('next', true);
  room.handOver(next, guest.id);
  room.tick();
  assert.equal(room.host, guest.id);
  room.leave(guest, true);
  room.tick();
  assert.equal(room.host, next.id);
  join('next', false);
  assert.equal(room.host, 0, 'the same token without admin sign-in cannot keep the role');
  assert.ok(rooms.release(room));
  assert.equal(rooms.get(room.code), room);
  assert.equal(room.host, 0);
  room.leave(next, true);
  room.tick();
  room.empty = 61;
  rooms.closeIfEmpty(room);
  assert.equal(rooms.size, 0);
});

test('one place stays free for the first admin, and a manual hold can be released early', () => {
  const rooms = new RoomManager(options);
  const input = { code: 'ABC', hours: 'manual', text: '' } as const;
  const room = ok(rooms.createForAdmin(input, 'ip'));
  room.empty = 86400;
  rooms.closeIfEmpty(room);
  assert.equal(rooms.get('ABC'), room);
  assert.ok(rooms.release(room));
  assert.equal(rooms.size, 0);
  const next = ok(rooms.createForAdmin(input, 'ip'));
  assert.equal(rooms.release(room), false);
  for (let i = 0; i < MAX_PLAYERS - 1; i++) ok(next.join('Guest', String(i), () => {}));
  assert.equal(
    next.join('Extra', 'extra', () => {}),
    'That room is full.',
  );
  const admin = ok(next.join('Admin', 'admin', () => {}, undefined, false, true));
  assert.equal(next.host, admin.id);
  const normal = ok(rooms.createForAdmin({ ...input, code: '', hours: 0 }, 'ip'));
  const guest = ok(normal.join('Guest', 'guest', () => {}));
  assert.equal(normal.host, guest.id);
  assert.equal(rooms.release(normal), false);
});

test('a game code opens the locked games in that room, for whoever is host, also after a restart', () => {
  const locked = { codes: ['KAZOO'], games: [fake('secret', [1, 8])] };
  const rooms = new RoomManager({ ...options, locked });
  const { room } = ok(rooms.joinOrCreate('ABC', 'ip'));
  const host = ok(room.join('Host', 'host', () => {}));
  const guest = ok(room.join('Guest', 'guest', () => {}));
  room.pick(host, 'secret');
  assert.equal(room.game, null);
  assert.equal(rooms.unlock(room, guest, 'KAZOO'), undefined);
  assert.equal(rooms.unlock(room, host, 'WRONG'), 'wrong');
  assert.equal(rooms.unlock(room, host, ''), 'wrong');
  room.pick(host, 'secret');
  assert.equal(room.game, null);
  assert.equal(rooms.unlock(room, host, 'KAZOO'), 'open');
  room.handOver(host, guest.id);
  room.pick(guest, 'secret');
  assert.equal(room.save().game, 'secret');

  const other = ok(rooms.joinOrCreate('XYZ', 'ip')).room;
  const stranger = ok(other.join('Stranger', 'stranger', () => {}));
  other.pick(stranger, 'secret');
  assert.equal(other.game, null);

  const next = new RoomManager({ ...options, locked });
  next.restore(rooms.save());
  assert.equal(next.get('ABC')!.game?.info.id, 'secret');
  assert.deepEqual(next.get('ABC')!.save().unlocked, ['secret']);
  assert.equal(next.get('XYZ')!.save().unlocked, undefined);
});
