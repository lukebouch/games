import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Drawing } from './drawing.ts';
import { MAX_OPS, MAX_POINTS_PER_OP } from './rules.ts';

const brush = { c: 2, w: 1 };

test('one drag keeps every point across chunk boundaries and undoes as one stroke', () => {
  const drawing = new Drawing();
  drawing.fill(5, 20, 30);
  const points = Array.from({ length: 3 * MAX_POINTS_PER_OP + 14 }, (_, i) => i % 537);
  // Batches from the pointer need not line up with the size of a drawing operation.
  for (let i = 0; i < points.length; i += 46) drawing.draw(1, { ...brush, p: points.slice(i, i + 46) });
  const strokes = drawing.ops.slice(1);
  assert.equal(strokes.length, 4);
  let last: number[] = [];
  const restored = strokes.flatMap((s, i) => {
    assert.equal(s.t, 's');
    assert.ok(s.p.length <= MAX_POINTS_PER_OP);
    if (i) assert.deepEqual(s.p.slice(0, 2), last);
    last = s.p.slice(-2);
    return s.p.slice(i ? 2 : 0);
  });
  assert.deepEqual(restored, points);
  drawing.clear();
  drawing.undo();
  drawing.undo();
  assert.deepEqual(
    drawing.ops.map(op => op.t),
    ['f'],
  );
  drawing.redo();
  assert.deepEqual(drawing.ops.slice(1), strokes);
  drawing.draw(1, { ...brush, p: [50, 10] });
  drawing.undo();
  assert.deepEqual(drawing.ops.slice(1), strokes);
});

test('finishing exactly at the limit leaves no extra dot and keeps the cap on a full canvas', () => {
  const d = new Drawing();
  for (let i = 0; i < MAX_OPS - 2; i++) d.fill(0, 1, 1);
  const batch = { ...brush, p: Array.from({ length: 60 }, (_, i) => i) };
  for (let i = 0; i < MAX_POINTS_PER_OP; i += 60) d.draw(1, batch);
  assert.equal(d.ops.length, MAX_OPS - 1);
  d.draw(1, batch);
  assert.ok(d.full);
  for (let i = 0; i < MAX_POINTS_PER_OP; i += 60) d.draw(1, batch);
  d.draw(2, batch);
  assert.equal(d.ops.length, MAX_OPS);
  d.undo();
  assert.equal(d.ops.length, MAX_OPS - 2);
  d.redo();
  assert.equal(d.ops.length, MAX_OPS);
});
