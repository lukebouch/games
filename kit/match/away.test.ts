import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK, type Person } from '../../shared/protocol.ts';
import { robotId } from '../robots.ts';
import { Away, GRACE, MOST } from './away.ts';
import { Phases } from './phase.ts';

const setup = (n: number) => {
  const people: Person[] = Array.from({ length: n }, (_, i) => ({ id: i + 1, name: `P${i + 1}`, color: i, connected: true }));
  const away = new Away({ players: () => people });
  return { people, away, run: (s: number) => { for (let i = 0; i < Math.round(s / TICK); i++) away.tick(); } };
};
/** Ticks until they are no longer waited for. */
const wait = (away: Away, id: number) => { let n = 0; while (away.waits(id) && n < 9999) { away.tick(); n++; } return n * TICK; };
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) <= 2 * TICK, `${a}, not ${b}`);

test('someone who drops is waited for, again if they come back, and not for long in all', () => {
  const { people: [p], away, run } = setup(2);
  p.connected = false; near(wait(away, 1), GRACE);
  p.connected = true; assert.ok(away.waits(1)); run(0.1);
  p.connected = false; run(GRACE - 1); assert.ok(away.waits(1));
  p.connected = true; run(0.1); p.connected = false;
  near(wait(away, 1), MOST - 2 * GRACE + 1);
  p.connected = true; run(1); assert.ok(away.waits(1));
  p.connected = false; assert.ok(!away.waits(1)); run(60); assert.ok(!away.waits(1));
  p.connected = true; run(0.1); away.start(); p.connected = false; near(wait(away, 1), GRACE);
});
test('flapping adds up, however quick it is', () => {
  const { people: [p], away } = setup(2);
  let off = 0;
  for (let i = 0; i < 9999; i++) { p.connected = i % 2 === 0; if (!away.waits(1)) break; if (!p.connected) off++; away.tick(); }
  near(off * TICK, MOST);
});
test('being gone counts from when it began, and only those who are away use theirs up', () => {
  const { people: [p, q], away, run } = setup(2);
  p.connected = false; run(GRACE - 1); away.start(); near(wait(away, 1), 1);
  away.start(); assert.ok(!away.waits(1));
  q.connected = false; near(wait(away, 2), GRACE);
});
test('robots, strangers and whoever has left for good are never waited for', () => {
  const { people, away } = setup(2);
  assert.deepEqual([robotId(0), 0, 9].map(id => away.waits(id)), [false, false, false]);
  people[0].connected = false; assert.ok(away.waits(1)); people.shift(); assert.ok(!away.waits(1));
});
test('nobody is there only if there is someone who could be', () => {
  const { people, away } = setup(2);
  assert.ok(!away.nobody); people[0].connected = false; assert.ok(!away.nobody);
  people[1].connected = false; assert.ok(away.nobody);
  people.length = 0; assert.ok(!away.nobody);
});
test('a shortened clock gives back what it took, less what has passed, and no more than a hurry allows', () => {
  const p = new Phases('race', 100);
  assert.deepEqual([p.restore(), p.short(4), p.short(4), p.left], [false, true, false, 4]);
  p.tick(1); p.restore(); assert.equal(p.left, 99);
  p.short(4); assert.deepEqual([p.hurry(20), p.hurry(20), p.left], [true, false, 4]);
  p.tick(1); p.restore(); assert.equal(p.left, 19);
  p.short(4); p.hurry(p.left); assert.deepEqual([p.restore(), p.left], [false, 4]);
  p.enter('race', 100); p.short(4); p.enter('race', 50); assert.deepEqual([p.restore(), p.left], [false, 50]);
});
