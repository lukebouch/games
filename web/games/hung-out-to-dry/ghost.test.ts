import test from 'node:test';
import assert from 'node:assert/strict';
import { Ghost, at, readFlight, type FlightPath } from './ghost.ts';
import { IS_OUT, type Plane } from './rules.ts';
import { GATES } from './rally.ts';

const a = (): FlightPath => [
  [40, 2, 7, 6, Math.PI - 0.1, 0, -Math.PI + 0.1, 1],
  [140, 3, 8, 11, -Math.PI + 0.1, 0.2, Math.PI - 0.1, 1],
  [240, 4, 10, 18, -1, 0.3, 0, 1],
];

test('a ghost takes the short turn across north and rolls smoothly through the join', () => {
  const halfway = at(a(), 90)!;
  assert.equal(halfway.x, 2.5);
  assert.equal(halfway.y, 7.5);
  assert.equal(halfway.z, 8.5);
  assert.ok(Math.abs(Math.abs(halfway.yaw) - Math.PI) < 1e-9);
  assert.ok(Math.abs(Math.abs(halfway.bank) - Math.PI) < 1e-9);
  assert.equal(halfway.pitch, 0.1);
  assert.equal(at(a(), 240)?.x, 4);
  assert.equal(at(a(), -10), null);
  assert.equal(at(a(), 400), null);
});

test('a retry and a gap in the recording never draw a plane teleporting across the fjord', () => {
  const path = a();
  path[2][7] = 2;
  assert.equal(at(path, 175), null);
  path[2][7] = 1;
  path[2][0] = 2000;
  assert.equal(at(path, 1925), null);
});

test('only a well formed flight from the best lap can be played', () => {
  for (const raw of [
    false,
    null,
    {},
    { ms: 30, path: [false] },
    { ms: 350, path: [...a().reverse()] },
    { ms: 350, path: [...a(), [330, Infinity, 0, 0, 0, 0, 0, 1]] },
  ]) {
    assert.equal(readFlight(raw), undefined);
  }
  const mem = { get: () => ({ ms: 350, path: a() }), set: () => assert.fail() };
  const ghost = new Ghost(mem);
  const pilot: Plane = {
    id: 1,
    color: 2,
    team: -1,
    score: 0,
    p: [1, 12, 10, 1, 0.2, 0.1, 0],
    life: 1,
    f: 0,
    kinds: '',
    rally: { since: 3, best: 0, last: 0 },
  };
  ghost.record(3, pilot, false, 350);
  assert.ok(ghost.at(3.09));
  ghost.record(7, { ...pilot, rally: { since: 7, best: 0, last: 0 } }, false, 340);
  assert.equal(ghost.at(7.09), null);
});

test('record at most ten poses a second, save just a new best, and start it in time with the following lap', () => {
  const sent: FlightPath[] = [];
  const trace = new Ghost({ get: () => null, set: f => sent.push(f.path) });
  let since = 3;
  const pilot = (x: number, f = 0): Plane => ({
    id: 1,
    color: 2,
    team: -1,
    score: 0,
    p: [x, 12, 10, 1, 0.2, 0.1, 0],
    life: 1,
    f,
    kinds: '',
    rally: { since, best: 0, last: 0 },
  });
  for (let i = 0; i < 120; i++) trace.record(3 + i / 60, pilot(i), false, undefined);
  since = 5;
  trace.record(5, pilot(0), false, undefined);
  assert.equal(sent.length, 0);
  const best = GATES.length * 3;
  for (let i = 1; i < 60 * best; i++)
    trace.record(5 + i / 60, pilot(i / 6, i >= 30 && i < 75 ? IS_OUT : 0), false, undefined);
  since += best;
  trace.record(since, pilot(1), true, best * 1000);
  assert.equal(sent.length, 1);
  assert.ok(sent[0].length <= best * 10 + 1);
  assert.equal(trace.at(since + 0.7), null);
  assert.ok(Math.abs(trace.at(since + 2.5)!.x - 25) < 0.2);
  const kept = JSON.stringify({ ms: best * 1000, path: sent[0] });
  assert.ok(kept.length < 24_000);
  assert.deepEqual(readFlight(JSON.parse(kept))?.path, sent[0]);
});
