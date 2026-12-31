import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relative } from './score.ts';
import { HOLES, MISS } from './course.ts';

test('the comparison with par counts exactly the holes on the card', () => {
  const read = (...card: number[]) => relative({ card, score: card.reduce((n, s) => n + s, 0) }, HOLES);
  assert.equal(read(), '–');
  assert.equal(read(1), '−1');
  assert.equal(read(MISS), '+5');
  for (let i = 1; i <= HOLES.length; i++) {
    const pars = HOLES.slice(0, i).map(h => h.par);
    assert.equal(read(...pars), 'E');
    assert.equal(read(...pars.slice(0, -1), pars.at(-1)! + 1), '+1');
  }
});
