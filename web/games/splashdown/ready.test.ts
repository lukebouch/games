// The next match's island, laid out while its room waits.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import v8 from 'node:v8';
import { runInNewContext } from 'node:vm';
import { finish } from '../../kit/steps.ts';
import { dice } from '../../kit/testing/match.ts';
import { Room, type Player } from '../../shared/server/room.ts';
import { ahead } from './ahead.ts';
import { Village } from './folk/village.ts';
import { hostOf, nobodyYet } from './host.ts';
import { island, isIsland } from './island.ts';
import { groundOf, layOut } from './layout.ts';
import { MAPS } from './maps.ts';
import { splashdown, type Splashdown } from './match.ts';
import type { Ahead } from './protocol.ts';
import { KEPT, MOST, prepare, prepared, take, type Ready } from './ready.ts';
import * as R from './rules.ts';
import { DAYS } from './skies/days.ts';
import { scoutToys } from './toys/toys.ts';
import { DAYS as TWISTS } from './twists/days.ts';
import { deal as dealTown } from './visitors/town.ts';

MAPS.forEach((_, map) => scoutToys(island(map), Infinity));
const settings = (s: Partial<R.Settings> = {}): R.Settings => ({ ...R.defaults(), ...s });
const dealt = (s: Partial<R.Settings> = {}): Ahead => ahead.deal(settings(s), {});
const people = [1, 2, 3].map(id => ({ id, name: `P${id}`, color: id - 1, connected: true }));
const context = (s: R.Settings, day?: Ahead, failed?: (e: unknown) => void) => ({
  settings: s,
  players: () => people,
  music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 } as never,
  ...(day && { ahead: day }),
  ...(failed && { failed }),
});
const start = (s: R.Settings, day?: Ahead, failed?: (e: unknown) => void) =>
  splashdown.start(context(s, day, failed)) as unknown as Splashdown;
/** Every kind of day on every island, with all the surprises and sizes of team among them. */
const EVERY = MAPS.flatMap((_, map) =>
  DAYS.map((_, sky) => {
    const n = map * DAYS.length + sky;
    return { n, s: settings({ map, sky, twist: n % TWISTS.length, party: n % 3, fill: n % 2 }) };
  }),
);
/**
 * Puts something in place of another for a test. Not as a mock, which would keep each call, whoever made it and all that
 * they had, for as long as the test.
 */
function swap<T extends object, K extends keyof T>(t: TestContext, on: T, key: K, to: T[K]) {
  const was = on[key];
  t.after(() => void (on[key] = was));
  on[key] = to;
}
/** Has everything that is up to chance go by these dice from now on. */
function roll(t: TestContext) {
  let dealt = Math.random;
  swap(t, Math, 'random', () => dealt());
  return (n: number) => void (dealt = dice(n));
}
/** A clock that goes on only a little each time it is read, so that what fits in a slice doesn't go by the computer. */
function slow(t: TestContext, each = 0.02) {
  let now = 1e6;
  swap(t, performance, 'now', () => (now += each));
  return { on: (ms: number) => void (now += ms) };
}
/** Everything there is on it, as everybody is told, and what it is all standing on. */
function shown({ ground, layout }: Pick<Ready, 'ground' | 'layout'>) {
  const { world, ring, town, states } = ground;
  const { flight, day, loot, smocks, opened } = layout;
  const views = opened.parts.map(p => p.view());
  return JSON.stringify([town, states, ring, flight, day, loot, [...smocks], views, world.posts, world.boxes.length]);
}
/** The islanders ask who is playing before anybody is. Gives how often they did. */
function breakFolk(t: TestContext) {
  const { litter } = Village.prototype;
  let times = 0;
  swap(t, Village.prototype, 'litter', function (this: Village) {
    times++;
    if (this.host.players) litter.call(this);
  });
  return () => times;
}

test('on every kind of day and island it comes out the same with nobody there as with a match full of people', () => {
  for (const { n, s } of EVERY) {
    const day = dealt(s);
    const early = finish(prepared(day, { minutes: s.minutes, twist: s.twist, teams: s.party !== R.SOLO }, dice(n)));
    const m = start(settings({ map: s.map, fill: 3 }));
    early.begin(m);
    const rnd = dice(n);
    const field = island(s.map);
    const town = isIsland(field) ? dealTown(rnd) : [];
    const ground = finish(groundOf({ field, sky: day.sky, states: day.dress, town }, s, rnd));
    const host = hostOf(() => m, { ...ground, teams: s.party !== R.SOLO, rnd });
    assert.ok(m.players.length > 3);
    assert.equal(shown(early), shown({ ground, layout: finish(layOut(ground, s, host)) }), `day ${s.sky} on ${s.map}`);
  }
});

