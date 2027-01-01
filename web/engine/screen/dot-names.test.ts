import test from 'node:test';
import assert from 'node:assert/strict';
import type { Box } from '../labels.ts';
import { dotNames } from './dot-names.ts';

const occupied = (a: Box, b: Box) => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

test('teammates on one spot spread around the dots without covering the player or one another', () => {
  const dots = [
    { x: 90, y: 60 },
    { x: 90, y: 60, name: 'Cola' },
    { x: 90, y: 60, name: 'Sprinkler' },
    { x: 90, y: 60, name: 'Turnip' },
    { x: 90, y: 60, name: 'Dove' },
  ];
  const names = dotNames(dots, 180, 120, n => n.length * 5);
  assert.equal(names.length, 4);
  for (const [i, a] of names.entries()) {
    assert.ok(!occupied(a, { x: 90, y: 60, w: 22, h: 22 }));
    for (const b of names.slice(i + 1)) assert.ok(!occupied(a, b));
  }
});

test('at an edge the name stays in the canvas. A teammate off the clipped map gets no label', () => {
  const names = dotNames(
    [
      { x: 3, y: 73, name: 'Thistle' },
      { x: 118, y: 1, name: 'Dove' },
      { x: -2, y: 38, name: 'Missing' },
    ],
    120,
    75,
    n => n.length * 6,
  );
  assert.deepEqual(
    names.map(a => a.text),
    ['Thistle', 'Dove'],
  );
  for (const a of names) {
    assert.ok(a.x - a.w / 2 >= 0 && a.x + a.w / 2 <= 120);
    assert.ok(a.y - a.h / 2 >= 0 && a.y + a.h / 2 <= 75);
  }
});

test('a packed spawn keeps names that fit and gives the rest back when they move apart', () => {
  const group = Array.from({ length: 12 }, (_, i) => ({ x: 60, y: 32, name: 'Player ' + i }));
  const crowded = dotNames(group, 120, 64, () => 43);
  assert.ok(crowded.length >= 2 && crowded.length < group.length);
  assert.deepEqual(
    dotNames(group, 120, 64, () => 43),
    crowded,
  );
  const free = group.map((d, i) => ({ ...d, x: 40 + (i % 4) * 80, y: 20 + Math.floor(i / 4) * 58 }));
  assert.equal(dotNames(free, 320, 180, () => 43).length, group.length);
});

test('an island label and its note keep their space as teammates move past', () => {
  const places = [{ x: 70, y: 78, w: 90, h: 21 }];
  const show = () => dotNames([{ x: 70, y: 60, name: 'Turnip' }], 180, 120, () => 32, places);
  const [above] = show();
  assert.ok(above);
  assert.ok(!occupied(above, places[0]));
  assert.equal(places.length, 1);
  places.push({ x: 70, y: 42, w: 90, h: 21 });
  const [beside] = show();
  assert.ok(beside && places.every(label => !occupied(beside, label)));
});
