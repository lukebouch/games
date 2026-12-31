import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { moonMarket } from './match.ts';
import { read } from './input.ts';

const bid = (fruit: number, coins: number, round = 1) => ({ fruit, coins, round });
const open = (people = 3, shoppers = 2, seed = 7) => {
  const game = testMatch(moonMarket, people, { shoppers, rounds: 5, seconds: 10 }, { seed });
  assert.ok(game.until(m => m.view().phase === 'bid'));
  return game;
};

test('a bid can change before closing and no other seat, spectator, monitor or journal sees either choice', () => {
  const a = open();
  const b = open();
  const before = a.m.journal();
  a.input(1, bid(0, 7));
  assert.equal(a.m.journal(), before);
  b.input(1, bid(1, 3));
  a.tick();
  b.tick();
  assert.deepEqual(a.view(), b.view());
  assert.deepEqual(a.own(2), b.own(2));
  assert.equal(a.own(SPECTATOR), null);
  assert.deepEqual(a.m.monitor(), b.m.monitor());
  const pending = a.m.journal();
  a.input(1, bid(2, 4));
  assert.equal(a.m.journal(), pending);
  assert.deepEqual(a.own(1), { ack: 2, bid: { fruit: 2, coins: 4 } });
  a.leave(1);
  a.join(1);
  assert.equal(a.own(1).bid.coins, 4);
  assert.equal(a.view().players[0].coins, 9);
});

test('the two biggest bids cancel and the underbidder pays, with income only at the next auction', () => {
  const t = open();
  const value = t.view().stars[1];
  t.input(1, bid(1, 8));
  t.input(2, bid(1, 8));
  t.input(3, bid(1, 2));
  t.tick();
  const { players } = t.m.view();
  assert.deepEqual(
    players.map(p => p.sale?.result),
    ['tie', 'tie', 'win'],
  );
  assert.deepEqual(
    players.map(p => p.coins),
    [9, 9, 7],
  );
  assert.deepEqual(
    players.map(p => p.score),
    [0, 0, value],
  );
  assert.deepEqual(players[2].basket, [0, 1, 0]);
  assert.equal(t.own(1).bid, null);
  assert.ok(t.until(m => m.view().round === 2));
  assert.deepEqual(
    t.m.view().players.map(p => p.coins),
    [12, 12, 10],
  );
  assert.equal(t.m.view().players[2].sale, null);
});

test('invalid, stale, disconnected, spectator and unaffordable bids never reserve a stall', () => {
  for (const raw of [bid(0, 0), bid(-1, 1), bid(3, 1), bid(0, 1.5), bid(0, Infinity), bid(0, 13), bid(0, 3, 0)]) {
    assert.equal(read(raw), null);
  }
  const t = open(2);
  t.input(1, bid(1, 10));
  t.input(1, bid(1, 1, 2));
  t.input(SPECTATOR, bid(2, 6));
  t.leave(1);
  t.input(1, bid(0, 3));
  t.join(1);
  assert.equal(t.own(1).bid, null);
  t.input(2, bid(0, 9));
  t.run(10.1);
  assert.equal(t.view().players[0].sale.result, 'pass');
  assert.equal(t.view().players[1].coins, 0);
  assert.ok(t.until(m => m.view().round === 2));
  t.input(2, bid(1, 1, 1));
  t.input(2, bid(2, 4, 2));
  assert.equal(t.own(2).bid, null);
  t.input(2, bid(1, 3, 2));
  assert.equal(t.own(2).bid.coins, 3);
});

test('a completed set pays once, and the bonus survives the next auction', () => {
  const t = open(2);
  let sum = 0;
  for (let round = 1; round <= 5; round++) {
    const fruit = (round - 1) % 3;
    const stars = t.view().stars;
    t.input(1, bid(fruit, 1, round));
    t.input(2, bid((fruit + 1) % 3, 2, round));
    t.tick();
    sum += stars[fruit];
    assert.equal(t.view().players[0].score, sum + (round >= 3 ? 5 : 0));
    t.run(5);
  }
  assert.ok(t.m.result);
});

test('shared first place produces a tie unless nobody scored', () => {
  const empty = open(2);
  const tied = open(2);
  for (let round = 1; round <= 5; round++) {
    empty.input(1, bid(0, 1, round));
    empty.input(2, bid(0, 1, round));
    empty.run(5);
    const values = tied.view().stars;
    tied.input(1, bid(round < 3 ? values.indexOf(2 + round) : 0, 1, round));
    tied.input(2, bid(round < 3 ? values.indexOf(5 - round) : 0, 1, round));
    tied.run(5);
  }
  assert.equal(empty.m.result, 'No fruit sold!');
  assert.deepEqual(
    tied.m.view().players.map(p => p.score),
    [7, 7],
  );
  assert.equal(tied.m.result, 'p1 and p2 tie!');
});

test('the robots finish a market by themselves and a latecomer can take a place without seeing a robot bid', () => {
  const t = open(1, 8);
  t.run(5);
  const { id } = t.join();
  assert.equal(t.m.view().players.length, 8);
  assert.deepEqual(t.own(id), { ack: 0, bid: null });
  t.remove(id);
  t.remove(1);
  t.run(110);
  assert.ok(t.m.result);
  const end = t.m.view();
  assert.ok(end.players.some(p => p.score > 0));
  assert.ok(end.players.every(p => p.coins >= 0 && p.coins <= 12));
  const log = t.m
    .journal()
    .trim()
    .split('\n')
    .map(line => JSON.parse(line));
  assert.equal(log.filter(l => l.k === 'sold').length, 5);
  assert.equal(log.at(-1).result, t.m.result);
});

test('a newcomer between auctions takes a seat only when the next one opens', () => {
  const t = open(2);
  for (let round = 1; round <= 5; round++) {
    t.input(1, bid(0, 2, round));
    t.input(2, bid(2, 2, round));
    if (round > 1) t.input(3, bid(1, 1, round));
    t.tick();
    assert.equal(t.m.view().phase, 'sold');
    assert.equal(t.m.accepting(), round < 5);
    if (round === 1) {
      t.join(3);
      assert.equal(t.own(3), null);
      assert.equal(t.m.view().players.length, 2);
    }
    t.run(4.2);
    if (round === 1) {
      assert.deepEqual(t.own(3), { ack: 0, bid: null });
      assert.equal(t.m.view().players.length, 3);
    }
  }
  assert.ok(t.over);
});