test('on every kind of day and island, a part that asks who is playing too early has the match laid out as it starts', t => {
  const why = /^Error: Asked for players before there was a match$/;
  const asked = breakFolk(t);
  const { now } = performance;
  const rolls = roll(t);
  for (const { n, s } of EVERY) {
    const day = dealt(s);
    rolls(n);
    const usual = start(s, { ...day }).view();
    // Found out while it waits, and by a match that starts before then.
    const failed: string[] = [];
    swap(t, performance, 'now', () => 1e9 + n * 100);
    assert.throws(() => prepare(day, s, true), why);
    assert.equal(prepare(day, s, true), true, 'it isn’t tried again');
    const soon = { ...day };
    performance.now = now;
    prepare(soon, s, false);
    for (const its of [day, soon]) {
      rolls(n);
      const m = start(s, its, e => {
        failed.push(String(e));
        // What went into the island that broke is of no matter to the match.
        rolls(n);
      });
      assert.deepEqual(m.view(), usual);
    }
    assert.equal(failed.length, 1);
    assert.match(failed[0], why);
  }
  assert.ok(asked() >= EVERY.length * 5);
});

test('nothing can be asked of a match before there is one, but how it begins', () => {
  const m = nobodyYet();
  const first = start(settings());
  assert.deepEqual([m.ticks, m.phase], [first.ticks, first.phase]);
  const host = hostOf(() => m, first);
  const real = first.host();
  const known = ['world', 'teams', 'ring', 'rnd', 'ticks', 'played', 'left', 'over', 'inside', 'surge', 'nature'];
  const p = first.players[0];
  for (const key of Object.keys(real) as (keyof typeof real)[]) {
    if (known.includes(key)) continue;
    assert.throws(
      () => {
        const ask = host[key] as unknown;
        if (typeof ask === 'function') Array.from((ask as (...of: unknown[]) => Iterable<unknown>)(p, p, p) ?? []);
      },
      /before there was a match/,
      key,
    );
  }
  assert.throws(() => Object.assign(m, { sight: 1 }), /before there was a match/);
});

test('a room whose island breaks says so once and goes on, as do the others, and its match starts', t => {
  breakFolk(t);
  const clock = slow(t);
  const logged: string[] = [];
  const rooms = ['ONE', 'TWO'].map(
    code => new Room(code, [splashdown], undefined, (_, event) => logged.push(`${code} ${event}`)),
  );
  const hosts = rooms.map(r => r.join('a', 'ta', () => {}) as Player);
  rooms.forEach((r, i) => {
    r.pick(hosts[i], 'splashdown');
    r.configure(hosts[i], 'fill', 0);
  });
  for (let i = 0; i < 200; i++) {
    for (const r of rooms) r.tick();
    clock.on(16);
  }
  const failed = () => logged.filter(l => l.includes('failed'));
  assert.deepEqual(failed().sort(), ['ONE ahead.failed', 'TWO ahead.failed']);
  rooms.forEach((r, i) => r.start(hosts[i]));
  for (let i = 0; i < 10; i++) for (const r of rooms) r.tick();
  for (const r of rooms) assert.equal((r.match as unknown as Splashdown).players.length, 1);
  assert.equal(failed().length, 2);
});

test('a room that couldn’t be dealt a day gets ready without, and its match deals its own', t => {
  t.mock.method(splashdown.ahead!, 'deal', () => {
    throw new Error('no days');
  });
  const logged: string[] = [];
  const room = new Room('TST', [splashdown], undefined, (_, event) => logged.push(event));
  const a = room.join('a', 'ta', () => {}) as Player;
  room.pick(a, 'splashdown');
  room.configure(a, 'fill', 0);
  for (let i = 0; i < 30; i++) room.tick();
  room.start(a);
  for (let i = 0; i < 5; i++) room.tick();
  assert.ok(DAYS[(room.match as unknown as Splashdown).sky]);
  assert.deepEqual(
    logged.filter(l => l.includes('failed')),
    ['ahead.failed'],
  );
});

test('a match goes on with what was laid out for it, whoever turns up', () => {
  for (const { s: any } of EVERY.filter(({ n }) => n % 5 === 0)) {
    // With robots against them, or it would be over as it began for a team that has nobody to play.
    const s = { ...any, fill: 1 };
    const day = dealt(s);
    prepare(day, s, true);
    const m = start(s, day);
    assert.equal(take(day, s), undefined, 'what is taken is gone');
    const seen = m.view();
    assert.deepEqual([seen.sky[0], seen.dress], [day.sky, day.dress]);
    // Its parts know this match's people, and that time goes by.
    const host = (m.parts[0] as unknown as { host?: { ticks: number; players: unknown } }).host;
    for (let i = 0; i < 700; i++) m.tick();
    if (host) assert.deepEqual([host.ticks, host.players], [m.ticks, m.players]);
    assert.ok(m.phase.is('play') && m.view().aloft > 0);
  }
});

test('laid out a little at a time, or all at once as it starts, it is the same island for the same dice', t => {
  const s = settings({ sky: 11, twist: 2 });
  const day = dealt(s);
  const m = start(s);
  const clock = slow(t, 0.2);
  const rolls = roll(t);
  const seen = [1, 10, Infinity].map(ticks => {
    rolls(77);
    const its = { ...day };
    let done = false;
    for (let i = 0; i < ticks && !done; i++, clock.on(16)) done = prepare(its, s, true);
    assert.equal(done, ticks === Infinity);
    const ready = take(its, s)!;
    ready.begin(m);
    return shown(ready);
  });
  assert.ok(seen[0].length > 10_000);
  assert.equal(seen[1], seen[0]);
  assert.equal(seen[2], seen[0]);
});

