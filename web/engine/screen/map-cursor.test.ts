import assert from 'node:assert/strict';
import test from 'node:test';
import { MapCursor, mapPoint } from './map-cursor.ts';

test('only the drawn map takes a tap, including its four corners', () => {
  const box = { left: 40, top: 80, width: 320, height: 160 };
  assert.deepEqual(mapPoint(box, 40, 80), { x: 0, z: 0 });
  assert.deepEqual(mapPoint(box, 360, 240), { x: 1, z: 1 });
  assert.deepEqual(mapPoint(box, 120, 200), { x: 0.25, z: 0.75 });
  for (const [x, y] of [
    [39, 85],
    [361, 230],
    [46, 79],
    [95, 241],
  ])
    assert.equal(mapPoint(box, x, y), null);
  assert.equal(mapPoint({ ...box, height: 0 }, 50, 80), null);
});

test('one person holding one gesture can mark the map once, in thousandths of the visible field', () => {
  const cursor = new MapCursor();
  assert.equal(cursor.start('keys'), false);
  cursor.open(400, 200);
  assert.equal(cursor.start('keys'), true);
  assert.equal(cursor.start('pad'), false);
  cursor.move(100, -80);
  assert.equal(cursor.finish('pad'), null);
  assert.deepEqual(cursor.finish('keys'), { a: 'mark', x: 750, z: 100 });
  assert.equal(cursor.finish('keys'), null);
  cursor.start('mouse');
  cursor.move(1000, -500);
  assert.deepEqual(cursor.finish('mouse'), { a: 'mark', x: 1000, z: 0 });
  cursor.start(12, { x: 0.0346, z: 0.6995 });
  assert.deepEqual(cursor.finish(12), { a: 'mark', x: 35, z: 700 });
});

test('a closed map, changing its size or losing the pointer cancels a mark', () => {
  const cursor = new MapCursor();
  cursor.open(320, 160);
  cursor.start('keys');
  cursor.close();
  assert.equal(cursor.finish('keys'), null);
  cursor.open(320, 160);
  cursor.start(7);
  cursor.open(160, 320);
  assert.equal(cursor.finish(7), null);
  cursor.start('pad');
  cursor.cancel();
  assert.equal(cursor.finish('pad'), null);
  cursor.start('keys');
  cursor.open(160, 320);
  assert.deepEqual(cursor.finish('keys'), { a: 'mark', x: 500, z: 500 });
});
