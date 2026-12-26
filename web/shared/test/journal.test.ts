import test from 'node:test';
import assert from 'node:assert/strict';
import { Journal } from '../../kit/match/journal.ts';
import { describeLine, score } from '../client/admin/describe.ts';
import { parseLine, type Line } from '../client/admin/fields.ts';
import {
  atTime,
  frameRates,
  linked,
  matching,
  scanJournal,
  type Filter,
  type JournalIndex,
} from '../client/admin/journal.ts';

function read(text: string) {
  const scan = scanJournal(text);
  for (;;) {
    const next = scan.next();
    if (next.done) return next.value;
  }
}
const journal = (...lines: Line[]) => read(lines.map(l => JSON.stringify(l)).join('\n'));
const find = (log: JournalIndex, where: Partial<Filter>) =>
  matching(log, { kind: '', search: '', events: false, ...where }).map(r => r.n);
const names = new Map([
  [1, 'Al'],
  [-2, 'Fern'],
  [3, 'Bex'],
]);
const describe = (l: Line) => describeLine(l, names);

test('the last result and an early stop both survive a full journal, including its untimed last line', () => {
  let ticks = 0;
  const j = new Journal({ clap: 'Someone clapped' }, () => ticks, { players: [{ id: 1, name: 'Al' }] }, 2);
  ticks = 60;
  j.write('clap', { by: 1 });
  j.write('clap');
  ticks = 120;
  const stopped = read(j.text());
  assert.equal(stopped.finish?.kind, 'stopped');
  assert.equal(stopped.full?.n, 4);
  assert.equal(stopped.duration, 2);
  j.end({ result: 'Al won', players: [{ id: 1, score: 0 }] });
  const log = read(j.text());
  assert.equal(log.end.result, 'Al won');
  assert.deepEqual(log.players.get(1), { id: 1, name: 'Al', score: 0 });
  assert.equal(log.finish?.n, 3);
  assert.equal(log.full?.time, undefined);
  assert.equal(parseLine(log.full!.raw)?.dropped, 1);
  assert.equal(atTime(log.rows, 2), 2);
  assert.deepEqual(find(log, { kind: 'clap' }), [2]);
});

test('search is literal, case insensitive and covers unrecognized fields and the original malformed lines', () => {
  const text =
    '{"k":"match","legend":{"custom":"[new]"}}\r\n\r\nnope!\r\nnull\r\n{"k":"custom","n":{"a":["<img>",false]}}\r\n{"legacy":true}\r\n';
  const log = read(text);
  assert.equal(log.rows.length, 6);
  assert.deepEqual(find(log, { kind: 'Malformed' }), [2, 3, 4]);
  assert.deepEqual(find(log, { search: 'NOPE!' }), [3]);
  assert.deepEqual(find(log, { search: '[new]' }), [1]);
  assert.deepEqual(find(log, { search: '<IMG>' }), [5]);
  assert.deepEqual(find(log, { kind: 'Unknown' }), [6]);
  assert.equal(log.rows.map(r => r.raw).join('\r\n') + '\r\n', text);
  assert.equal(read('').rows.length, 0);
  assert.equal(read('plain old log').rows[0].raw, 'plain old log');
  assert.doesNotThrow(() =>
    describe(JSON.parse('{"k":"__proto__","name":{},"id":null,"on":[1],"text":{"toString":0}}')),
  );
});

test('the player filter knows both sides, snapshots, robot targets and handovers, and ignores team and guard numbers', () => {
  const log = journal(
    {
      k: 'match',
      teams: true,
      players: [
        { id: 1, name: 'Al' },
        { id: -2, name: 'Fern', robot: true },
      ],
    },
    { k: 'at', players: [{ id: -2 }, { id: 1 }], guards: [{ id: 3 }] },
    { k: 'mind', id: -2, feel: { chasing: { id: 1 } } },
    { k: 'out', on: 1, by: -2, with: 'Sniper' },
    { k: 'flag', of: 1, by: -2, did: 'take' },
    { k: 'hill', by: 1 },
    { k: 'join', id: 3, name: 'Bex', gone: -2 },
    { k: 'rank', by: 1, id: 3, rank: 2 },
    { k: 'at', inmates: [{ id: 3 }] },
  );
  assert.deepEqual(find(log, { player: 1 }), [1, 2, 3, 4, 8]);
  assert.deepEqual(find(log, { player: 3 }), [7, 8, 9]);
  assert.deepEqual(find(log, { player: -2, events: true }), [1, 4, 5, 7]);
  assert.deepEqual(find(log, { player: 1, kind: 'out', search: 'FERN' }), [4]);
  assert.deepEqual(find(log, { search: 'bex' }), [7, 8, 9]);
  assert.equal(log.names.get(3), 'Bex');
  assert.equal(log.players.get(-2)?.robot, true);
});

test('Night Shift includes guard zero, raccoons and their totals, and distinguishes a gallery from a chase', () => {
  const log = journal(
    {
      k: 'match',
      guard: { id: 0, name: 'Night manager', robot: true },
      raccoons: [
        { id: 2, name: 'Ali' },
        { id: 3, name: 'Jo' },
      ],
    },
    { k: 'mind', doing: 'patrol', about: 2 },
    { k: 'mind', doing: 'chase', about: 2 },
    { k: 'caught', id: 2 },
    { k: 'freed', by: 3, ids: [2] },
    { k: 'end', guard: { id: 0, caught: 1 }, raccoons: [{ id: 2, stole: 4 }], delivered: 4, target: 7 },
  );
  assert.deepEqual(find(log, { player: 0 }), [1, 2, 3, 4, 6]);
  assert.deepEqual(find(log, { player: 2 }), [1, 3, 4, 5, 6]);
  assert.equal(log.players.get(0)?.name, 'Night manager');
  assert.equal(log.players.get(2)?.role, 'Raccoon');
  assert.equal(log.players.get(2)?.stole, 4);
  assert.equal(score(log.end), '4 of 7 delivered');
});