test('it is only for the settings it was laid out by, and those that have no part in it change nothing', () => {
  const s = settings();
  for (const other of [{ minutes: 13 }, { twist: 3 }, { party: R.SOLO }]) {
    const day = dealt();
    prepare(day, s, true);
    assert.equal(take(day, { ...s, ...other }), undefined);
    // Changed in time, it is laid out again.
    const next = dealt();
    prepare(next, s, true);
    prepare(next, { ...s, ...other }, true);
    assert.ok(take(next, { ...s, ...other }));
  }
  const day = dealt();
  prepare(day, s, true);
  assert.ok(take(day, { ...s, fill: 0, skill: 2, mode: R.INFEST, party: R.SIDES }));
  assert.equal(take(day, s), undefined, 'one is only for one match');
  assert.equal(take(undefined, s), undefined);
});

test('it waits for a tick that is less busy, and for the toys', t => {
  const clock = slow(t, 0.5);
  const s = settings({ map: 1 });
  const day = dealt(s);
  for (let i = 0; i < 9; i++, clock.on(16)) assert.equal(prepare(day, s, true, 9), false);
  assert.equal(take(day, s), undefined);
  let i = 0;
  for (; !prepare(day, s, false, 1); i++) clock.on(16);
  assert.ok(i > 1);
  assert.equal(prepare(day, s, true, 1), false, 'there was more to do');
});

test('only a few are kept, for the rooms that were dealt a match last, and the rest are laid out as they start', () => {
  const s = settings();
  const days = Array.from({ length: MOST + 2 }, () => dealt());
  // Every room goes on asking.
  for (let i = 0; i < 3; i++) for (const day of days) prepare(day, s, true);
  assert.deepEqual(
    days.map(day => !!take(day, s)),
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
  prepare(next, s, true);
  assert.deepEqual(
    [next, days[0], days[2]].map(day => !!take(day, s)),
    [true, true, true],
  );
});

test('a room that waits very long lets go of it, and none is begun when the thread is short of memory', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const s = settings();
  const [day, changed, late] = [dealt(), dealt(), dealt()];
  prepare(day, s, true);
  prepare(changed, s, true);
  t.mock.timers.tick(KEPT * 60_000 - 1);
  prepare(changed, { ...s, minutes: 13 }, true);
  t.mock.timers.tick(1);
  assert.equal(prepare(day, s, true), true, 'there is no more to do');
  assert.equal(take(day, s), undefined);
  assert.ok(take(changed, { ...s, minutes: 13 }), 'it goes by when that one was begun');
  const heap = v8.getHeapStatistics();
  t.mock.method(v8, 'getHeapStatistics', () => ({ ...heap, used_heap_size: heap.heap_size_limit * 0.8 }));
  assert.equal(prepare(late, s, true), true);
  assert.equal(take(late, s), undefined);
  assert.ok(start(s, late).view());
});

test('many rooms that idle take the memory of a few, and give it back once they close', async t => {
  v8.setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc') as () => void;
  const clock = slow(t);
  /** MB of lists of numbers, which are most of what an island is, after what nobody holds is gone. */
  const held = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise(r => setImmediate(r));
      gc();
    }
    return process.memoryUsage().arrayBuffers / 2 ** 20;
  };
  /** Opens rooms that wait, which only `rooms` holds on to. */
  const open = (rooms: Room[], n: number, ticks = 400) => {
    for (let i = 0; i < n; i++) {
      const room = new Room(`R${i}`, [splashdown]);
      const a = room.join('a', 'ta', () => {}) as Player;
      room.pick(a, 'splashdown');
      room.configure(a, 'fill', 0);
      rooms.push(room);
    }
    for (let i = 0; i < ticks; i++, clock.on(16)) for (const r of rooms) r.tick();
  };
  // What every match on the thread shares is worked out first.
  const rooms: Room[] = [];
  open(rooms, 1);
  rooms.length = 0;
  const before = await held();
  open(rooms, 1);
  const one = (await held()) - before;
  rooms.length = 0;
  open(rooms, 12);
  const many = (await held()) - before;
  // Closed, and another too that was only halfway.
  rooms.length = 0;
  open(rooms, 1, 5);
  rooms.length = 0;
  const after = (await held()) - before;
  t.diagnostic(`${one.toFixed()} MB for one, ${many.toFixed()} for 12, ${after.toFixed()} once closed`);
  // Some islands take more than others, but never so much that three of them come near to twelve.
  assert.ok(one > 20 && many < one * (MOST + 2) && after < one * 0.5);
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
  // The thread is gone halfway, and its room comes back on another, where nothing of it is ready.
  room.toSetup(a);
  ticks(5);
  const back = Room.restore(room.save(), [splashdown]);
  const again = back.join('a', 'ta', () => {}) as Player;
  back.tick();
  back.start(again);
  assert.equal((back.match as unknown as Splashdown).ring.s, 7 * 60 * 0.7);
});
