// Robots hauling a whole job, for the tests.
import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import * as P from './physics.ts';
import { levels } from './levels/index.ts';
import { HaulMatch, deadWeight } from './match.ts';
import { Crew } from './robot.ts';
import { testMatch } from '../../kit/testing/match.ts';

/** Robots are chaotic: the last digit of a number, which depends on the machine, can tie them in knots. So they get this many goes. */
const GOES = 24;

/** A whole match of one job, on the relaxed clock for anyone alone, played through the same inputs people send. A late robot starts with the load moved a hair, or only the first six would differ. */
function play(level: number, n: number, late: number) {
  const start = (ctx: unknown) => new HaulMatch(ctx as ConstructorParameters<typeof HaulMatch>[0], [level]);
  const { m, people, tick, input } = testMatch({ ...deadWeight, start }, n, { retries: 0, time: n === 1 ? 150 : 100 });
  let crew: Crew | null = null, seq = 0;
  const g = Array(n).fill(0), dirs = Array.from({ length: n }, () => ({ dx: 0, dy: 0 }));
  for (let k = 0; !m.result && k < 60 * 600; k++) {
    if (m.phase.is('play') && (k + late) % 6 === 0) {
      if (!crew) { m.world.load.x += late * 1e-9; crew = new Crew(m.course, m.world); }
      const w = P.copy(m.world);
      for (const id of crew.think(w)) g[id - 1]++;
      w.movers.forEach(q => (dirs[q.id - 1] = { dx: q.dx, dy: q.dy }));
    }
    seq++;
    people.forEach((p, i) => input(p.id, { seq, ...dirs[i], g: g[i] }));
    tick();
  }
  return m;
}

/** Some go of a crew this size delivers the load. */
export function delivers(t: TestContext, level: number, size: number) {
  let m = play(level, size, 0), goes = 1;
  for (; goes < GOES && !m.won; goes++) m = play(level, size, goes);
  const e = m.log[0];
  t.diagnostic(`go ${goes}: ${e.outcome} after ${e.seconds} s with ${e.damage}% damage, par ${levels[level].par}`);
  assert.equal(e.outcome, 'delivered');
  assert.match(m.result!, /^Delivered! [123] of 3 stars$/);
  assert.equal(m.view().tally.length, size);
}
