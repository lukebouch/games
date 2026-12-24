import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Baked } from '../../paintball/bake.ts';
import type { Box } from '../../paintball/world.ts';
import { steps, stepsOf } from './level.ts';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, more: Partial<Box> = {}): Box => ({ x0, y0, z0, x1, y1, z1, c: '#fff', ...more });
function up(boxes: Box[], fixed?: Map<Box, number>) { const it = steps(boxes, fixed); let r = it.next(); while (!r.done) r = it.next(); const all = r.value; return boxes.map(b => all.get(b) ?? 0); }

test('the smaller of two boxes with a face level with each other is drawn over the bigger, whichever comes first', () => {
  const big = box(0, 0, 0, 20, 1, 20), small = box(2, 0.5, 2, 4, 1, 4);
  assert.deepEqual(up([big, small]), [0, 1]); assert.deepEqual(up([small, big]), [1, 0]);
});
test('boxes that only touch, or face the other way, or are a centimetre apart are left as they are', () => {
  assert.deepEqual(up([box(0, 0, 0, 2, 1, 2), box(2, 0, 0, 4, 1, 2)]), [0, 0]);
  assert.deepEqual(up([box(0, 0, 0, 2, 1, 2), box(0.5, 1, 0.5, 1, 2, 1)]), [0, 0]);
  assert.deepEqual(up([box(0, 0, 0, 2, 1, 2), box(0.5, 0.5, 0.5, 1, 1.01, 1)]), [0, 0]);
});
test('no two of the wedges of a round roof are at the same step', () => {
  const l = up(Array.from({ length: 12 }, (_, i) => box(-1, 0, -4, 1, 1, 4, { ry: i * Math.PI / 12 })));
  assert.equal(new Set(l).size, 12);
});
test('leaning boxes are told apart too, and what stands already keeps its step', () => {
  assert.deepEqual(up([box(0, 0, 0, 4, 1, 4, { rx: 0.4 }), box(1, 0, 1, 3, 1, 3, { rx: 0.4 })]), [0, 1]);
  const old = box(0, 0, 0, 1, 1, 1), come = box(-5, 0, -5, 5, 1, 5);
  assert.deepEqual(up([old, come], new Map([[old, 3]])), [3, 4]);
});
test('a face of a ride that is level with a bigger one is a step over it', () => {
  const quad = (s: number, y: number) => [-s, y, -s, -s, y, s, s, y, s, s, y, -s], part = { pos: new Float32Array([...quad(1, 0), ...quad(3, 0), ...quad(1, 1)]) } as Baked;
  assert.deepEqual([...stepsOf(part)], [1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
});
