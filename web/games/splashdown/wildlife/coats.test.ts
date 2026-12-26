import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEALT, deal } from './coats.ts';
import { KINDS, YOUNG, kindOf } from './kinds.ts';

test('a few rare coats are dealt a match, the same for everyone, to grown animals that are about', () => {
  const kinds = [0, 0, 1, 2, 5, 5, 7, 9, 12, 14].flatMap(k => [k << 2, (k << 2) | YOUNG]);
  const names = kinds.map(n => kindOf(n >> 2)!.name);
  const all = new Set<string>();
  for (let s = 0; s < 60; s++) {
    const got = deal(kinds, s * 3.7, false);
    assert.deepEqual([...got], [...deal(kinds, s * 3.7, false)]);
    assert.ok(got.size > 0 && got.size <= DEALT);
    for (const [i, c] of got) {
      assert.equal(c.split('/')[0], names[i]);
      assert.notEqual(kinds[i] & 3, YOUNG);
      assert.notEqual(c, 'fox/winter');
      all.add(c);
    }
  }
  assert.ok(all.size > 3, 'and others another time');
  assert.equal(deal([], 5, true).size, 0);
  const fox = KINDS.findIndex(k => k.name === 'fox') << 2;
  assert.ok([...deal([fox, fox, fox], 8, true).values()].includes('fox/winter'), 'one fox is white every winter');
});
