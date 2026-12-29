import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { keepRooms, takeRooms } from '../server/restart.ts';
import { RESTORED_GRACE, Room, type Player, type SavedRoom } from '../server/room.ts';
import type { ServerGame } from '../server/match.ts';
import { TICK } from '../protocol.ts';

const game = (id: string): ServerGame => ({
  info: {
    id,
    name: id,
    tagline: '',
    about: '',
    players: [1, 8],
    settings: {
      size: {
        label: 'Size',
        value: 1,
        options: [
          [0, 'S'],
          [1, 'M'],
          [2, 'L'],
        ],
      },
    },
  },
  start: () => ({ result: null, tick() {}, input() {}, join() {}, leave() {}, remove() {}, view: () => ({}) }),
});
const games = [game('one'), game('two')];
const file = () => join(mkdtempSync(join(tmpdir(), 'rooms-')), 'rooms.json');
const run = (r: Room, s: number) => {
  for (let i = 0; i < s / TICK; i++) r.tick();
};

test('a room comes back with its host, players, seats, game and settings, everyone away, and a match on ends', () => {
  const r = new Room('ABC', games);
  const ann = r.join('Ann', 'a', () => {}) as Player;
  const bob = r.join('Bob', 'b', () => {}) as Player;
  r.pick(ann, 'two');
  r.configure(ann, 'size', 2);
  r.configureRoom(ann, 'radio', 0);
  r.handOver(ann, bob.id);
  r.call(bob, true, false);
  r.start(bob);
  const back = Room.restore(r.save(), games);
  assert.deepEqual(
    [back.code, back.host, back.game?.info.id, back.phase, back.settings],
    ['ABC', bob.id, 'two', 'setup', { size: 2 }],
  );
  assert.deepEqual(back.roomSettings, { proximity: 1, carry: 30, radio: 0, leveling: 1 });
  assert.deepEqual(
    back.players.map(p => [p.id, p.name, p.color, p.connected, !!p.trusted]),
    [
      [ann.id, 'Ann', ann.color, false, false],
      [bob.id, 'Bob', bob.color, false, true],
    ],
  );
  // The same key is the same seat, and the host stays host.
  const again = back.join('Bob', 'b', () => {}, undefined, true) as Player;
  assert.deepEqual([again.id, back.host], [bob.id, bob.id]);
  assert.equal((back.join('Cat', 'c', () => {}) as Player).id, 3, 'newcomers never take an old id');
});
test('a restored room waits longer than usual for its players, then closes', () => {
  const r = new Room('ABC', games);
  r.join('Ann', 'a', () => {});
  const back = Room.restore(r.save(), games);
  run(back, RESTORED_GRACE - 20);
  assert.deepEqual([back.players.length, back.empty <= 60], [1, true]);
  run(back, 30);
  assert.deepEqual([back.players.length, back.empty > 60], [0, true]);
});
test('a game that is gone, or settings it no longer has, are let go of', () => {
  const r = new Room('ABC', [game('gone'), ...games]);
  const ann = r.join('Ann', 'a', () => {}) as Player;
  r.pick(ann, 'gone');
  const saved = { ...r.save(), settings: { gone: { size: 0 }, one: { size: 9, odd: 1 } } } as SavedRoom;
  const back = Room.restore(saved, games);
  assert.deepEqual([back.game, back.phase], [null, 'pick']);
  back.join('Ann', 'a', () => {});
  back.pick(back.players[0], 'one');
  assert.deepEqual(back.settings, { size: 1 });
});
test('rooms kept are taken once, only while fresh, and only if they make sense', () => {
  const f = file();
  const r = new Room('ABC', games);
  r.join('Ann', 'a', () => {});
  keepRooms(f, [r.save(), { ...r.save(), code: 'bad code' }], 1000);
  assert.equal(statSync(f).mode & 0o777, 0o600);
  assert.deepEqual(
    takeRooms(f, 2000).map(s => s.code),
    ['ABC'],
  );
  assert.equal(existsSync(f), false);
  assert.deepEqual(takeRooms(f, 2000), []);
  keepRooms(f, [r.save()], 1000);
  assert.deepEqual(takeRooms(f, 1000 + 6 * 60_000), [], 'too old');
  writeFileSync(f, '{not json');
  assert.deepEqual(takeRooms(f), []);
});

test('an empty persistent room survives a server swap with its original deadline and message', () => {
  const f = file();
  const room = new Room('ABC', games);
  room.keepOpenUntil = 5000;
  room.setLobbyMessage('admin', 'At seven');
  const open = room.save();
  keepRooms(f, [open, { ...open, keepOpenUntil: undefined }, { ...open, keepOpenUntil: 1500 }], 1000);
  const saved = takeRooms(f, 2000);
  assert.deepEqual(saved, [open]);
  const back = Room.restore(saved[0], games);
  assert.deepEqual([back.keepOpenUntil, back.lobbyMessage, back.host], [5000, 'At seven', 0]);
  back.join('Guest', 'a', () => {});
  back.tick();
  assert.equal(back.host, 0);
  back.join('Admin', 'b', () => {}, undefined, false, true);
  const again = Room.restore(back.save(), games);
  again.join('Former admin', 'b', () => {});
  assert.equal(again.host, 0);
  const admin = again.join('Admin', 'c', () => {}, undefined, false, true) as Player;
  assert.equal(again.host, admin.id);
});
