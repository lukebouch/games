import test from 'node:test';
import assert from 'node:assert/strict';
import { spread, type Box, type Label, type Put } from './labels.ts';

const label = (x: number, y: number, w = 60, nw = 0): Label => ({ x, y, w, h: 12, nw, nh: nw ? 9 : 0 });
/** Everything written, a name and its note each on its own. */
const written = (l: Label, p: Put): Box[] => [
  { x: p.x, y: p.y, w: l.w, h: l.h },
  ...(p.note ? [{ x: p.x, y: p.y + (l.h + l.nh) / 2, w: l.nw, h: l.nh }] : []),
];
const meet = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 0.01 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - 0.01;

test('a name with nothing near it is written on its place, note and all', () => {
  assert.deepEqual(spread([label(150, 100, 60, 40)], [], 300, 200), [{ x: 150, y: 100, note: true }]);
});

test('names in a crowd are moved apart, and off whatever else is written there', () => {
  const all = [
    label(100, 100, 60, 50),
    label(110, 104, 70, 50),
    label(120, 98),
    label(96, 110, 50, 60),
    label(130, 112),
  ];
  const fixed = [{ x: 112, y: 88, w: 50, h: 10 }];
  const boxes = [...spread(all, fixed, 300, 200).map((p, i) => written(all[i], p)), fixed];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = 0; j < i; j++) {
      for (const a of boxes[i]) {
        for (const b of boxes[j]) assert.ok(!meet(a, b), `${i} is over ${j}`);
      }
    }
  }
});

test('names stay on the map, and lose their notes before they are written over each other', () => {
  const all = Array.from({ length: 5 }, (_, i) => label(20 + i, 3, 14, 14));
  const w = 90;
  const h = 32;
  const out = spread(all, [], w, h);
  const boxes = out.map((p, i) => written(all[i], p));
  for (const b of boxes.flat())
    assert.ok(
      b.x - b.w / 2 >= -0.01 && b.x + b.w / 2 <= w + 0.01 && b.y - b.h / 2 >= -0.01 && b.y + b.h / 2 <= h + 0.01,
    );
  assert.ok(out.some(p => !p.note));
  for (let i = 0; i < boxes.length; i++) {
    for (let j = 0; j < i; j++) assert.ok(!meet(boxes[i][0], boxes[j][0]), `${i} is over ${j}`);
  }
});
