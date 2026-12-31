import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GATES } from './rally.ts';
import { bestLap, LapBook } from './splits.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { hungOutToDry } from './match.ts';
import { IDLE } from './physics.ts';

const n = GATES.length;
const course = (ms: number) => GATES.map((_, i) => (i + 1) * ms);
function run(stored?: number[]) {
  const saves: number[][] = [];
  const book = new LapBook({
    get: () => stored,
    set: times => {
      saves.push(times);
      stored = times;
    },
  });
  let score = 0,
    since = 3,
    time = since;
  const fly = (seconds: number, assisted = 0, count = 1) => {
    time += seconds;
    score += count;
    if (score % n === 0) since = time;
    book.read(score, { since, last: time, best: 0 }, assisted);
  };
  book.read(0, { since, last: 0, best: 0 }, 0);
  return { book, saves, fly };
}

test('strictly increasing gate times only, for this course', () => {
  const good = course(3000);
  assert.deepEqual(bestLap(good), good);
  for (const bad of [
    false,
    null,
    {},
    [],
    good.slice(1),
    [0, ...good.slice(1)],
    good.map(() => 3),
    [...good.slice(0, -1), Infinity],
    course(500000),
  ])
    assert.equal(bestLap(bad), undefined);
});

test('the first complete lap sets a time, later gates compare with it and only a faster lap replaces it', () => {
  const { book, fly, saves } = run();
  for (let i = 0; i < n; i++) fly(4);
  assert.deepEqual(saves, [course(4000)]);
  assert.match(book.line(47.2), /New best/);
  assert.equal(book.line(51), 'Best 0:44.00');
  fly(3.15);
  assert.equal(book.line(50.2), '0.85s ahead');
  fly(5.1);
  assert.equal(book.line(55.3), '0.25s behind');
  for (let i = 2; i < n; i++) fly(4);
  assert.equal(saves.length, 1);
  for (let i = 0; i < n; i++) fly(3);
  assert.deepEqual(saves, [course(4000), course(3000)]);
});

test('a gate missed during a reconnect or a robot standing in keeps a lap out of the record book', () => {
  const { book, fly, saves } = run(course(4100));
  fly(8, 0, 2);
  for (let i = 2; i < n; i++) fly(3);
  assert.deepEqual(saves, []);
  for (let i = 0; i < n; i++) fly(3, 2);
  assert.deepEqual(saves, []);
  for (let i = 0; i < n; i++) fly(3.5, 2);
  assert.deepEqual(saves, [course(3500)]);
  book.read(3 * n, { since: 116.5, last: 116.5, best: 0 }, 2);
  assert.equal(saves.length, 1);
});

test('the server marks a lap it flew even if the player takes over again. Other players are unaffected', () => {
  const t = testMatch(hungOutToDry, 2, { mode: 2, robots: 0 });
  t.until(m => m.phase.name === 'play');
  for (let seq = 1; seq <= 260; seq++) {
    t.input(2, { ...IDLE, seq });
    if (seq > 220) t.input(1, { ...IDLE, seq });
    t.tick();
  }
  assert.equal(t.own(1).assisted, 1);
  assert.equal(t.own(2).assisted, undefined);
});
