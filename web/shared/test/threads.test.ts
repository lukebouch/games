// Rooms on several threads: what may break without the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { ServerPoint } from '../monitor.ts';
import { together } from '../server/overview.ts';
import { MOST_WORKERS, heapFor, workersIn } from '../server/pool.ts';
import { admin, join, play, using, watch } from './serving.ts';

test('threads are asked for by number, and share the memory there is', () => {
  assert.deepEqual(['', ' ', '0', '4', `${MOST_WORKERS}`].map(workersIn), [0, 0, 0, 4, MOST_WORKERS]);
  assert.equal(workersIn(undefined), 0);
  for (const no of ['-1', '1.5', 'all', `${MOST_WORKERS + 1}`]) assert.equal(workersIn(no), null);
  assert.equal(heapFor(2, 1024), 512);
  assert.ok(heapFor(16, 1024) * 16 > 1024, 'a thread is never left without enough to run at all');
});

test('the server is as its slowest thread is, and one that went quiet does nothing', () => {
  const point = (p: Partial<ServerPoint>): ServerPoint => ({
    at: 10_000,
    ticks: 60,
    tickMs: 2,
    peakMs: 5,
    memory: 1,
    cpu: 1,
    incoming: 10,
    outgoing: 100,
    ...p,
  });
  const whole = { cpu: 140, memory: 500 };
  assert.deepEqual(together([point({}), point({ ticks: 48, tickMs: 9, peakMs: 30 })], 10_500, whole), {
    at: 10_500,
    ticks: 48,
    tickMs: 9,
    peakMs: 30,
    cpu: 140,
    memory: 500,
    incoming: 20,
    outgoing: 200,
  });
  assert.equal(together([point({}), point({ at: 5000 })], 10_500, whole).ticks, 0);
  assert.equal(together([], 10_500, whole).ticks, 0);
});

test('a room that holds up its thread holds up nobody on another', { timeout: 30_000 }, async () => {
  // The first tick of BLK takes two seconds.
  const rig = `const { tick } = Room.prototype;
    Room.prototype.tick = function () {
      if (this.code === 'BLK' && this.match && !this.held) {
        this.held = true;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000);
      }
      return tick.call(this);
    };`;
  await using({ threads: 2, rig }, async ({ go }) => {
    const free = await go(join('Free', 'AAA'));
    await play(free);
    const held = await go(join('Held', 'BLK'));
    await held.next('joined', 0);
    held.send({ t: 'pick', game: 'boom-party' }, { t: 'start' });
    await new Promise(r => setTimeout(r, 300)); // well into it
    const [before, stuck] = [free.all.length, held.all.length];
    await new Promise(r => setTimeout(r, 1000));
    const views = free.all.slice(before).filter(m => m.t === 'v' || m.t === 'view').length;
    assert.ok(views > 15, `${views} views in a second`);
    assert.equal(held.all.length, stuck, 'its own thread did nothing else meanwhile');
    await held.next('view', 0);
  });
});

test('a thread that breaks takes only its own rooms along, and is replaced', { timeout: 30_000 }, async () => {
  // Something no room is to blame for: an error out of nowhere.
  const rig = `const { setLobbyMessage } = Room.prototype;
    Room.prototype.setLobbyMessage = function (by, text) {
      if (text === 'die') setTimeout(() => { throw new Error('rigged thread'); });
      return setLobbyMessage.call(this, by, text);
    };`;
  await using({ threads: 2, rig, password: 'test' }, async ({ go, child, port, logged }) => {
    const safe = await go(join('Safe', 'AAA'));
    await play(safe);
    const lost = await go(join('Lost', 'BBB'));
    const { token } = await lost.next('joined', 0);
    const fan = await go(watch('BBB'));
    await fan.next('watching', 0);
    const waiting = fan.next('waiting');
    lost.send({ t: 'lobbyMessage', text: 'die' });
    assert.equal(await lost.closed, 1011);
    await waiting;
    await safe.next('v');
    const back = await go({ ...join('Lost', 'BBB'), token, back: true });
    assert.equal((await back.next('error', 0)).text, 'That room has closed.');

    const { rooms, issues } = await (await admin(port)).look();
    assert.deepEqual(
      rooms.map(r => r.code),
      ['AAA'],
    );
    assert.ok(issues!.some(i => i.event === 'worker.crash' && i.message === 'Error: rigged thread'));
    const [crash] = logged().filter(l => l.event === 'worker.crash');
    assert.deepEqual([crash.worker, crash.rooms], [2, ['BBB']]);

    // The same code opens again, on whichever thread there is, and whoever waited is shown it.
    const again = await go(join('Again', 'BBB'));
    assert.equal((await again.next('joined', 0)).created, true);
    await fan.next(m => m.t === 'watching' || m.t === 'room');
    assert.equal(child.exitCode, null);
    // Its replacement takes rooms too.
    await new Promise(r => setTimeout(r, 2500));
    for (const code of ['CCC', 'DDD', 'EEE']) await (await go(join('New', code))).next('joined', 0);
    await safe.next('v');
  });
});

test(
  'restarted, rooms from every thread are kept, but for those of one that is stuck',
  { timeout: 60_000 },
  async () => {
    const rig = `const { tick } = Room.prototype;
    Room.prototype.tick = function () {
      if (this.code === 'BLK') for (;;);
      return tick.call(this);
    };`;
    let logs = '';
    await using({ threads: 3, rig }, async ({ go, child, ...s }) => {
      ({ logs } = s);
      const all = [];
      for (const code of ['AAA', 'BBB']) {
        const c = await go({ ...join('Ann', code), token: 'key-' + code });
        await c.next('joined', 0);
        all.push(c);
      }
      await go(join('Stuck', 'BLK'));
      await new Promise(r => setTimeout(r, 200));
      const exited = once(child, 'exit');
      child.kill('SIGTERM');
      for (const c of all) assert.equal(await c.closed, 1012);
      assert.deepEqual(await exited, [0, null]);
    });
    // Also when the next runs them another way.
    await using({ logs, threads: 0 }, async ({ go }) => {
      for (const code of ['AAA', 'BBB']) {
        const c = await go({ ...join('Ann', code), token: 'key-' + code, back: true });
        assert.equal((await c.next('joined', 0)).created, false);
      }
    });
  },
);
