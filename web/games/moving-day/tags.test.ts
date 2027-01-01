import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reserve, type Space } from './tags.ts';

test('sixteen movers in one doorway keep their names within one row of their hats', () => {
  const busy: Space[] = [];
  const names = Array.from({length:16},(_,n)=>reserve(busy,{x:110+n,y:205},24,20,n===0?'mine':'name'));
  assert.equal(names[0],205);
  assert.equal(names[1],184);
  assert.deepEqual(names.slice(2),Array(14).fill(null));
  assert.equal(busy.length,2);
  // As soon as a mover steps clear, show their name again.
  assert.equal(reserve(busy,{x:185,y:205},24,20,'name'),205);
});

test('the cab, grip counts and stuck messages always get room, even in a crush', () => {
  const busy: Space[] = [];
  const door = {x:80,y:140};
  assert.equal(reserve(busy,door,45,16,'below'),156);
  assert.equal(reserve(busy,door,38,16,'mine'),140);
  assert.equal(reserve(busy,door,35,16,'above'),123);
  assert.equal(reserve(busy,door,35,16,'above'),106);
  assert.equal(reserve(busy,door,15,16,'below'),173);
  assert.equal(reserve(busy,door,35,16,'name'),null);
  assert.equal(reserve(busy,{x:160,y:140},10,16,'name'),140);
  assert.deepEqual(door,{x:80,y:140});
});
