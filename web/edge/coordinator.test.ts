import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Held, Report } from '../shared/coordination.ts';
import { Coordinator, LOST_MS, STALE_MS } from './coordinator.ts';
import { storage } from './storage.ts';

/** A coordinator, and runs of servers that talk to it in whatever order a test likes. */
function setUp() {
  const kept = storage();
  let now = 1_000_000;
  // Stopped and started between any two requests, and it must not matter.
  const it = () => new Coordinator({ storage: kept });
  function run(server: string, boot: string, started = now) {
    let seq = 0;
    const from = (n = ++seq) => ({ server, boot, seq: n });
    return {
      next: () => ++seq,
      report: (rooms: Held[] = [], more: Partial<Report> = {}) =>
        it().report(
          {
            ...{ ...from(more.seq), started, draining: false, stopping: false, rooms },
            ...{ load: { rooms: rooms.length, capacity: 200, players: 0 }, ...more },
          },
          now,
        ),
      claim: (code: string, claim: string, n?: number) => it().claim({ ...from(n), code, claim }, now),
      release: (code: string, claim: string, n?: number) => it().release({ ...from(n), code, claim }),
    };
  }
  return {
    run,
    pass: (ms: number) => (now += ms),
    /** Which server a visitor with that code is sent to, and which run of it. */
    route: (code = '') => {
      const to = it().route(code, now);
      return to && `${to.server} ${to.epoch}`;
    },
    codes: () => it().status(now).servers.map(s => `${s.id} ${s.codes} ${s.state}`), // prettier-ignore
  };
}
const ok = { ok: true };
const taken = { ok: false, why: 'taken' };

test('a code goes to whoever claims it first, until they release it', () => {
  const t = setUp();
  const [a, b] = [t.run('a', 'a1'), t.run('b', 'b1')];
  assert.deepEqual(a.claim('ABC', 'x'), { ok: false, why: 'unknown' }, 'not before it has registered');
  a.report();
  b.report();
  assert.deepEqual([a.claim('ABC', 'x'), b.claim('ABC', 'y')], [ok, taken]);
  assert.deepEqual(a.claim('ABC', 'x'), ok, 'asked again, as when the answer was lost');
  assert.equal(t.route('ABC'), 'a 1');
  b.release('ABC', 'x');
  assert.equal(t.route('ABC'), 'a 1', 'not theirs to release');
  a.release('ABC', 'x');
  assert.deepEqual(b.claim('ABC', 'y'), ok);
  assert.equal(t.route('ABC'), 'b 1');
});

test('a late release or claim does nothing to a code used again since', () => {
  const t = setUp();
  const a = t.run('a', 'a1');
  a.report();
  a.claim('ABC', 'old');
  const late = a.next();
  // The next room with that code was claimed before the release of the one before arrived.
  assert.deepEqual(a.claim('ABC', 'new'), ok);
  a.release('ABC', 'old', late);
  assert.deepEqual(a.claim('ABC', 'older', late), taken);
  assert.equal(t.route('ABC'), 'a 1');
  const b = t.run('b', 'b1');
  b.report();
  assert.deepEqual(b.claim('ABC', 'y'), taken);
});

test('a report frees what it leaves out, unless that was claimed after it was made', () => {
  const t = setUp();
  const a = t.run('a', 'a1');
  a.report([['AAA', '1']]);
  const early = a.next();
  a.claim('BBB', '2');
  a.report([['AAA', '1']], { seq: early });
  assert.deepEqual(t.codes(), ['a 2 live']);
  // The release of AAA overtakes a report that still has it.
  const before = a.next();
  a.release('AAA', '1');
  a.report([['AAA', '1'], ['BBB', '2']], { seq: before }); // prettier-ignore
  assert.deepEqual(t.codes(), ['a 1 live']);
  // A lost release.
  a.report();
  assert.deepEqual(t.codes(), ['a 0 live']);
});

