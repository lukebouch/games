import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dice } from '../../kit/testing/match.ts';
import {
  END,
  DEPOT,
  PLATFORMS,
  arrivals,
  district,
  itinerary,
  leave,
  nextNode,
  post,
  roll,
  switches,
  type Arrival,
  type Train,
} from './rail.ts';

test('every schedule visits each platform once per eight departures and never repeats at the join', () => {
  for (let seed = 0; seed < 100; seed++) {
    const trips = itinerary(24, dice(seed));
    assert.equal(trips.length, 24);
    for (let i = 0; i < 24; i += 8) assert.deepEqual(trips.slice(i, i + 8).sort(), PLATFORMS);
    assert.ok(trips.every((n, i) => !i || trips[i - 1] !== n));
    assert.ok(trips[0] <= 1, 'the first trip practices the first exit');
    assert.ok(trips[1] > 1, 'the next one goes around the bend');
  }
});

test('one person covers each switch and no signal operator is left without a job', () => {
  for (let n = 1; n <= 8; n++) {
    const crews = PLATFORMS.map(i => post(i, n));
    assert.equal(new Set(crews).size, n);
    const work = Array.from({ length: n }, (_, i) => crews.filter(j => j === i).length);
    assert.ok(Math.max(...work) - Math.min(...work) <= 1);
  }
});

test('every platform needs one turn off the main line and a choice at the fork', () => {
  for (const platform of PLATFORMS) {
    const exit = district(platform);
    assert.equal(nextNode(exit, true), exit + 1);
    assert.equal(nextNode(exit + 1, platform % 2 === 1), 8 + platform);
    for (let i = 0; i < exit; i += 2) assert.equal(nextNode(i, false), i + 2);
  }
  assert.equal(nextNode(6, false), END);
});

function run(settings: boolean[]) {
  const points = switches();
  points.forEach((s, i) => (s.thrown = settings[i] ?? false));
  const trains: Train[] = [leave(0, 3, 0)];
  const history = [DEPOT];
  const done: Arrival[] = [];
  for (let time = 1; time <= 1800 && trains.length; time++) {
    const t = trains[0];
    if (t.due === time) history.push(t.to);
    done.push(...roll(trains, points, time));
  }
  assert.equal(trains.length, 0);
  assert.equal(done.length, 1);
  return { history, points, result: done[0] };
}

test('a main line exit serves one train, the branch keeps its setting', () => {
  const { history, points, result } = run([false, false, true, true]);
  assert.deepEqual(history, [DEPOT, 0, 2, 3, 11]);
  assert.equal(result.platform, 3);
  assert.equal(result.destination, 3);
  assert.equal(points[2].thrown, false);
  assert.equal(points[3].thrown, true);
  assert.equal(points[2].serial, 1);
});

test('the wrong platform and a missed exit are different outcomes, both counted once', () => {
  assert.equal(run([true]).result.platform, 0);
  const { history, result } = run([]);
  assert.deepEqual(history, [DEPOT, 0, 2, 4, 6, END]);
  assert.equal(result.platform, null);
  assert.deepEqual(arrivals([result]), { delivered: 0, missed: 1, wrong: 0, streak: 0, best: 0 });
});
