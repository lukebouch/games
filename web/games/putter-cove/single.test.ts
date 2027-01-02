import assert from 'node:assert/strict';
import test from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { HOLES, MISS } from './course.ts';
import { putterCove } from './match.ts';
import { aimAt } from './roll.ts';
import { SETTINGS } from './rules.ts';

const first = { hole: 0, stroke: 0, ...aimAt(HOLES[0].tee, HOLES[0].cup) };

test('a single tee counts one putt once and celebrates a solo ace', () => {
  assert.ok(SETTINGS.holes.options.some(([n]) => Number(n) === 1));
  const t = testMatch(putterCove, 1, { holes: 1 });
  assert.ok(t.until(m => m.view().phase === 'play'));
  t.input(1, first);
  assert.ok(t.until(m => !!m.result, 10));
  assert.equal(t.m.result, 'Hole in one on Welcome Pier!');
  assert.deepEqual(t.m.view().players[0].card, [1]);
});

test('a timed-out single green ends the round with a seven on the selected tee', () => {
  const t = testMatch(putterCove, 1, { holes: 1, seconds: 30, course: 1, bayStart: 8 });
  assert.ok(t.until(m => !!m.result, 40));
  assert.equal(t.m.result, '7 on Festival Night');
  assert.deepEqual(t.m.view().players[0].card, [MISS]);
});

test('one green can decide a multiplayer round after the last player putts', () => {
  const t = testMatch(putterCove, 2, { holes: 1, seconds: 30 });
  assert.ok(t.until(m => m.view().phase === 'play'));
  t.input(1, first);
  assert.ok(t.until(m => m.view().players[0].ball.in, 5));
  assert.equal(t.m.view().phase, 'play');
  assert.ok(t.until(m => !!m.result, 40));
  assert.equal(t.m.result, 'p1 wins!');
  assert.deepEqual(
    t.m.view().players.map(p => p.card),
    [[1], [MISS]],
  );
});
