import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../paintball/kit.ts';
import { PLACES } from '../places.ts';
import { EMPTY, been, count, foundThisMatch, note, remember, secretsIn, spotted, tidy, turnPage, type Book } from './book.ts';
import { LOOKS, lookOf } from './emblems.ts';
import { SECRETS } from './secrets.ts';

const world = (() => {
  const k = new Kit({ name: 'secrets', w: 80, d: 80 }); k.zone(-30, 0, -30, 3, 3);
  k.mark('secret', 0, 0, 0, { n: 3 }); k.mark('secret', 20, 0, 0, { n: 7 }); k.box(0.4, 4, 8, '#888', 18, 0, 0); k.mark('secret', 30, 0, 20, { n: 9 }); k.box(1.4, 1.4, 1.4, '#888', 30, 0, 20); k.mark('secret', 5, 0, 30, { n: 999 });
  return k.done();
})();
const secrets = (x: number, z: number, y = 1.65) => spotted(world, x, y, z).filter(s => s.kind === 'secret').map(s => s.id);
test('a secret is found from close by, in plain sight', () => {
  assert.deepEqual(secrets(0, 3.5), [3]); assert.deepEqual(secrets(0, 5), []); assert.deepEqual(secrets(0, 0, 9), [], 'not from far above');
  assert.deepEqual(secrets(17, 0), [], 'not through a wall'); assert.deepEqual(secrets(21, 0), [7]);
  assert.deepEqual(secrets(30, 23), [9], 'its mark may be inside the thing itself'); assert.deepEqual(secrets(5, 30), [], 'nor one with no name');
});
test('a place is found by standing in it', () => { const p = PLACES[0]; assert.deepEqual(spotted(world, p.x + p.r - 1, 1, p.z).filter(s => s.kind === 'place').map(s => s.name), [p.name]); });
test('the log keeps each thing once, and counts it out of those there are', () => {
  const at = { kind: 'secret', name: 'x', id: 3 } as const, place = { kind: 'place', name: PLACES[1].name } as const, one = note(EMPTY, world, at);
  assert.equal(secretsIn(world).length, 3); assert.deepEqual([one.found.first, one.found.n, one.found.of], [true, 1, 3]);
  const again = note(one.book, world, at); assert.equal(again.book, one.book); assert.equal(again.found.first, false);
  const both = note(one.book, world, place); assert.deepEqual([both.found.n, both.found.of], [1, PLACES.length]); assert.deepEqual(both.book, { places: [place.name], secrets: [3] }); assert.deepEqual(EMPTY, { places: [], secrets: [] });
});
test('what was found of an older island is kept but not counted', () => { const b: Book = { places: ['Atlantis', PLACES[0].name], secrets: [3, 500] }; assert.deepEqual(count(b, world), { places: 1, secrets: 1 }); });
test('whatever is stored on the device can be anything', () => {
  assert.deepEqual(tidy({ places: ['a', 'a', 4], secrets: [1, 1, 'x', 2.5] }), { places: ['a'], secrets: [1] });
  for (const v of [null, 3, 'x', [], {}, { places: 3 }]) assert.equal(tidy(v), undefined);
});
test('what a match turned up is listed once each, until the next', () => {
  turnPage(); const at = { kind: 'place', name: 'Here' } as const;
  assert.ok(!been(at)); remember({ ...at, first: true, n: 1, of: 2 }); assert.ok(been(at)); assert.deepEqual(foundThisMatch().map(f => f.name), ['Here']);
  turnPage(); assert.equal(foundThisMatch().length, 0);
});
test('every place and secret has a model that says what it is', () => { for (const { name } of [...PLACES, ...SECRETS]) { assert.ok(LOOKS.includes(lookOf(name))); assert.notEqual(lookOf(name), 'sign', name); } assert.equal(new Set(SECRETS.map(s => s.n)).size, SECRETS.length); assert.equal(lookOf('Lighthouse Point'), 'lighthouse'); assert.equal(new Set(PLACES.map(p => lookOf(p.name))).size, PLACES.length, 'no two places look alike'); });
