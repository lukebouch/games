import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameShuffle } from '../client/shuffle.ts';
import type { GameInfo } from '../protocol.ts';

const game = (id: string, min = 1, max = 8): GameInfo => ({
  id,
  name: id,
  tagline: '',
  about: '',
  players: [min, max],
  settings: {},
});
const first = () => 0;
const noSettings = () => ({});

test('shuffle runs through the shelf before repeating, including manual picks and the first game of a new cycle', () => {
  const games = [game('a'), game('b'), game('c')];
  const bag = new GameShuffle();
  bag.see('b', {});
  const draw = (random = first) => {
    const next = bag.next(games, 2, noSettings, random)!;
    bag.see(next.id, {});
    return next.id;
  };
  assert.deepEqual([draw(), draw(), draw(() => 0.99)], ['a', 'c', 'b']);
  assert.deepEqual([draw(), draw(), draw()], ['a', 'c', 'a']);
  const fresh = new GameShuffle();
  assert.equal(fresh.next(games, 2, noSettings, () => 0.99)?.id, 'c');
});

test('shuffle favors a seat for everyone and respects the settings this room has already seen', () => {
  const small = game('small', 1, 2),
    big = game('big', 3, 10);
  const map = game('map', 2, 12);
  map.settings.board = {
    label: 'Board',
    value: 1,
    options: [
      [1, 'Small', 2],
      [2, 'Large', 12],
    ],
  };
  const games = [small, map, big];
  const bag = new GameShuffle();
  assert.equal(bag.next(games, 1, noSettings), small);
  assert.equal(bag.next([map, big], 1, noSettings), undefined);
  assert.equal(bag.next(games, 5, noSettings), big);
  assert.equal(
    bag.next(games, 11, () => ({ board: 2 })),
    map,
  );
  bag.see('map', { board: 1 });
  assert.equal(
    bag.next(games, 11, () => ({ board: 2 })),
    big,
  );
  bag.see('map', { board: 2 });
  assert.equal(bag.next(games, 13, noSettings), map);
  assert.equal(bag.next([big], 5, noSettings), big);
});
