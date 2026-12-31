import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testMatch } from '../../kit/testing/match.ts';
import { Drawing } from './drawing.ts';
import { doodleDash, type DoodleDashMatch } from './match.ts';
import { MAX_OPS, type Own, type View } from './rules.ts';

const pen = { c: 2, w: 1, p: [20, 30] };

test('undo and redo retrace strokes, fills and clears, including all the points of one drag', () => {
  const d = new Drawing();
  d.draw(7, pen);
  d.draw(7, { ...pen, p: [32, 20, 40, 10] });
  d.fill(1, 20, 30);
  const first = structuredClone(d.ops);
  d.clear();
  d.draw(8, pen);
  const last = structuredClone(d.ops);
  const rev = d.rev;
  d.undo();
  d.undo();
  assert.deepEqual(d.ops, first);
  d.undo();
  d.undo();
  assert.deepEqual(d.ops, []);
  d.undo();
  assert.equal(d.rev, rev + 4);
  d.redo();
  d.redo();
  assert.deepEqual(d.ops, first);
  d.redo();
  assert.deepEqual(d.ops, []);
  d.redo();
  d.redo();
  assert.deepEqual(d.ops, last);
  assert.equal(d.rev, rev + 8);
});

test('a new mark after undo starts a fresh path, and the next turn remembers no edits', () => {
  const d = new Drawing();
  d.draw(7, pen);
  d.fill(1, 5, 10);
  d.undo();
  d.draw(7, pen);
  d.redo();
  assert.deepEqual(
    d.ops.map(o => o.t),
    ['s', 's'],
  );
  d.undo();
  d.fill(2, 10, 5);
  d.redo();
  assert.deepEqual(
    d.ops.map(o => o.t),
    ['s', 'f'],
  );
  d.undo();
  d.clear();
  d.redo();
  assert.equal(d.ops.length, 0);
  d.fill(3, 5, 5);
  d.undo();
  d.begin();
  d.undo();
  d.redo();
  assert.deepEqual(d.ops, []);
  assert.deepEqual(d.history, { undo: false, redo: false });
});

test('repeated clearing cannot keep more than one full canvas in reserve', () => {
  const d = new Drawing();
  for (let i = 0; i < MAX_OPS + 4; i++) {
    d.draw(i, pen);
    d.clear();
  }
  let steps = 0;
  while (d.history.undo && steps < MAX_OPS * 3) {
    d.undo();
    steps++;
  }
  assert.equal(steps, 2 * MAX_OPS);
  assert.equal(d.history.undo, false);
});

test('only the artist sees the edit buttons and can recover a cleared drawing', () => {
  const t = testMatch<DoodleDashMatch>(doodleDash, 2, { robots: 0 }, { seed: 7 });
  const view = () => t.view() as View;
  const artist = view().drawer;
  const other = t.people.find(p => p.id !== artist)!.id;
  const mine = () => t.own(artist) as Own;
  t.input(artist, { a: 'pick', i: 0 });
  t.input(artist, { a: 'draw', id: 1, ...pen });
  t.input(artist, { a: 'clear' });
  assert.deepEqual(mine().history, { undo: true, redo: false });
  assert.equal((t.own(other) as Own).history, undefined);
  t.input(artist, { a: 'undo' });
  assert.equal(view().draw.length, 1);
  assert.equal(mine().history?.redo, true);
  t.input(other, { a: 'redo' });
  assert.equal(view().draw.length, 1);
  t.input(artist, { a: 'redo' });
  assert.equal(view().draw.length, 0);
  t.input(other, { a: 'guess', text: mine().word! });
  assert.equal(view().phase, 'reveal');
  assert.equal(mine().history, undefined);
  t.input(artist, { a: 'undo' });
  assert.equal(view().draw.length, 0);
});
