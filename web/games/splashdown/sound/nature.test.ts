import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CALLS, HZ, LOOPS, make, takesOf } from './nature.ts';

test('what nature is made of is sound: as loud as the rest, never past full, and the loops go round without a step', () => {
  for (const what of [...LOOPS, ...CALLS]) {
    const x = make(what);
    const step = Math.abs(x[0] - x[x.length - 1]);
    let top = 0;
    let usual = 0;
    let sum = 0;
    for (let i = 1; i < x.length; i++) {
      top = Math.max(top, Math.abs(x[i]));
      usual = Math.max(usual, Math.abs(x[i] - x[i - 1]));
      sum += x[i] * x[i];
    }
    assert.ok(top <= 0.96 && Math.sqrt(sum / x.length) > 0.01 && x.length > HZ / 2, what);
    if ((LOOPS as string[]).includes(what)) assert.ok(step <= usual, `${what} steps by ${step} as it goes round`);
    else assert.ok(Math.abs(x[0]) < 0.02 && Math.abs(x[x.length - 1]) < 0.02, `${what} begins or ends with a click`);
  }
  assert.notDeepEqual(make('bird', 0).slice(0, 4000), make('bird', takesOf('bird') - 1).slice(0, 4000));
});
