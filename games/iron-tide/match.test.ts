import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ironTide } from './match.ts';
import { RESPAWN } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { arc, islands, spawn, clear, reload, robotReload, target, farthest, elevationFor } from './physics.ts';
import { advance, damage } from './shells.ts';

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
  for (let seq = 1; seq <= 25 / TICK && !b.sunk; seq++) {
    t.input(a.id, { seq, dx: 0, dy: 0.75, fire: true, aim: 0, range: 136 });
    t.input(b.id, { seq, dx: 0, dy: 0.75, fire: false, aim: null });
    t.tick();
    if (seq === 1) {
      assert.equal(t.m.shots.length, 2);
      assert.equal(b.hp, 100);
    }
    if (seq === reload / TICK) assert.equal(b.hp, 100 - 2 * damage);
  }
  const events = t.m.view().events;
  assert.equal(events.filter(e => e.e === 'sink').length, 1);
  assert.equal(events.reduce((sum, e) => sum + ('damage' in e && e.by === a.id ? e.damage : 0), 0), 100);
  assert.equal(b.hp, 0);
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

test('the gold sight accounts for the width of a ship and stick assist can still find it', () => {
  const t = testMatch(ironTide, 2, { robots: 0, sea: 0 });
  const [a, b] = t.m.seats.list;
  Object.assign(b, { x: 8, y: a.y - 150, speed: 0 });
  assert.equal(target(a, [a, b], [], 0), undefined);
  assert.equal(target(a, [a, b], [], 0, 0.14), b);
  b.angle = Math.PI / 2;
  assert.equal(target(a, [a, b], [], 0), b);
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
  assert.equal(t.m.shots.length, 4);
  assert.equal(new Set(t.m.shots.map(b => b.y)).size, 4);
  for (const shot of t.m.shots) assert.ok(shot.dx / Math.hypot(shot.dx, shot.dy) > 0.99);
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

test('a broadside damages a moving ship shell by shell and cannot fire again during reload', () => {
  const t = testMatch(ironTide, 2, { robots: 0, sea: 0 });
  t.until(m => m.phase.is('play'));
  const [a, b] = t.m.seats.list;
  Object.assign(a, { x: -60, y: 0, turret: Math.PI / 2 });
  Object.assign(b, { x: 60, y: 9, angle: 0 });
  for (let seq = 1; seq <= reload / TICK; seq++) {
    t.input(a.id, { seq, dx: 0, dy: 0, fire: true, aim: Math.PI / 2 });
    t.tick();
    if (seq === 15) assert.equal(b.hp, 100);
  }
  assert.equal(b.hp, 100 - 4 * damage);
  assert.equal(t.m.view().events.filter(e => e.e === 'fire').length, 4);
  t.run(0.05);
  assert.equal(t.m.shots.length, 4);
});

test('a miss arcs down and splashes at the selected range', () => {
  const t = testMatch(ironTide, 1, { robots: 0, sea: 0 });
  t.until(m => m.phase.is('play'));
  const [a] = t.m.seats.list;
  a.elevation = elevationFor(220);
  t.input(a.id, { seq: 1, fire: true, aim: 0, range: 220 });
  t.tick();
  const target = a.y - 220;
  t.run(0.6);
  assert.ok(t.m.shots.every(b => b.z > 5));
  t.run(1);
  const splashes = t.m.view().events.filter(e => e.e === 'splash');
  assert.equal(splashes.length, 2);
  for (const e of splashes) {
    assert.ok(Math.abs(e.y - target) < 0.1);
    assert.ok(Math.abs(e.h) < 1e-6);
  }
  assert.equal(t.m.shots.length, 0);
});

test('a shell clips the bow but clears the same spot beside a turned hull or above the deck', () => {
  const ship = { ...spawn(0), x: 0, y: 0, id: 1, color: 0, score: 0 };
  const shot = { id: 2, x: -1.15, y: -14, z: 1, dx: 138, dy: 0, dz: 0, age: 0 };
  assert.equal(advance({ ...shot }, [ship], [], TICK).hit, ship);
  assert.equal(advance({ ...shot, z: 8 }, [ship], [], TICK).landed, false);
  assert.equal(advance({ ...shot }, [{ ...ship, shield: 1 }], [], TICK).landed, false);
  assert.equal(advance({ ...shot, y: -6 }, [{ ...ship, angle: Math.PI / 2 }], [], TICK).landed, false);
  const blocked = { ...shot };
  assert.deepEqual(advance(blocked, [ship], [[-1, -14, 0.1]], TICK), { hit: undefined, landed: true });
  assert.ok(blocked.x < -1);
});

test('a computer rival gives the player time to react between volleys', () => {
  const t = testMatch(ironTide, 1, { robots: 1, sea: 0 });
  t.until(m => m.phase.is('play'));
  const [me, rival] = t.m.seats.list;
  me.y = 70;
  rival.y = -70;
  assert.ok(t.until(() => rival.reload > 0, 1));
  assert.equal(rival.reload, robotReload);
  assert.ok(robotReload > reload && reload >= 4);
  t.run(15);
  assert.ok(me.hp > 0 && me.hp < 100);
});
