// The next match's island, laid out while its room waits.
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../kit/testing/match.ts';
import { Room, type Player } from '../../shared/server/room.ts';
import { ahead } from './ahead.ts';
import { island } from './island.ts';
import { ISLAND, MAPS } from './maps.ts';
import { splashdown, type Splashdown } from './match.ts';
import type { Ahead } from './protocol.ts';
import { MOST, prepare, take } from './ready.ts';
import * as R from './rules.ts';
import { DAYS } from './skies/days.ts';
import { scoutToys } from './toys/toys.ts';

MAPS.forEach((_, map) => scoutToys(island(map), Infinity));
const settings = (s: Partial<R.Settings> = {}): R.Settings => ({ ...R.defaults(), ...s });
const dealt = (s: Partial<R.Settings> = {}): Ahead => ahead.deal(settings(s), {});
const people = [1, 2, 3].map(id => ({ id, name: `P${id}`, color: id - 1, connected: true }));
const start = (s: R.Settings, day?: Ahead) =>
  splashdown.start({
    settings: s,
    players: () => people,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 } as never,
    ...(day && { ahead: day }),
  });
/** Ticks go by in the lobby until it is all laid out, or that many. */
async function wait(day: Ahead, s: R.Settings, ticks = 1500) {
  for (let i = 0; i < ticks; i++) {
    prepare(day, s, true);
    if (i % 8 === 7) await new Promise(r => setTimeout(r, 9));
  }
}

test('on every day and island, a match goes on with what was laid out for it, whoever turns up', () => {
  DAYS.forEach((_, sky) => {
    const s = settings({ map: sky % 4 ? ISLAND : (sky / 4) % MAPS.length, sky, twist: sky % 14, party: sky % 3 });
    const day = dealt(s);
    prepare(day, s, true);
    const ready = take(day, s)!;
    prepare(day, s, true);
    const m = start(s, day);
    assert.notEqual(m.world, ready.ground.world, 'what is taken is gone');
    const seen = m.view();
    assert.deepEqual([seen.sky[0], seen.dress, m.players.length > 3], [sky, day.dress, true]);
    // Its parts know this match's people, and that time goes by.
    const host = (m.parts[0] as unknown as { host?: { ticks: number; players: unknown } }).host;
    for (let i = 0; i < 700; i++) m.tick();
    if (host) assert.deepEqual([host.ticks, host.players], [m.ticks, m.players]);
    assert.ok(m.phase.is('play') && m.view().aloft > 0);
  });
});

test('laid out a little at a time, or all at once as it starts, it is the same island for the same dice', async t => {
  const s = settings({ sky: 11, twist: 2 });
  const day = { map: ISLAND, sky: 11, dress: dealt({ sky: 11 }).dress };
  const seen: string[] = [];
  for (const ticks of [1, 40, 1500]) {
    const roll = t.mock.method(Math, 'random', dice(77));
    const its = { ...day };
    await wait(its, s, ticks);
    const { ground, layout } = take(its, s)!;
    roll.mock.restore();
    const { flight, day: twist, loot, opened } = layout;
    const { world, ring, town } = ground;
    const views = opened.parts.map(p => p.view());
    seen.push(JSON.stringify([ring, town, flight, twist, loot, views, world.posts, world.boxes.length]));
  }
  assert.ok(seen[0].length > 10_000);
  assert.equal(seen[1], seen[0]);
  assert.equal(seen[2], seen[0]);
});

test('it is only for the settings it was laid out by, and those that have no part in it change nothing', () => {
  const day = dealt();
  const s = settings();
  for (const other of [{ minutes: 13 }, { twist: 3 }, { party: R.SOLO }]) {
    prepare(day, s, true);
    assert.equal(take(day, { ...s, ...other }), undefined);
    // Changed in time, it is laid out again.
    prepare(day, s, true);
    prepare(day, { ...s, ...other }, true);
    assert.equal(take(day, s), undefined);
  }
  prepare(day, s, true);
  assert.ok(take(day, { ...s, fill: 0, skill: 2, mode: R.INFEST, party: R.SIDES }));
  assert.equal(take(day, s), undefined, 'one is only for one match');
  assert.equal(take(undefined, s), undefined);
});

test('only a few are kept, for the rooms that were dealt a match last, and the rest are laid out as they start', () => {
  const s = settings();
  const days = Array.from({ length: MOST + 2 }, () => dealt());
  // Every room goes on asking.
  for (let i = 0; i < 3; i++) for (const day of days) prepare(day, s, true);
  const kept = days.map(day => !!take(day, s));
  assert.deepEqual(
    kept,
    days.map((_, i) => i >= 2),
  );
  assert.ok(start(s, days[0]).view());
});

test('a match that has started makes room for another to wait', () => {
  const s = settings();
  const days = Array.from({ length: MOST }, () => dealt());
  for (const day of days) prepare(day, s, true);
  assert.ok(take(days[1], s));
  const next = dealt();
  for (const day of [next, days[0], days[2]]) prepare(day, s, true);
  assert.deepEqual(
    [next, ...days].map(day => !!take(day, s)),
    [true, true, false, true],
  );
});

test('one that cannot be laid out leaves the room as it was, and its match to be tried when it starts', t => {
  const said = t.mock.method(console, 'error', () => {});
  const day = dealt();
  const roll = mock.method(Math, 'random', () => {
    throw new Error('no dice');
  });
  prepare(day, settings(), true);
  roll.mock.restore();
  prepare(day, settings(), true);
  assert.equal(said.mock.callCount(), 1);
  assert.equal(take(day, settings()), undefined);
  assert.ok(start(settings(), day).view());
});

test('a room starts on what it laid out: with settings changed and people gone or back at the last moment, and again after', () => {
  const room = new Room('TST', [splashdown]);
  const [a, b, c] = ['a', 'b', 'c'].map(n => room.join(n, `t${n}`, () => {}) as Player);
  const ticks = (n: number) => {
    for (let i = 0; i < n; i++) room.tick();
  };
  const begin = () => {
    room.start(a);
    const m = room.match as unknown as Splashdown;
    ticks(4);
    return m;
  };
  room.pick(a, 'splashdown');
  room.configure(a, 'fill', 0);
  ticks(30);
  // One drops and is back, another is gone, and somebody new comes in, all in the tick it starts.
  room.leave(b);
  room.leave(c, true);
  assert.equal(
    room.join('b', 'tb', () => {}),
    b,
  );
  const d = room.join('d', 'td', () => {}) as Player;
  const first = begin();
  assert.deepEqual(
    first.players.map(p => p.id),
    [a.id, b.id, d.id],
  );
  room.leave(b);
  assert.ok(first.find(b.id)!.away);
  room.toSetup(a);
  ticks(30);
  room.configure(a, 'minutes', 7);
  room.configure(a, 'map', 1);
  room.configure(a, 'sky', 2);
  const second = begin();
  assert.deepEqual([second.settings.minutes, second.settings.map, second.sky, second.ring.s], [7, 1, 2, 7 * 60 * 0.7]);
  second.result = 'done';
  ticks(30);
  const third = begin();
  assert.ok(third !== second && third.world !== second.world && third.world.under === island(1));
});
