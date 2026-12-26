import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, edges, type Profile } from '../history.ts';

const file = { id: 'test', game: 'test', at: 0, bytes: 0 };
test('pool tick counts and readings, keep missing metrics out of denominators', () => {
  const histogram = Array<number>(edges.length + 1).fill(0);
  histogram[40] = 99;
  histogram[60] = 1;
  const profile: Profile = {
    bands: [{ players: 2, samples: 2, sum: 400, peak: 300 }],
    work: { histogram, simulations: 50, simulationMs: 10, roomMs: 131, reconnects: 3, blocked: 0 },
  };
  const old = { bands: [{ players: 3, samples: 1, sum: 250, peak: 250 }] };
  const logs = [{ ...file, profile, seconds: 40 }, { ...file, profile: old, seconds: 60 }, file];
  const g = compare(logs);
  assert.equal(g.average, 650 / 3);
  assert.equal(g.peak, 300);
  assert.equal(g.size, 2.5);
  assert.equal(g.duration, 50);
  assert.equal(g.tails, 1);
  assert.equal(g.room, 1.31);
  assert.equal(g.simulation, 0.2);
  assert.equal(g.p99, 1);
  assert.equal(g.measured, 1);
  assert.equal(g.reconnects, 1);
  assert.equal(g.rows[1].extra, undefined);
  assert.equal(compare([...logs, ...logs]).rows[1].extra, 50);
  assert.equal(compare([file]).average, undefined);
  assert.equal(compare([file]).p99, undefined);
});
