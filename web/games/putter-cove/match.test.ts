import assert from 'node:assert/strict';
import test from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { putterCove } from './match.ts';
import { HOLES, LIMIT, MISS } from './course.ts';
import { aimAt, resting } from './roll.ts';

const setup = (n = 2, robots = 0) => testMatch(putterCove, n, { holes: 3, seconds: 30, robots });
const first = { hole: 0, stroke: 0, ...aimAt(HOLES[0].tee, HOLES[0].cup) };

test('simultaneous putts pass through one another and keep separate scorecards', () => {
  const t = setup();
  t.input(1, first);
  assert.equal(t.m.view().players[0].strokes, 0);
  assert.ok(t.until(m => m.view().phase === 'play'));
  for (const id of [1, 2]) t.input(id, first);
  assert.equal(t.own(SPECTATOR), null);
  assert.deepEqual(t.own(2), { ack: 1 });
  t.input(1, { ...first, stroke: 1, power: 0.3 });
  assert.ok(t.until(m => m.view().phase === 'card', 5));
  for (const p of t.m.view().players) assert.deepEqual([p.strokes, p.score, ...p.card], [1, 1, 1]);
  assert.ok(t.until(m => m.view().hole === 1));
  t.input(1, first);
  assert.equal(t.m.view().players[0].strokes, 0);
  assert.match(t.m.journal(), /Welcome Pier/);
});

test('bad input and a duplicate after a short putt cannot spend another stroke', () => {
  const t = setup();
  t.run(4);
  for (const power of [-1, 0, 0.01, 2, '1', NaN, Infinity]) t.input(1, { ...first, power });
  assert.equal(t.m.view().players[0].strokes, 0);
  for (let stroke = 0; stroke < LIMIT; stroke++) {
    const putt = { ...first, stroke, power: 0.07 };
    t.input(1, putt);
    t.run(0.35);
    t.input(1, putt);
    assert.equal(t.m.view().players[0].strokes, stroke + 1);
  }
  t.input(2, first);
  t.run(3);
  assert.deepEqual(
    t.m.view().players.map(p => p.card),
    [[MISS], [1]],
  );
});

test('the clock waits for a putt in flight and refuses one made after time', () => {
  const t = setup();
  assert.ok(t.until(m => m.view().phase === 'play' && m.view().left < 0.15));
  t.input(1, first);
  t.run(0.3);
  assert.equal(t.m.view().left, 0);
  assert.ok(!resting(t.m.view().players[0].ball));
  t.input(2, first);
  t.run(2);
  assert.deepEqual(
    t.m.view().players.map(p => p.score),
    [1, MISS],
  );
});

test('a returning player keeps their roll and a late arrival scores seven for missed holes', () => {
  const t = setup(1);
  t.run(3.5);
  t.input(1, first);
  t.leave(1);
  t.run(0.6);
  t.join(1);
  assert.equal(t.m.view().players[0].strokes, 1);
  t.run(2);
  t.join(2);
  assert.deepEqual(
    t.m.view().players.map(p => p.score),
    [1, MISS],
  );
  t.run(102);
  assert.equal(t.m.result, 'p1 wins!');
});

test('reloading the last player at rest leaves time to return and restores the clock', () => {
  const t = setup(1);
  t.run(5);
  t.leave(1);
  t.run(3);
  assert.equal(t.m.view().phase, 'play');
  t.join(1);
  t.tick();
  assert.ok(t.m.view().left > 24);
  t.input(1, first);
  t.run(2);
  assert.deepEqual(t.m.view().players[0].card, [1]);
});

test('a whole robot group plays nine holes to a finish', () => {
  const t = testMatch(putterCove, 0, { holes: 9, robots: 7 });
  assert.ok(t.until(m => !!m.result, 240));
  const players = t.m.view().players;
  assert.equal(players.length, 7);
  assert.equal(t.m.view().phase, 'over');
  for (const p of players) {
    assert.equal(p.card.length, 9);
    assert.ok(p.card.every(n => n >= 1 && n <= MISS));
    assert.equal(
      p.card.reduce((a, b) => a + b, 0),
      p.score,
    );
  }
});
