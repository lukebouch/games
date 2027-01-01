import assert from 'node:assert/strict';
import test from 'node:test';
import { podiumOf } from './seen.ts';
import type { PlayerView } from './rules.ts';

function places(...scores: number[]) {
  const players = scores.map((score, id): PlayerView => ({
    id,
    color: id,
    score,
    turnScore: 0,
    guessed: false,
    drawing: false,
  }));
  return podiumOf(players).map(({ player, place }) => [player.id, place]);
}

test('a tie for gold leaves bronze for the next score, and tied runners-up share their place too', () => {
  assert.deepEqual(places(8, 8, 20, 20, 4), [
    [2, 1],
    [3, 1],
    [0, 3],
    [1, 3],
    [4, 5],
  ]);
  assert.deepEqual(places(4, 8, 4), [
    [1, 1],
    [0, 2],
    [2, 2],
  ]);
});

test('nobody wins a medal when nobody scored', () => {
  assert.deepEqual(places(0, 0), [
    [0, null],
    [1, null],
  ]);
});
