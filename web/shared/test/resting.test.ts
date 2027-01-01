import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resting } from '../client/resting.ts';

const REFRESH = 16;
/** A page on a clock of its own, whose screen refreshes about 60 times a second. */
function page() {
  let ms = 0;
  let asked: ((ms: number) => void)[] = [];
  let timer: { run: () => void; every: number; next: number } | null = null;
  const drawn: { ms: number; rested: boolean }[] = [];
  const p = {
    needed: false,
    broken: false,
    drawn,
    wake: () => {},
    get ms() {
      return ms;
    },
    get timed() {
      return !!timer;
    },
    /** Lets `span` ms go by. Gives back the frames drawn in it. */
    pass(span: number) {
      const from = drawn.length;
      for (const end = ms + span; ms < end;) {
        ms += REFRESH;
        if (timer && ms >= timer.next) {
          timer.next += timer.every;
          timer.run();
        }
        const run = asked;
        asked = [];
        assert.ok(run.length <= 1, 'one loop at most');
        for (const f of run) {
          try {
            f(ms);
          } catch {
            /* reported by the browser */
          }
        }
      }
      return drawn.slice(from);
    },
  };
  p.wake = resting(
    () => p.needed,
    (ms, rested) => {
      drawn.push({ ms, rested });
      if (p.broken) throw new Error('broken');
    },
    {
      now: () => ms,
      request: f => asked.push(f),
      every: (run, every) => {
        assert.equal(timer, null, 'one timer at most');
        timer = { run, every, next: ms + every };
        return 1 as unknown as ReturnType<typeof setInterval>;
      },
      stop: () => {
        timer = null;
      },
    },
  );
  return p;
}

test('draws every refresh while needed, however long that is, and without a timer', () => {
  const p = page();
  p.needed = true;
  const frames = p.pass(60_000);
  assert.equal(frames.length, Math.ceil(60_000 / REFRESH));
  assert.ok(frames.every(f => !f.rested));
  assert.equal(p.timed, false);
});

test('rests once nothing has needed it for a while, after enough frames to tell the refresh rate', () => {
  const p = page();
  const frames = p.pass(10_000).length;
  assert.ok(frames >= 120 && frames < 200, `${frames} frames`);
  assert.equal(p.pass(60_000).length, 0);
});

test('draws on the next refresh once woken, and says that it had rested only then', () => {
  const p = page();
  p.pass(10_000);
  p.needed = true;
  p.wake();
  assert.deepEqual(
    p.pass(REFRESH * 3).map(f => f.rested),
    [true, false, false],
  );
  assert.equal(p.timed, false);
});

test('finds out by itself that it is needed, within a quarter of a second', () => {
  const p = page();
  p.pass(10_000);
  p.needed = true;
  const from = p.ms;
  const [first] = p.pass(1000);
  assert.ok(first.ms - from <= 250 + 2 * REFRESH, `${first.ms - from} ms`);
});

test('waking it again and again never makes two loops, and it rests afterwards all the same', () => {
  const p = page();
  for (let i = 0; i < 50; i++) {
    p.wake();
    p.wake();
    p.pass(REFRESH * (i % 7) * 40);
  }
  p.pass(10_000);
  assert.equal(p.pass(10_000).length, 0);
  assert.equal(p.timed, true);
});

test('an error in a frame ends neither the loop nor its rest', () => {
  const p = page();
  p.broken = p.needed = true;
  assert.equal(p.pass(1000).length, Math.ceil(1000 / REFRESH));
  p.needed = false;
  p.pass(10_000);
  assert.equal(p.pass(10_000).length, 0);
  p.needed = true;
  assert.ok(p.pass(1000).length > 40);
});
