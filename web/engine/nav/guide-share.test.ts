import { mock, test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { renewSpare, spare } from '../../kit/spare.ts';
import { Kit } from '../kit.ts';
import type { World } from '../world.ts';
import { guideOf, type Need } from './guide.ts';

/** Milliseconds between ticks here. */
const TICK = 17;
/** How much later it is at each look at the clock, and so how long each step of a guide takes. */
const LOOK = 0.1;
/** The clock when the last test ended, as guides are remembered from one to the next. */
let ended = 0;

/** A clock on which rooms ask for guides, each its own way, tick by tick. */
function clock(t: TestContext) {
  let now = ended + 10_000;
  const at = () => (now += LOOK);
  mock.method(performance, 'now', at);
  t.after(() => {
    ended = now;
    spare.left = Infinity;
    mock.restoreAll();
  });
  let ticks = 0;
  /** Each room asks once. Gives back how long that took them all. */
  const tick = (rooms: (() => unknown)[]) => {
    now = Math.ceil(now / TICK) * TICK;
    const from = now;
    renewSpare();
    for (const ask of rooms) ask();
    ticks++;
    return now - from;
  };
  return { tick, count: () => ticks };
}

const field = (size: number): World => {
  const k = new Kit({ name: 't', w: size, d: size });
  k.zone(0, 0, 0, 2, 2);
  k.spawn(0, 4 - size / 2, 4 - size / 2);
  return k.done();
};
/** A room that asks for a guide until it has it, which was in tick `ready`. */
function room(c: ReturnType<typeof clock>, w: World, need: Need, ms = need === 'later' ? 2 : 10) {
  const r = {
    ready: 0,
    need,
    ask: () => {
      if (!r.ready && guideOf(w, ms, r.need)) r.ready = c.count() + 1;
    },
  };
  return r;
}
type Room = ReturnType<typeof room>;
function run(c: ReturnType<typeof clock>, rooms: Room[], each: (ms: number) => void = () => {}) {
  for (let i = 0; rooms.some(r => !r.ready); i++) {
    assert.ok(i < 5000, 'never ready');
    each(c.tick(rooms.map(r => r.ask)));
  }
  return rooms.map(r => r.ready);
}

test('rooms that learn maps at once hold up a tick no longer than one does, whichever asks first', t => {
  const c = clock(t);
  const sizes = [60, 36, 72, 48, 54, 42];
  const most = (rooms: Room[]) => {
    let worst = 0;
    const ready = run(c, rooms, ms => (worst = Math.max(worst, ms)));
    // Each looks at the clock a few times, besides.
    assert.ok(worst < 10 + rooms.length, `${worst} ms`);
    return ready;
  };
  const forward = most(sizes.map(s => room(c, field(s), 'soon')));
  const from = c.count();
  const back = most(sizes.toReversed().map(s => room(c, field(s), 'soon')));
  // The smallest first, and as soon in either order.
  const order = [1, 5, 3, 4, 0, 2];
  for (let i = 1; i < order.length; i++) assert.ok(forward[order[i - 1]] <= forward[order[i]], String(forward));
  for (const [i, at] of back.toReversed().entries()) {
    assert.ok(Math.abs(at - from - forward[i]) <= 3, `${forward} but ${back.map(b => b - from)}`);
  }
});

test('one room alone, and many on one map, wait no longer than its guide takes', t => {
  const c = clock(t);
  const [alone] = run(c, [room(c, field(200), 'soon')]);
  assert.ok(alone > 10, `only ${alone} ticks`);
  const from = c.count();
  const w = field(200);
  const many = run(
    c,
    Array.from({ length: 10 }, () => room(c, w, 'soon')),
  );
  for (const at of many) assert.ok(at - from <= alone + 1, `${at - from} ticks, and ${alone} alone`);
});

test('lobbies give way to a match that starts, and that to one whose robots stand about', t => {
  const c = clock(t);
  const lobbies = [30, 32, 34, 36, 38, 40].map(s => room(c, field(s), 'later'));
  const starting = room(c, field(66), 'soon');
  const playing = room(c, field(72), 'now');
  run(c, [...lobbies, starting, playing]);
  assert.ok(playing.ready < starting.ready);
  for (const l of lobbies) assert.ok(starting.ready <= l.ready, `${starting.ready} after ${l.ready}`);
});

test('lobbies that wait for the same map give no more of a tick to it than one', t => {
  const c = clock(t);
  const w = field(48);
  run(
    c,
    Array.from({ length: 8 }, () => room(c, w, 'later')),
    ms => assert.ok(ms < 2 + 8 * 0.5, `${ms} ms`),
  );
});

test('a room that closes leaves its map, and the others get theirs', t => {
  const c = clock(t);
  const small = room(c, field(200), 'soon');
  const large = room(c, field(210), 'soon');
  c.tick([small.ask, large.ask]);
  assert.ok(!small.ready);
  const closed = c.count();
  run(c, [large]);
  const before = c.count();
  const again = room(c, field(210), 'soon');
  run(c, [again]);
  // Only a few ticks went on the one nobody asks for any more.
  assert.ok(large.ready - closed <= again.ready - before + 5);
});

test('a map that has no guide breaks only the rooms on it', t => {
  const c = clock(t);
  const good = field(48);
  const bad = { ...field(36), spawns: null as never };
  let broke = 0;
  const other = room(c, good, 'soon');
  const broken = () => {
    try {
      guideOf(bad, 10, 'soon');
    } catch {
      broke++;
    }
  };
  // It is the smaller one, so the other room works on it.
  run(c, [other, { ready: 1, need: 'soon', ask: broken }]);
  assert.ok(other.ready);
  assert.ok(broke > 0);
});
