import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spare, startTick } from '../../kit/spare.ts';
import type { ServerMsg } from '../../shared/protocol.ts';
import { Room, type Player } from '../../shared/server/room.ts';
import { views } from '../../shared/test/rooms.ts';
import { paintball, type PaintballMatch } from './match.ts';

/** A room of two on a map that nobody has learnt, with robots. */
function start(code: string, map: number) {
  const room = new Room(code, [paintball]);
  const got: ServerMsg[] = [];
  const come = (token: string, told: ServerMsg[] = got) =>
    room.join(token, token, s => told.push(JSON.parse(s))) as Player;
  const host = come(`${code}-1`);
  const friend = come(`${code}-2`, []);
  room.pick(host, 'paintball', { map, fill: 3 });
  room.start(host);
  const match = room.match as PaintballMatch;
  const robots = () => match.players.filter(p => p.bot);
  return { room, match, come, friend, got, robots };
}

test('people come late, drop out, come back and close rooms while maps are learnt', { timeout: 60_000 }, t => {
  t.after(() => (spare.left = Infinity));
  const a = start('AAA', 1);
  const b = start('BBB', 2);
  const c = start('CCC', 9);
  const rooms = new Set([a, b, c]);
  const go = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      const endTick = startTick();
      for (const { room } of rooms) room.tick();
      endTick();
    }
  };
  go(2);
  for (const { match } of rooms) assert.ok(!match.crew!.ground, 'there is nothing left to learn');

  // Room C closes, someone comes late to A, and someone in B drops out for a moment.
  rooms.delete(c);
  const seen: ServerMsg[] = [];
  const late = a.come('late', seen);
  b.room.leave(b.friend);
  go(2);
  assert.ok(!a.match.crew!.ground && a.match.phase.is('ready'));
  assert.ok(a.match.players.some(p => p.id === late.id));
  assert.ok(views(seen).length > 0, 'nothing to see for whoever came late');
  const again: ServerMsg[] = [];
  assert.equal(b.come('BBB-2', again).id, b.friend.id);
  go(2);
  assert.ok(views(again).length > 0, 'nothing to see for whoever came back');
  assert.ok(!b.match.players.find(p => p.id === b.friend.id)!.away);

  for (let i = 0; !a.match.crew!.ground || !b.match.crew!.ground; i++) {
    assert.ok(i < 5000, 'never learnt');
    go(1);
  }
  assert.ok(!c.match.crew!.ground, 'it went on with the map of a room that has closed');
  while (a.match.phase.is('ready') || b.match.phase.is('ready')) go(1);
  for (const { match, robots } of [a, b]) {
    const from = new Map(robots().map(p => [p.id, { ...p.body }]));
    go(120);
    const went = robots().filter(p => {
      const was = from.get(p.id);
      return was && Math.hypot(p.body.x - was.x, p.body.z - was.z) > 1;
    });
    assert.ok(went.length > from.size / 2, `${went.length} of ${from.size} robots went anywhere on map ${match.map}`);
  }
});
