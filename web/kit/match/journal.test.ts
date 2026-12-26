import test from 'node:test';
import assert from 'node:assert/strict';
import { Journal } from './journal.ts';

const lines = (j: Journal) =>
  j
    .text()
    .trim()
    .split('\n')
    .map(l => JSON.parse(l));

test('a journal begins with what each line means, says if it was stopped, ends with the result, and stops growing when full', () => {
  let ticks = 0;
  const j = new Journal({ goal: 'Someone scored.' }, () => ticks, { players: [1, 2] }, 3);
  ticks = 60;
  j.write('goal', { by: 1 });
  assert.deepEqual(
    lines(j).map(l => l.k),
    ['match', 'goal', 'stopped'],
  );
  assert.ok(lines(j)[0].legend.goal && lines(j)[0].legend.stopped);
  j.write('goal', { by: 2 });
  j.write('goal', { by: 1 });
  j.end({ result: 'p1 wins' });
  assert.deepEqual(
    lines(j).map(l => l.k),
    ['match', 'goal', 'goal', 'end', 'full'],
  );
  assert.equal(lines(j).at(-1).dropped, 1);
  assert.ok(j.ended);
});

test('a live page reads only the lines kept, starting at the header or at the latest hundred', () => {
  let reads = 0;
  const j = new Journal({}, () => ++reads);
  const first = j.page();
  assert.equal(first.total, 1);
  assert.equal(JSON.parse(first.lines[0]).k, 'match');
  for (let i = 1; i <= 206; i++) j.write('goal', { i });
  const page = j.page(0);
  const latest = j.page();
  assert.deepEqual([page.from, page.lines.length, latest.from, latest.lines.length], [0, 100, 107, 100]);
  assert.equal(page.lines[0], first.lines[0]);
  assert.equal(JSON.parse(latest.lines[99]).i, 206);
  assert.deepEqual(j.page(107), latest);
  assert.deepEqual(j.page(207), { from: 207, lines: [], total: 207, dropped: 0 });
  assert.equal(reads, 207, 'reading never asks for the time or writes a line');
  j.end({ result: 'Done' });
  assert.equal(latest.total, 207);
  assert.deepEqual([...page.lines, ...j.page(100).lines, ...j.page(200).lines], j.text().trim().split('\n'));
});

test('pages bound their offsets, give out a copy and count missing lines separately', () => {
  const j = new Journal({}, () => 0, {}, 2);
  j.write('goal');
  j.write('goal');
  j.write('goal');
  const page = j.page();
  assert.deepEqual([page.from, page.total, page.dropped, page.lines.length], [0, 2, 2, 2]);
  for (const from of [-1, -Infinity, NaN]) assert.deepEqual(j.page(from), page);
  for (const from of [Number.MAX_SAFE_INTEGER, Infinity]) assert.deepEqual(j.page(from), j.page(2));
  assert.deepEqual(j.page(1.5), j.page(1));
  page.lines.length = 0;
  j.end({ result: 'Done' });
  const end = j.page();
  assert.deepEqual(
    end.lines.map(l => JSON.parse(l).k),
    ['match', 'goal', 'end'],
  );
  assert.deepEqual([end.total, end.dropped], [3, 2]);
});
