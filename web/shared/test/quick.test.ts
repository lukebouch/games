import test from 'node:test';
import assert from 'node:assert/strict';
import { paintball, type PaintballMatch } from '../../games/paintball/match.ts';
import * as G from '../../games/paintball/rules.ts';
import { TICK, type RoomView } from '../protocol.ts';
import { fullest as choose, quickState } from '../server/quick.ts';
import { Room } from '../server/room.ts';

test('each public rotation deals every small map and team mode without consecutive repeats', () => {
  const playlist = paintball.playlist(() => 0.3);
  const small = G.MAP_NAMES.map((_, i) => i).filter(i => !G.LARGE.includes(i) && G.canPlay(i, G.TEAM_BATTLE));
  const games = Array.from({ length: small.length * 6 }, () => playlist.next().settings);
  for (const [key, options] of [
    ['map', small],
    ['mode', [G.TEAM_BATTLE, G.CAPTURE_FLAG, G.CAPTURE_HILL]],
  ] as const) {
    const sequence = games.map(s => s[key]);
    for (let i = 1; i < sequence.length; i++) assert.notEqual(sequence[i], sequence[i - 1]);
    for (let i = 0; i < sequence.length; i += options.length)
      assert.deepEqual(new Set(sequence.slice(i, i + options.length)), new Set(options));
  }
});

/** As the thread with the connections chooses, from what each room says of itself. */
const fullest = (rooms: Room[], game: string, from?: Room) =>
  choose(
    rooms.filter(r => r.playlist).map(room => ({ room, quick: quickState(room) })),
    game,
    from && { population: from.population, next: from.upNext! },
  )?.room;
const enter = (r: Room, token: string, send = (_: string) => {}) => {
  const p = r.join('Private', token, send);
  if (typeof p === 'string') throw new Error(p);
  return p;
};
test('public seats, late joins, reconnects, robot backfill and automatic rotation', () => {
  const r = Room.quick('one', paintball);
  const updates: RoomView[] = [];
  const first = enter(r, 'one', data => {
    const m = JSON.parse(data);
    if (m.t === 'room') updates.push(m.room);
  });
  assert.equal(r.host, 0);
  assert.equal(r.makeHost(first.id), false);
  r.call(first, true, false);
  assert.ok(!first.voice && !first.asking);
  r.toSetup(first);
  assert.equal(r.phase, 'match');
  const m = r.match as PaintballMatch;
  assert.equal(m.seats.robots.length, 7);
  const other = Room.quick('two', paintball);
  enter(other, 'other');
  const second = enter(r, 'two');
  assert.notEqual(m.find(first.id)!.team, m.find(second.id)!.team);
  const rooms = [new Room('ABC', [paintball]), other, r];
  assert.equal(fullest(rooms, 'paintball'), r);
  r.leave(second);
  r.tick();
  assert.equal(enter(r, 'two'), second);
  assert.equal(m.seats.robots.length, 6);
  for (let n = 3; n <= 8; n++) enter(r, String(n));
  assert.equal(m.seats.robots.length, 0);
  assert.equal(fullest(rooms, 'paintball'), other);
  r.leave(second, true);
  r.tick();
  assert.equal(m.seats.robots.length, 1);
  assert.equal(m.players.length, 8);
  assert.equal(m.players.filter(p => p.team === G.RED).length, 4);
  m.phase.enter('play', G.ticks(30));
  assert.equal(fullest(rooms, 'paintball'), other);
  m.result = 'Done';
  r.tick();
  r.tick();
  assert.equal(updates.at(-1)?.next?.seconds, 12);
  const label = updates.at(-1)!.next!.label;
  for (let i = 0; i < 12 / TICK; i++) r.tick();
  assert.equal(r.matches, 2);
  assert.equal(r.phase, 'match');
  assert.notEqual(r.settings.map, m.map);
  assert.notEqual(r.settings.mode, m.settings.mode);
  assert.ok(label.includes(G.MAP_NAMES[r.settings.map]));
  assert.equal((r.match as PaintballMatch).players.length, 8);
});

test('a group can move only into its announced playlist entry, with space for everyone', () => {
  const game = { ...paintball, playlist: () => paintball.playlist(() => 0.25) };
  const source = Room.quick('source', game);
  const target = Room.quick('target', game);
  enter(source, 'first');
  enter(target, 'second');
  (source.match as PaintballMatch).result = 'Done';
  source.tick();
  assert.equal(fullest([source, target], 'paintball', source), undefined);
  (target.match as PaintballMatch).result = 'Done';
  for (let i = 0; i <= 12 / TICK; i++) target.tick();
  assert.equal(fullest([source, target], 'paintball', source), target);
  enter(source, 'late');
  assert.equal(fullest([source, target], 'paintball', source), undefined);
  for (let i = 0; i < 6; i++) enter(target, 'next' + i);
  assert.equal(fullest([source, target], 'paintball', source), undefined);
  for (let i = 0; i < 12 / TICK; i++) source.tick();
  assert.equal((source.match as PaintballMatch).seats.people.length, 2);
});
