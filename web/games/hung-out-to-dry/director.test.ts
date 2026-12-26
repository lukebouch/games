import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Director, MOST, reaching, type Subject } from './director.ts';

const HOOP = { x: 0, y: 50, z: 0, yaw: 0 };
const at = (id: number, n: number, soon = Infinity, on = true): Subject => ({ id, n, soon, on });
test('it starts with whoever has most, and moves on in time', () => {
  const d = new Director();
  const all = [at(1, 2), at(-1, 9), at(2, 6)];
  d.watch(all, HOOP, 10);
  assert.equal(d.who, -1);
  assert.ok(!d.watch(all, HOOP, 12));
  d.watch(all, HOOP, 10 + MOST + 1);
  assert.equal(d.who, 2);
});
test('it goes where something happened, but not too soon', () => {
  const d = new Director();
  const all = [at(1, 2), at(2, 6)];
  d.watch(all, HOOP, 10);
  d.happened(1);
  d.watch(all, HOOP, 11);
  assert.equal(d.who, 2);
  d.happened(1);
  d.watch(all, HOOP, 14);
  assert.equal(d.who, 1);
});
test('it shows the hoop when a full line comes to it, until a moment after it is through', () => {
  const d = new Director();
  d.watch([at(1, 8), at(2, 9)], HOOP, 10);
  d.watch([at(1, 8, 2), at(2, 9)], HOOP, 14);
  assert.ok(d.hoop);
  assert.equal(d.who, 1);
  d.happened(2);
  for (let t = 14; t < 16.5; t += 0.1) {
    d.watch([at(1, 8, 16.5 - t), at(2, 9)], HOOP, t);
    assert.ok(d.hoop);
  }
  d.watch([at(1, 0), at(2, 9)], HOOP, 17.3);
  assert.ok(d.hoop);
  d.watch([at(1, 0), at(2, 9)], HOOP, 18.6);
  assert.ok(!d.hoop);
  assert.equal(d.who, 2);
});
test('it leaves the hoop once it has gone elsewhere', () => {
  const d = new Director();
  d.watch([at(1, 8, 2)], HOOP, 10);
  d.watch([at(1, 8, 2)], HOOP, 14);
  assert.ok(d.hoop);
  for (let t = 14; t < 16; t += 0.1) d.watch([at(1, 8, 1)], { ...HOOP, x: 300 }, t);
  assert.ok(!d.hoop);
});
test('only who flies at the hoop is coming to it', () => {
  const from = { x: 0, y: 50, z: 110, yaw: 0, pitch: 0, v: 55 };
  assert.equal(reaching(from, HOOP), 2);
  assert.equal(reaching({ ...from, yaw: 1 }, HOOP), Infinity);
  assert.equal(reaching({ ...from, z: -30 }, HOOP), Infinity);
});
test('the viewer can choose, and let it choose again', () => {
  const d = new Director();
  const all = [at(1, 2), at(2, 6), at(-1, 1)];
  d.watch(all, HOOP, 10);
  d.step(all, 1);
  assert.equal(d.who, -1);
  d.happened(1);
  d.watch(all, HOOP, 60);
  assert.equal(d.who, -1);
  d.step(all, 1);
  assert.equal(d.who, 1);
  d.free();
  d.watch(all, HOOP, 61);
  assert.equal(d.who, 2);
});
test('it copes with whoever it watched leaving, and with nobody', () => {
  const d = new Director();
  d.watch([at(1, 2), at(2, 6)], HOOP, 10);
  assert.ok(d.watch([at(1, 2, Infinity, false)], HOOP, 11));
  assert.equal(d.who, 1);
  d.watch([], HOOP, 12);
  assert.equal(d.who, 0);
  d.step([], 1);
});
test('someone picked by hand who leaves is followed by someone else, from behind', () => {
  const d = new Director();
  const all = [at(1, 2), at(2, 6), at(3, 1)];
  for (let turns = 0; turns < 6; turns++) {
    d.free();
    d.watch(all, HOOP, 10 + turns * 100);
    d.step(all, 1);
    const left = all.filter(s => s.id !== d.who);
    assert.ok(d.watch(left, HOOP, 11 + turns * 100));
    assert.ok(left.some(s => s.id === d.who));
    assert.equal(d.shot, 'chase');
  }
});
