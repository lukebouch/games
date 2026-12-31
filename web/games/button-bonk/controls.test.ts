import assert from 'node:assert/strict';
import test from 'node:test';
import { drag, nudge } from './aim.ts';
import { read } from './input.ts';

test('a tap or a drag back to the start never shoots, even on a small board', () => {
  assert.equal(drag(0, 0, 780), null);
  assert.equal(drag(2, 1, 300), null);
  const shot = drag(0, -120, 600)!;
  assert.equal(shot.angle, -Math.PI / 2);
  assert.ok(shot.power > 0.5 && shot.power < 0.7);
  assert.equal(drag(0, -60, 300)?.power, shot.power);
});

test('dragging off the table and holding the keys still give the server a valid shot', () => {
  let shot = drag(900, 0, 350)!;
  assert.equal(shot.power, 1);
  for (let i = 0; i < 600; i++) {
    shot = nudge(shot, i < 300 ? 1 : -1, i < 300 ? 1 : -1);
    assert.ok(read({ round: 7, ...shot }));
  }
  assert.equal(shot.power, 1);
});
