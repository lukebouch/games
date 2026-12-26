// What every part of Splashdown shares: which of two things a press of G is for, and which of what is near by gets a
// pin on the map.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nearby, plainly } from './parts.ts';

test('what is in front is more plainly meant than what is behind, and what is near than what is far', () => {
  const p = { body: { x: 0, z: 0 }, yaw: 0 };
  // They look along -z.
  assert.ok(plainly(p, { x: 0, z: -1.5 }) < plainly(p, { x: 0, z: 1 }));
  assert.ok(plainly(p, { x: 0, z: -1 }) < plainly(p, { x: 0, z: -1.5 }));
});

test('the map has one pin for each kind near by, on the nearest of it, that says what it is', () => {
  const at = (kind: string, x: number) => ({ kind, x, z: 0 });
  const all = [at('buggy', 40), at('buggy', -12), at('horse', 30), at('cart', 200)];
  const pins = nearby(
    all,
    { x: 0, z: 0 },
    110,
    o => `dune ${o.kind}`,
    () => '#fff',
  );
  assert.deepEqual(
    pins.map(p => [p.name, p.x]),
    [
      ['Dune buggy', -12],
      ['Dune horse', 30],
    ],
  );
});
