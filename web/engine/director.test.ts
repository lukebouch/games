import test from 'node:test';
import assert from 'node:assert/strict';
import { Director, type Runner } from './director.ts';

const player = (id: number, z = 0): Runner => ({ id, team: -1, x: 0, y: 0, z, yaw: 0 });

test('a flag run takes priority even for a robot and a handoff cannot cause a flash cut', () => {
  const d = new Director();
  const a = player(1);
  const b = player(-2);
  assert.equal(d.choose(0, [a, b], 0), 1);
  b.carrier = true;
  assert.equal(d.choose(1, [a, b], 0), 1);
  assert.equal(d.choose(2, [a, b], 1), -2);
  assert.equal(d.choose(14, [a, b], 1), -2);
  assert.equal(d.choose(14.1, [a], 0), 1);
  assert.equal(d.choose(15, [], 0), 0);
});

test('prefer a duel in front over a nearby teammate, but stay on the contested hill', () => {
  const d = new Director();
  const a = player(1, 60);
  const b = player(2, 55);
  const c = player(3, 10);
  const e = player(4);
  a.team = b.team = 0;
  const all = [a, b, c, e];
  assert.equal(d.choose(0, all, 0), 3);
  b.hill = true;
  assert.equal(d.choose(4, all, 0), 3);
  assert.equal(d.choose(5, all, 0), 2);
  assert.equal(d.choose(11, all, 3), 2);
});

test('quiet stretches get an establishing view and rotate back to another player', () => {
  const d = new Director();
  const up = [player(1), player(2)];
  assert.equal(d.choose(0, up, 0), 1);
  assert.equal(d.choose(11, up, 0), 0);
  assert.equal(d.choose(14, up, 0), 0);
  assert.equal(d.choose(15, up, 0), 2);
});

test('a wall excludes a duel and a carrier can interrupt a wide shot', () => {
  const d = new Director();
  const a = player(1);
  const b = player(2, 10);
  assert.equal(
    d.choose(0, [a, b], 0, () => false),
    1,
  );
  assert.equal(
    d.choose(12, [a, b], 0, () => false),
    0,
  );
  b.carrier = true;
  assert.equal(d.choose(13, [a, b], 0), 2);
});
