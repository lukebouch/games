import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze } from './balance/analyze.ts';
import { play } from './balance/play.ts';
import { report } from './balance/report.ts';
import { readResults } from './balance/results.ts';
import { wilson } from './balance/statistics.ts';

const scenario = { game: 'boom-party', seed: 13, players: 4, seconds: 200, set: {} };
const players = [
  { id: -1, at: [1, 0, 3] },
  { id: -2, at: [2, 0, 4] },
];
function fixture(game: string, events: object[], end: object | null = {}, header = {}) {
  const lines = [{ k: 'match', players, ...header }, ...events, end ? { k: 'end', t: 200, ...end } : { k: 'stopped' }];
  return analyze(
    { ...scenario, game, players: 2 },
    {
      result: end ? 'finished' : null,
      settings: {},
      secondsPlayed: 200,
      journal: lines.map(l => JSON.stringify(l)).join('\n'),
    },
  );
}

test('a seeded match replays with the same starts, outcome, and trajectories', async () => {
  const a = analyze(scenario, await play(scenario));
  assert.equal(a.status, 'complete');
  assert.equal(a.samples.length, 4);
  assert.deepEqual(a, analyze(scenario, await play(scenario)));
  assert.match(report([a], [a]).text, /paired Δ 0\.00/);
  await assert.rejects(play({ ...scenario, set: { lives: -99 } }), /Invalid setting/);
});

test('Moving Day uses the crew and their paths, then scores the final invoice', () => {
  const row = fixture(
    'moving-day',
    [{ k: 'at', movers: players }],
    { invoice: { stars: 3, total: 860, leftBehind: [-1] } },
    { players: undefined, crew: players, house: 0, note: 'rain' },
  );
  assert.equal(row.map, 'Number 9');
  assert.deepEqual(row.conditions, ['rain']);
  assert.deepEqual(row.trails[-1], [[1, 3]]);
  assert.deepEqual(row.metrics, { stars: 3, 'pay ($)': 860, 'left behind': 1 });
  assert.equal(row.rates['everyone aboard'], false);
});

test('Night Shift counts the people who joined, including a player guard and excluding a robot crew', async () => {
  for (const guard of [0, 1, 2, 3]) {
    for (const players of [1, 2, 4, 8]) {
      const trial = { ...scenario, game: 'night-shift', players, set: { guard, map: 0 }, seconds: 7 };
      const run = await play(trial);
      const row = analyze(trial, run);
      assert.equal(row.players, players);
      assert.equal(
        row.metrics.raccoons,
        guard === 3 ? Math.max(3, players - 1) : guard === 2 || players === 1 ? players : players - 1,
      );
      assert.throws(() => analyze({ ...trial, players: players + 1 }, run), /changed the requested roster/);
      if (players === 1) assert.match(report([row]).text, /night-shift · 1 player /);
    }
  }
});

test('compare only matched scenarios and use complete outcomes', () => {
  const a = fixture('night-shift', [], { winner: 'guard' }, { players: undefined, raccoons: [{ id: 1 }] });
  const before = { ...a, rates: { 'guard win': false } };
  assert.match(
    report([a, { ...a, seed: 12, status: 'incomplete' }], [before]).text,
    /guard win  1\/1 .*paired Δ 100.00 pp/,
  );
  for (const change of [{ settings: { map: 1 } }, { seconds: 99 }, { seed: 1 }, { players: 3 }, { map: 'elsewhere' }]) {
    assert.throws(() => report([a], [{ ...a, ...change }]), /No matched/);
  }
  assert.throws(() => report([a], [a, a]), /Duplicate/);
  assert.deepEqual(wilson(5, 10), [24, 76]);
});

test('paintball separates respawns from prolonged immobility and counts ranged outs', () => {
  const row = fixture(
    'paintball',
    [
      { k: 'at', t: 0, players },
      { k: 'at', t: 10, players: [players[0], { id: -2 }] },
      { k: 'at', t: 21, players },
      { k: 'out', far: 15 },
    ],
    { won: ['Red'] },
    { teams: true, map: 'Fort' },
  );
  assert.deepEqual(row.stuck, [{ id: -1, t: 0, at: [1, 3] }]);
  assert.equal(row.rates['Red win'], true);
  assert.deepEqual(row.distances, [0, 0, 1, 0]);
  assert.match(report([row]).html, /<polyline/);
});

test('gear counts once per robot and survival ends at elimination or match end', () => {
  const take = { k: 'take', what: 'coat', id: -1 };
  const row = fixture('splashdown', [
    take,
    take,
    { k: 'land', id: -1, place: 'lake' },
    { k: 'move', id: -1, way: 'driving a car' },
    { k: 'out', on: -1, t: 25 },
  ]);
  assert.deepEqual(
    row.samples.filter(a => a.label === 'gear · coat').map(a => a.value),
    [25],
  );
  assert.equal(row.metrics.drivers, 1);
  assert.equal(row.metrics['mean observed survival (s)'], 112.5);
});

test('a tie between two outright leaders counts as one change', () => {
  const row = fixture('hung-out-to-dry', [
    { k: 'bank', id: -1, n: 4, t: 1 },
    { k: 'bank', id: -2, n: 4, t: 2 },
    { k: 'bank', id: -2, n: 1, t: 3 },
  ]);
  assert.equal(row.metrics['lead changes'], 1);
  assert.equal(row.metrics['winner deficit overcome'], 4);
  assert.equal(row.rates.comeback, true);
});

test('offline reports recover whole trials and disclose missing checkpoint rows', () => {
  const a = fixture('paintball', [], { won: ['Blue'] }, { teams: true, map: 'Fort Paintball' });
  const header = { version: 1, revision: 'abc', node: 'v26', plan: [scenario, scenario] };
  const text = [header, a, { status: 'failed' }].map(x => JSON.stringify(x)).join('\n') + '\n{"unfinished"';
  const recovered = readResults(text, true);
  assert.equal(recovered.revision, 'abc (checkpoint 1/2)');
  assert.deepEqual(recovered.rows, [a]);
  const b = { ...a, seed: 14, secondsPlayed: 202 };
  assert.match(report([a, b]).text, /seconds  201.00 \(n=2, SE 1.00\)/);
  assert.throws(() => readResults('{"version":1,"rows":[]}'), /nonempty/);
});

test('capped Jailbreak trials retain progress and flag long card droughts', () => {
  const row = fixture('jailbreak', [{ k: 'at', t: 40, inmates: [{ id: -1, level: 2, money: 75 }] }], null);
  assert.equal(row.status, 'stalled');
  assert.equal(row.metrics['peak individual cash'], 75);
  assert.match(report([row]).text, /reached card 2  1\/1/);
  assert.equal(fixture('jailbreak', [{ k: 'full' }], null).status, 'truncated');
});
