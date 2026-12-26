import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { errorOf, logger, who } from '../server/log.ts';

const DAY = 86_400_000;
const start = Date.parse('2026-12-01T23:59:00Z');
const temp = () => mkdtempSync(join(tmpdir(), 'logs-'));

test('each line is one JSON object, on stdout and in a file for its day', () => {
  const dir = temp();
  const out: string[] = [];
  let now = start;
  const log = logger({ dir, now: () => now, out: s => out.push(s) });
  log('info', 'room.open', { room: 'ABC' });
  now += 120_000; // past midnight
  log('error', 'room.crash', { room: 'ABC', ...errorOf(new Error('boom\nsecond line')) });
  assert.deepEqual(readdirSync(dir).sort(), ['2026-12-01.jsonl', '2026-12-02.jsonl']);
  const [first] = readFileSync(join(dir, '2026-12-01.jsonl'), 'utf8')
    .trimEnd()
    .split('\n')
    .map(l => JSON.parse(l));
  assert.deepEqual(first, { t: '2026-12-01T23:59:00.000Z', level: 'info', event: 'room.open', room: 'ABC' });
  const lines = readFileSync(join(dir, '2026-12-02.jsonl'), 'utf8').split('\n');
  assert.equal(lines.length, 2); // a stack stays on its one line
  assert.equal(JSON.parse(lines[0]).error, 'Error: boom\nsecond line');
  assert.deepEqual(
    out.map(l => JSON.parse(l).event),
    ['room.open', 'room.crash'],
  );
});

test('only the last 14 days are kept', () => {
  const dir = temp();
  for (let d = 0; d < 20; d++)
    writeFileSync(join(dir, new Date(start - d * DAY).toISOString().slice(0, 10) + '.jsonl'), '');
  writeFileSync(join(dir, 'notes.txt'), '');
  logger({ dir, now: () => start, out: () => {} })('info', 'server.start');
  const left = readdirSync(dir).sort();
  assert.equal(left.length, 15);
  assert.equal(left[0], '2026-11-18.jsonl');
  assert.equal(left.at(-2), '2026-12-01.jsonl');
  assert.equal(left.at(-1), 'notes.txt');
});

test('a flood of one event is counted, not written', () => {
  const out: string[] = [];
  let now = start;
  const log = logger({ now: () => now, out: s => out.push(s) });
  for (let i = 0; i < 100; i++) log('warn', 'refused');
  log('info', 'room.open');
  assert.equal(out.length, 61);
  now += 60_000;
  log('warn', 'refused');
  assert.equal(JSON.parse(out.at(-1)!).dropped, 40);
});

test('a log that can’t be written to says so once, and the server goes on', () => {
  const dir = join(temp(), 'file');
  const out: string[] = [];
  writeFileSync(dir, ''); // where the folder should be
  const log = logger({ dir, out: s => out.push(s) });
  log('info', 'a');
  log('info', 'b');
  assert.deepEqual(
    out.map(l => JSON.parse(l).event),
    ['a', 'log.broken', 'b'],
  );
});

test('nobody’s address is written, but the same one is told apart', () => {
  assert.equal(who('1.2.3.4'), who('1.2.3.4'));
  assert.notEqual(who('1.2.3.4'), who('1.2.3.5'));
  assert.doesNotMatch(who('1.2.3.4'), /1\.2/);
});