test('Night Shift changes guard after a permanent departure, preserving the original match header', () => {
  const log = journal(
    { k: 'match', guard: { id: 1, name: 'Al' } },
    { k: 'leave', id: 1, role: 'guard' },
    { k: 'at', guard: { away: 1 } },
    { k: 'remove', id: 1, role: 'guard' },
    { k: 'manager', on: true },
    { k: 'mind', doing: 'patrol' },
    { k: 'at', guard: { robot: true } },
    { k: 'end', guard: { id: 0, robot: true, caught: 2 } },
  );
  assert.deepEqual(log.header.guard, { id: 1, name: 'Al' });
  assert.deepEqual(find(log, { player: 1 }), [1, 2, 3, 4]);
  assert.deepEqual(find(log, { player: 0 }), [5, 6, 7, 8]);
  assert.equal(log.names.get(0), 'The night manager');
  assert.equal(log.players.get(0)?.caught, 2);
});

test('five games have distinct ways of saying who did what', () => {
  assert.equal(
    describe({ k: 'out', by: 1, on: -2, with: 'Sniper', far: 12.1 }),
    'Al splatted Fern with Sniper · 12.1 m',
  );
  assert.equal(
    describe({ k: 'out', by: 1, on: 1, with: 'blast', lives: 0 }),
    'Al hit themselves with blast · 0 lives left',
  );
  assert.equal(
    describe({ k: 'hit', by: 1, guard: 3, with: 'fist', hp: 0 }),
    'Al hit guard #3 with fist · 0 health left',
  );
  assert.equal(describe({ k: 'cut', by: 1, on: -2, n: 3 }), 'Al cut Fern’s line · 3 pieces fell');
  assert.equal(describe({ k: 'freed', by: 3, ids: [1, -2] }), 'Bex freed Al, Fern');
  assert.equal(describe({ k: 'mind', id: -2, goal: 'chase', prey: 1 }), 'Fern · chase Al');
  assert.equal(describe({ k: 'join', id: 4, name: '<Z>', from: -2 }), '<Z> joined, taking Fern’s seat');
  assert.equal(describe({ k: 'hill', by: 1, teams: true }), 'Blue took the hill');
  assert.equal(describe({ k: 'hill', by: 1 }), 'Al took the hill');
  assert.equal(score({ teams: [0, 5] }), 'Red 0 · Blue 5');
});

test('FPS history stays per player, keeps stalls and drawing changes, and works without a matching device', () => {
  const d = { id: 1, gpu: 'GPU', saver: false };
  const rates = frameRates({
    devices: [d, { id: 3 }],
    fps: [
      { id: 1, t: 5, min: 0, avg: 20, max: 55, level: 'Low', ratio: 0.8 },
      { id: 2, t: 6, min: 30, avg: 35, max: 40 },
      { id: 1, t: 10, min: 40, avg: 60, max: 90, level: 'High', ratio: 1.25 },
      null,
      { id: 1, t: 15, avg: 'broken' },
    ],
  });
  const r = rates.get(1)!;
  assert.deepEqual([r.min, r.avg, r.max, r.device], [0, 40, 90, d]);
  assert.deepEqual(
    r.reports.map(s => [s.t, s.level, s.ratio]),
    [
      [5, 'Low', 0.8],
      [10, 'High', 1.25],
    ],
  );
  assert.equal(rates.get(2)?.avg, 35);
  assert.equal(rates.get(2)?.device, undefined);
  assert.equal(rates.get(3)?.reports.length, 0);
});

test('a deep link selects the original line even with missing times, repeated times or an incompatible player', () => {
  const log = journal(
    { k: 'at', t: 0, players: [{ id: -2 }] },
    { k: 'leave', t: 4, id: -2 },
    { k: 'join', t: 4, id: 1 },
    { k: 'end', t: 90 },
  );
  const to = (s: string) => linked(log, new URL(s, 'https://example.org/admin/matches/one'));
  assert.deepEqual(to('?player=-2#line-2'), { player: -2, row: log.rows[1] });
  assert.deepEqual(to('?player=1#line-2'), { player: undefined, row: log.rows[1] });
  assert.deepEqual(to('?player=-2'), { player: -2, row: undefined });
  assert.deepEqual(to('?player=404#line-0'), { player: undefined, row: undefined });
  assert.deepEqual(to('?player=abc#line-999999'), { player: undefined, row: undefined });
  assert.equal(atTime(log.rows, 4), 1);
  assert.equal(atTime(log.rows, 4.1), 3);
  assert.equal(atTime(log.rows, 99), 3);
});

test('the largest journal yields as it opens and preserves physical line numbers through filtering', () => {
  const text =
    '{"k":"match","t":0}\n' +
    '{"k":"mind","id":-1,"doing":"wander"}\n'.repeat(199_999) +
    '{"k":"end","t":90,"result":"A draw"}\n{"k":"full","dropped":33}\n';
  const scan = scanJournal(text);
  assert.equal(scan.next().done, false);
  let step = scan.next();
  while (!step.done) step = scan.next();
  const log = step.value;
  assert.equal(log.rows.length, 200_002);
  assert.equal(log.kinds.get('mind'), 199_999);
  assert.deepEqual(find(log, { events: true }), [1, 200_001, 200_002]);
  assert.deepEqual(find(log, { search: 'A DRAW' }), [200_001]);
  assert.equal(atTime(log.rows, 90), 200_000);
});
