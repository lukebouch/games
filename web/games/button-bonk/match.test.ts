import assert from 'node:assert/strict';
import test from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { buttonBonk } from './match.ts';

function aim(count = 2, robots = 0) {
  const t = testMatch(buttonBonk, count, { robots, rounds: 3, seconds: 8 });
  assert.ok(t.until(() => t.view().phase === 'aim', 4));
  return t;
}

const up = { round: 1, angle: -Math.PI / 2, power: 0.58 };

test('only the owner sees a locked shot until everybody launches together', () => {
  const t = aim();
  const first = t.view().players[0];
  t.input(1, up);
  t.run(1);
  const locked = { ...first, locked: true };
  assert.deepEqual(t.view().players[0], locked);
  assert.deepEqual(t.watch().view.players[0], locked);
  assert.deepEqual(t.own(1), { ack: 1, shot: up });
  assert.deepEqual(t.own(2), { ack: 0, shot: null });
  assert.equal(t.watch().own, null);
  t.input(2, { ...up, angle: Math.PI / 2 });
  t.run(0.2);
  const { players, phase } = t.view();
  assert.equal(phase, 'slide');
  assert.ok(players[0].y < first.y && players[1].y > -first.y);
  assert.deepEqual(t.own(1), { ack: 1, shot: null });
});

test('a solo player scores once at rest, keeps the total and can play straight through to a result', () => {
  const t = aim(1);
  for (let round = 1; round <= 3; round++) {
    assert.ok(t.until(() => t.view().phase === 'aim', 5));
    const p = t.view().players[0];
    assert.equal(p.score, (round - 1) * 5);
    assert.equal(p.gain, 0);
    assert.equal(p.locked, false);
    t.input(1, { ...up, angle: Math.atan2(-p.y, -p.x), round });
    t.run(0.6);
    assert.equal(t.view().players[0].score, p.score);
    assert.ok(t.until(() => t.view().phase === 'score', 3));
    t.run(1);
    assert.equal(t.view().players[0].score, round * 5);
    assert.equal(t.view().players[0].gain, 5);
  }
  t.run(4);
  assert.equal(t.m.result, '15 of 15 points!');
});

test('a missed turn stays put, and a late message cannot fire next round’s shot', () => {
  const t = aim();
  const other = t.view().players[1];
  t.input(1, up);
  t.run(7);
  assert.equal(t.view().phase, 'aim');
  assert.ok(t.until(() => t.view().phase === 'score', 4));
  assert.deepEqual(t.view().players[1], other);
  assert.equal(t.view().players[0].gain, 5);
  assert.ok(t.until(() => t.view().round === 2, 5));
  t.input(1, up);
  t.input(2, { ...up, round: 2, power: Infinity });
  assert.deepEqual(t.own(1), { ack: 2, shot: null });
  assert.deepEqual(t.own(2), { ack: 0, shot: null });
  t.run(40);
  assert.equal(t.m.result, 'p1 wins!');
});

test('a robot plans without seeing human aim, a person taking the seat gets a fresh shot', () => {
  const t = aim(1, 1);
  t.run(5);
  const robot = t.view().players[1];
  assert.ok(robot.locked);
  const p = t.join();
  assert.equal(t.view().players.length, 2);
  assert.deepEqual(t.view().players[1], { ...robot, id: p.id, locked: false });
  assert.deepEqual(t.own(p.id), { ack: 0, shot: null });
  t.input(1, up);
  t.run(0.5);
  assert.equal(t.view().phase, 'aim');
  t.leave(p.id);
  t.run(0.25);
  assert.equal(t.view().phase, 'slide');
});

test('a player arriving mid-slide can watch without blocking a shot and play the next round', () => {
  const t = aim(1);
  t.input(1, up);
  t.run(0.3);
  const p = t.join();
  assert.equal(t.view().players[1].waiting, true);
  assert.ok(t.until(() => t.view().phase === 'aim', 5));
  assert.equal(t.view().players[0].score, 5);
  assert.equal(t.view().players[1].waiting, false);
  t.input(p.id, { ...up, round: 2 });
  assert.equal(t.view().players[1].locked, true);
});

test('the pinwheel varies who gets each lane and still starts two opponents across from one another', () => {
  const starts = new Set<number>();
  for (let seed = 1; seed <= 32; seed++) {
    const t = testMatch(buttonBonk, 2, { table: 2, robots: 0 }, { seed });
    const [a, b] = t.view().players;
    assert.equal(a.x + b.x, 0);
    assert.equal(a.y + b.y, 0);
    starts.add(a.place);
  }
  assert.equal(starts.size, 8);
});

test('the journal waits for launch to record shots, then shows how the result was decided', () => {
  const t = aim();
  t.input(1, up);
  assert.doesNotMatch(t.m.journal(), /"power"/);
  t.input(2, { ...up, angle: 0, power: 0.15 });
  t.run(60);
  const lines = t.m
    .journal()
    .trim()
    .split('\n')
    .map(s => JSON.parse(s));
  assert.equal(lines.filter(l => l.k === 'launch').length, 3);
  assert.equal(lines.find(l => l.k === 'score').players[0].gain, 5);
  assert.equal(lines.at(-1).result, t.m.result);
  assert.equal(t.m.monitor().players[0].stats.Points, 5);
});
