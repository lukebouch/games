import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closeBids, valueOf } from './auction.ts';

const offer = (coins: number, fruit = 0) => ({ coins, fruit });

test('equal prices strike each other out, even three ways, before the next unique offer wins', () => {
  assert.deepEqual(closeBids([offer(7), offer(4), offer(7), offer(7), offer(2), null]), [
    'tie',
    'win',
    'tie',
    'tie',
    'low',
    'pass',
  ]);
  assert.deepEqual(closeBids([offer(9), offer(9), offer(3), offer(3)]), ['tie', 'tie', 'tie', 'tie']);
  assert.deepEqual(closeBids([offer(1), offer(2), offer(3)]), ['low', 'low', 'win']);
});

test('other stalls and the order of play have no say in a sale', () => {
  const bids = [offer(4, 2), offer(4, 0), offer(5, 2), offer(4, 1), offer(5, 2)];
  const verdicts = ['win', 'win', 'tie', 'win', 'tie'];
  assert.deepEqual(closeBids(bids), verdicts);
  assert.deepEqual(closeBids([...bids].reverse()), verdicts.reverse());
  assert.deepEqual(closeBids([null, null]), ['pass', 'pass']);
});

test('a trio pays once per complete set, even with spare fruit', () => {
  const price = [3, 5, 4];
  assert.equal(valueOf(price, [0, 1, 2], 0), 8);
  assert.equal(valueOf(price, [1, 1, 2], 0), 3);
  assert.equal(valueOf(price, [2, 1, 2], 1), 10);
  assert.equal(valueOf(price, [0, 0, 0], 2), 4);
});
