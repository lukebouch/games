import { mock, test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spare, startTick } from '../../kit/spare.ts';
import { Kit } from '../kit.ts';
import type { World } from '../world.ts';
import { guideOf } from './guide.ts';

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
  /** Each room asks once, after what else they do, which takes `busy`. Gives back how long the tick was. */
  const tick = (rooms: (() => unknown)[], busy = 0) => {
    now = Math.ceil(now / TICK) * TICK;
    const from = now;
    const endTick = startTick();
    now += busy;
    for (const ask of rooms) ask();
    endTick();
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
const COUNTDOWN = 180;
/** A room in its lobby, with nothing due, or `due` ticks from the end of its countdown. Its guide came in tick `ready`. */
function room(c: ReturnType<typeof clock>, w: World, due = COUNTDOWN) {
  const from = c.count();
  const r = {
    ready: 0,
    ask: () => {
      const left = Math.max(0, due - (c.count() - from));
      if (!r.ready && guideOf(w, due === Infinity ? 2 : 10, left)) r.ready = c.count() + 1;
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

test('rooms that learn maps at once share what a tick can spare, whichever asks first', t => {
  const c = clock(t);
  const sizes = [60, 36, 72, 48, 54, 42];
  const most = (rooms: Room[]) => {
    let worst = 0;
    const ready = run(c, rooms, ms => (worst = Math.max(worst, ms)));
    // Each looks at the clock a few times, besides.
    assert.ok(worst < 14 + rooms.length, `${worst} ms`);
    return ready;
  };
  const forward = most(sizes.map(s => room(c, field(s))));
  const from = c.count();
  const back = most(sizes.toReversed().map(s => room(c, field(s))));
  // The smallest first, and as soon in either order.
  const order = [1, 5, 3, 4, 0, 2];
  for (let i = 1; i < order.length; i++) assert.ok(forward[order[i - 1]] <= forward[order[i]], String(forward));
  for (const [i, at] of back.toReversed().entries()) {
    assert.ok(Math.abs(at - from - forward[i]) <= 3, `${forward} but ${back.map(b => b - from)}`);
  }
});

test('there is less of a tick for it where the rooms are busy, but never less than for one room', t => {
  const c = clock(t);
  const rooms = [room(c, field(500)), room(c, field(510))];
  const asks = rooms.map(r => r.ask);
  for (const [busy, work] of [
    [0, 14],
    [2, 12],
    [6, 10],
    [30, 10],
    [0, 14],
  ]) {
    // It goes by the ticks before.
    for (let i = 0; i < 3; i++) c.tick(asks, busy);
    const { used } = spare;
    c.tick(asks, busy);
    const took = spare.used - used;
    assert.ok(Math.abs(took - work) < 1, `${took} ms beside ${busy}`);
  }
  assert.ok(rooms.every(r => !r.ready));
});

test('a large map gets its guide before the countdown ends, though smaller ones keep coming', t => {
  const c = clock(t);
  // It takes about a third of the countdown alone, and all of them together a little longer than it.
  const large = room(c, field(600));
  const rooms = [large];
  for (let i = 0; i < 8; i++) {
    for (let k = 0; k < 10; k++) c.tick(rooms.map(r => r.ask));
    rooms.push(room(c, field(300 + i * 2)));
  }
  const small = rooms.slice(1);
  run(c, rooms);
  assert.ok(large.ready < COUNTDOWN, `in tick ${large.ready}`);
  for (const r of small) assert.ok(r.ready > large.ready);
});

test('one room alone, and many on one map, wait no longer than its guide takes', t => {
  const c = clock(t);
  const [alone] = run(c, [room(c, field(200))]);
  assert.ok(alone > 10, `only ${alone} ticks`);
  const from = c.count();
  const w = field(200);
  const many = run(
    c,
    Array.from({ length: 10 }, () => room(c, w)),
  );
  for (const at of many) assert.ok(at - from <= alone + 1, `${at - from} ticks, and ${alone} alone`);
});

test('lobbies give way to a match that starts, and that to one whose robots stand about', t => {
  const c = clock(t);
  const lobbies = [30, 32, 34, 36, 38, 40].map(s => room(c, field(s), Infinity));
  const starting = room(c, field(66));
  const playing = room(c, field(72), 0);
  run(c, [...lobbies, starting, playing]);
  assert.ok(playing.ready < starting.ready);
  for (const l of lobbies) assert.ok(starting.ready <= l.ready, `${starting.ready} after ${l.ready}`);
});

test('a lobby waits no longer for its guide because of other lobbies', t => {
  const c = clock(t);
  const [alone] = run(c, [room(c, field(100), Infinity)]);
  const from = c.count();
  const sizes = [40, 60, 80, 100, 60, 40];
  const ready = run(
    c,
    sizes.map(s => room(c, field(s), Infinity)),
  );
  assert.ok(ready[3] - from <= alone + 1, `${ready[3] - from} ticks, and ${alone} alone`);
});

test('lobbies that wait for the same map give no more of a tick to it than one', t => {
  const c = clock(t);
  const w = field(48);
  run(
    c,
    Array.from({ length: 8 }, () => room(c, w, Infinity)),
    ms => assert.ok(ms < 2 + 8 * 0.5, `${ms} ms`),
  );
});

test('a room that closes leaves its map, and the others get theirs', t => {
  const c = clock(t);
  // Nothing is needed sooner than the guide to the one that closes.
  const small = room(c, field(200), 0);
  const large = room(c, field(210));
  c.tick([small.ask, large.ask]);
  assert.ok(!small.ready);
  const closed = c.count();
  run(c, [large]);
  const before = c.count();
  const again = room(c, field(210));
  run(c, [again]);
  // Only a few ticks went on the one nobody asks for any more.
  assert.ok(large.ready - closed <= again.ready - before + 5);
});

test('a map that has no guide breaks only the rooms on it', t => {
  const c = clock(t);
  const good = field(48);
  const bad = { ...field(36), spawns: null as never };
  let broke = 0;
  const other = room(c, good);
  const broken = () => {
    try {
      guideOf(bad, 10, COUNTDOWN);
    } catch {
      broke++;
    }
  };
  // It is the smaller one, so the other room works on it.
  run(c, [other, { ready: 1, ask: broken }]);
  assert.ok(other.ready);
  assert.ok(broke > 0);
});
