import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ironTide } from './match.ts';
import { RESPAWN } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { arc, islands, spawn, clear, farthest } from './physics.ts';

test('all starting positions clear the coast', () => {
  for (let i = 0; i < 8; i++) {
    const s = spawn(i);
    for (const [x, y, r] of islands) assert.ok(Math.hypot(s.x - x, s.y - y) > r + 11);
  }
});

test('volleys sink a rival once and the rival returns protected', () => {
  const t = testMatch(ironTide, 2, { robots: 0, sea: 0 });
  t.until(m => m.phase.is('play'));
  const [a, b] = t.m.seats.list;
  a.y = 68;
  b.y = -68;
  for (let seq = 1; seq <= 400 && !b.sunk; seq++) {
    t.input(a.id, { seq, dx: 0, dy: 0, fire: true, aim: 0, range: 136 });
    t.tick();
  }
  assert.equal(a.score, 1);
  assert.equal(b.sunk, RESPAWN);
  const wreck = [b.x, b.y];
  t.run(RESPAWN - TICK);
  assert.equal(b.hp, 0);
  assert.deepEqual([b.x, b.y], wreck);
  assert.ok(b.sunk > 0);
  t.tick();
  assert.equal(b.sunk, 0);
  assert.equal(a.score, 1);
  assert.equal(b.hp, 100);
  assert.ok(b.shield > 0);
});

test('only islands between ships interrupt a lock', () => {
  const a = { x: 0, y: 0 }, b = { x: 0, y: 100 };
  assert.equal(clear(a, b, [[0, 50, 10]]), false);
  assert.equal(clear(a, b, [[0, 120, 10], [20, 50, 10]]), true);
});

test('volleys go where the guns are trained, not along the bow', () => {
  const t = testMatch(ironTide, 1, { robots: 0, sea: 0 });
  t.until(m => m.phase.is('play'));
  const [a] = t.m.seats.list;
  let seq = 0;
  // The guns take a second to come round to starboard, and only fire once they have been told to.
  for (let i = 0; i < 90; i++) {
    t.input(a.id, { seq: ++seq, dx: 0, dy: 0, fire: false, aim: a.angle + Math.PI / 2, range: null });
    t.tick();
  }
  assert.ok(Math.abs(a.turret - Math.PI / 2) < 0.05);
  t.input(a.id, { seq: ++seq, dx: 0, dy: 0, fire: true, aim: a.angle + Math.PI / 2, range: null });
  t.tick();
  const [shot] = t.m.shots;
  assert.ok(Math.abs(Math.atan2(shot.dx, -shot.dy) - (a.angle + a.turret)) < 1e-9);
});

test('the guns stop short of firing over the stern', () => {
  const t = testMatch(ironTide, 1, { robots: 0, sea: 0 });
  t.until(m => m.phase.is('play'));
  const [a] = t.m.seats.list;
  for (let seq = 1; seq <= 200; seq++) {
    t.input(a.id, { seq, dx: 0, dy: 0, fire: false, aim: a.angle + Math.PI - 0.1, range: null });
    t.tick();
  }
  assert.ok(Math.abs(a.turret - arc) < 1e-9);
});

test('raising the guns drops a volley where it was aimed, near or far', () => {
  for (const range of [60, 200, farthest]) {
    const t = testMatch(ironTide, 1, { robots: 0, sea: 0 });
    t.until(m => m.phase.is('play'));
    const [a] = t.m.seats.list;
    a.speed = 0;
    let seq = 0;
    for (let i = 0; i < 120; i++) {
      t.input(a.id, { seq: ++seq, dx: 0, dy: 0, fire: false, aim: a.angle, range });
      t.tick();
    }
    const from = { x: a.x, y: a.y };
    t.input(a.id, { seq: ++seq, dx: 0, dy: 0, fire: true, aim: a.angle, range });
    t.tick();
    const [shot] = t.m.shots;
    let landed = { x: shot.x, y: shot.y };
    while (t.m.shots.includes(shot)) {
      landed = { x: shot.x, y: shot.y };
      t.tick();
    }
    assert.ok(Math.abs(Math.hypot(landed.x - from.x, landed.y - from.y) - range) < 6, `${range}`);
  }
});

test('a high volley flies over a ship in its way', () => {
  const t = testMatch(ironTide, 2, { robots: 0, sea: 0 });
  t.until(m => m.phase.is('play'));
  const [a, b] = t.m.seats.list;
  Object.assign(a, { x: 0, y: 100, angle: 0, speed: 0, turret: 0, elevation: 0.7 });
  Object.assign(b, { x: 0, y: 40, angle: Math.PI / 2, speed: 0, shield: 0 });
  t.input(a.id, { seq: 1, dx: 0, dy: 0, fire: true, aim: 0, range: null });
  t.run(5);
  assert.equal(b.hp, 100);
});
