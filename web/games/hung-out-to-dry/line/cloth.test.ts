import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAUNDRY, wayOf } from './cloth.ts';
import * as land from '../land.ts';

test('the island hangs out every kind of laundry in every color it comes in, and never two of a kind on one line', () => {
  const seen = new Set(land.pegs().map((p, i) => wayOf(p.kind, i)));
  for (const [k, g] of LAUNDRY.entries()) {
    for (const [n, w] of g.ways.entries()) assert.ok(seen.has(w), `kind ${k} in color ${n}`);
  }
  for (const s of land.strung()) assert.equal(new Set(s.pegs.map(p => p.kind)).size, land.PEGS);
});