test('a server that starts again takes over from its last run, with only the rooms it opened again', () => {
  const t = setUp();
  const old = t.run('a', 'a1');
  old.report([['AAA', '1'], ['BBB', '2']]); // prettier-ignore
  const late = old.next();
  old.report([['AAA', '1']], { stopping: true });
  assert.equal(t.route('AAA'), null, 'it is going away');
  t.pass(2000);
  const b = t.run('b', 'b1');
  b.report();
  assert.deepEqual([b.claim('AAA', 'y'), b.claim('BBB', 'y')], [taken, ok], 'its rooms are kept for it');
  const next = t.run('a', 'a2');
  assert.deepEqual(next.report([['AAA', '3']]), { ok: true, epoch: 2, conflicts: [] });
  assert.equal(t.route('AAA'), 'a 2');
  // Whatever the last run still has to say.
  assert.deepEqual(old.report([['CCC', '1']], { seq: late }), { ok: false, why: 'replaced' });
  assert.deepEqual(old.claim('CCC', '1'), { ok: false, why: 'unknown' });
  old.release('AAA', '3');
  assert.equal(t.route('AAA'), 'a 2');
});

test('an older run gets its place back only once the newer one has gone', () => {
  const t = setUp();
  const old = t.run('a', 'a1');
  old.report([['AAA', '1']]);
  t.pass(1000);
  const next = t.run('a', 'a2');
  next.report();
  assert.equal(old.report([['AAA', '1']]).ok, false);
  t.pass(STALE_MS);
  assert.deepEqual(old.report([['AAA', '1']]), { ok: true, epoch: 3, conflicts: [] });
  assert.equal(next.report().ok, true, 'and the newer one takes it again');
});

test('nobody is sent to a stale server, whose codes are free only once its rooms are lost', () => {
  const t = setUp();
  const [a, b] = [t.run('a', 'a1'), t.run('b', 'b1')];
  a.report([['AAA', '1']]);
  t.pass(STALE_MS);
  b.report();
  assert.deepEqual([t.route('AAA'), t.route('NEW'), t.codes()], [null, 'b 1', ['a 1 stale', 'b 0 live']]);
  assert.deepEqual(b.claim('AAA', 'y'), taken);
  a.report([['AAA', '1']]);
  assert.equal(t.route('AAA'), 'a 1', 'it was only out of reach');
  t.pass(LOST_MS);
  b.report();
  assert.deepEqual(b.claim('AAA', 'y'), ok);
  // Back after all, it hears that the code is no longer its own.
  assert.deepEqual(a.report([['AAA', '1'], ['ZZZ', '2']]), { ok: true, epoch: 1, conflicts: ['AAA'] }); // prettier-ignore
  assert.deepEqual([t.route('AAA'), t.route('ZZZ')], ['b 1', 'a 1']);
});

test('new rooms go to the emptiest server that opens any, and visitors to a draining one still get in', () => {
  const t = setUp();
  assert.equal(t.route(), null);
  const [a, b] = [t.run('a', 'a1'), t.run('b', 'b1')];
  a.report([['AAA', '1']]);
  b.report();
  assert.equal(t.route(), 'b 1');
  b.report([], { draining: true });
  assert.equal(t.route(), 'a 1');
  a.report([['AAA', '1']], { load: { rooms: 200, capacity: 200, players: 9 } });
  assert.equal(t.route(), null);
  a.report([['AAA', '1']], { draining: true });
  assert.equal(t.route('AAA'), 'a 1');
});

test('nonsense is refused, and changes nothing', async () => {
  const it = new Coordinator({ storage: storage() });
  const ask = async (path: string, body?: string) =>
    (await it.fetch(new Request('https://x' + path, { method: 'POST', body }))).status;
  const report = {
    server: 'a',
    boot: 'b',
    seq: 1,
    started: 1,
    draining: false,
    stopping: false,
    rooms: [['ABC', 'x']],
  };
  const load = { rooms: 1, capacity: 2, players: 3 };
  assert.equal(await ask('/report', '{'), 400);
  assert.equal(await ask('/report', JSON.stringify(report)), 400);
  assert.equal(await ask('/report', JSON.stringify({ ...report, load, rooms: [['abc', 'x']] })), 400);
  assert.equal(await ask('/claim', JSON.stringify({ ...report, code: 'ABCD', claim: 'x' })), 400);
  assert.equal(await ask('/nothing', '{}'), 400);
  assert.deepEqual(it.status().servers, []);
  assert.equal(await ask('/report', JSON.stringify({ ...report, load })), 200);
});
