import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUARD_SPEED, RANGE, STEAL_TIME, inLight } from './rules.ts';
import { defineMap, RADIUS } from './map.ts';
import { maps } from './maps/index.ts';

import { setup } from './testing.ts';
// ---- museums ----
for (const m of maps)
  test(`${m.name}: everything can be reached on foot and every case can be stolen from`, () => {
    assert.equal(m.plan.length, m.W * m.H);
    assert.ok(
      m.door && m.post && m.jail.length && m.exits.length >= 2 && m.plinths.length >= 12 && m.cases.length >= 10,
    );
    const d = m.distances(m.post);
    const by = (p: { x: number; y: number }) =>
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([x, y]) => Number.isFinite(d[m.cellOf({ x: p.x + x, y: p.y + y })] ?? Infinity));
    for (const p of [...m.exits, m.door]) assert.ok(Number.isFinite(d[m.cellOf(p)]));
    for (const p of [...m.cases, ...m.plinths]) {
      assert.ok(by(p), JSON.stringify(p));
      assert.ok(m.galleryAt(p) >= 0);
    }
    for (let c = 0; c < m.plan.length; c++) {
      const p = m.center(c);
      const edge = p.x < 1 || p.y < 1 || p.x > m.W - 1 || p.y > m.H - 1;
      if (!m.solid(Math.floor(p.x), Math.floor(p.y))) assert.ok(Number.isFinite(d[c]), `sealed off at ${p.x},${p.y}`);
      if (edge) assert.ok('#X'.includes(m.plan[c]));
    }
    for (const [name, x, y, w, h] of m.galleries) assert.ok(x >= 0 && y >= 0 && x + w <= m.W && y + h <= m.H, name);
  });

test('every museum: thieves can walk to each case and carry it to an exit', () => {
  maps.forEach((_, map) => {
    const {
      night,
      m,
      ts: [t],
      park,
      go,
      beside,
    } = setup(2, { map, haul: 2 });
    for (let i = 0; i < m.cases.length; i++) {
      night.delivered = 0;
      night.phase.left = 99;
      night.jams.fill(0);
      park();
      night.guard.aim = -Math.PI / 2;
      const at = beside(m.cases[i]);
      Object.assign(t, { x: at.x, y: at.y, jailed: false, carry: -1 });
      go(t.id, { a: true }, STEAL_TIME * 60 + 4);
      assert.equal(t.carry, i);
      const exit = [...m.exits].sort((a, b) => m.distances(t)[m.cellOf(a)] - m.distances(t)[m.cellOf(b)])[0];
      Object.assign(t, exit);
      go(t.id, {});
      assert.equal(t.carry, -1);
      assert.equal(night.delivered, 1);
    }
  });
});

test('nobody walks through walls, plinths or cases, at any angle', () => {
  for (const m of maps) {
    for (let k = 0; k < 40; k++) {
      const b = { ...m.post, dx: 0, dy: 0 };
      for (let i = 0; i < 600; i++) {
        if (i % 20 === 0)
          Object.assign(b, { dx: Math.floor(Math.random() * 3) - 1, dy: Math.floor(Math.random() * 3) - 1 });
        m.walk(b, b.dx, b.dy, GUARD_SPEED / 60);
        assert.ok(!m.solid(Math.floor(b.x), Math.floor(b.y)));
        assert.ok(b.x > RADIUS - 0.01 && b.x < m.W - RADIUS + 0.01);
      }
    }
  }
});

// ---- light ----
const TEST = defineMap({
  name: 't',
  galleries: [
    ['a', 1, 1, 4, 3],
    ['b', 6, 1, 6, 3],
  ],
  tiles: `
#############
#....#......#
#....#......#
#...........#
#############`,
});
test('line of sight: walls block it, openings do not, and it works both ways', () => {
  const a = { x: 1.5, y: 1.5 };
  const b = { x: 9.5, y: 1.5 };
  const c = { x: 1.5, y: 3.5 };
  const d = { x: 9.5, y: 3.5 };
  assert.ok(!TEST.clear(a, b));
  assert.ok(!TEST.clear(b, a));
  assert.ok(TEST.clear(c, d));
  assert.ok(TEST.clear(d, c));
  for (let i = 0; i < 300; i++) {
    const p = () => ({ x: 1.3 + Math.random() * 10.4, y: 1.3 + Math.random() * 2.4 });
    const u = p();
    const v = p();
    if (TEST.wall(Math.floor(u.x), Math.floor(u.y)) || TEST.wall(Math.floor(v.x), Math.floor(v.y))) continue;
    assert.equal(TEST.clear(u, v), TEST.clear(v, u), JSON.stringify([u, v]));
  }
});
test('the flashlight has a width and a reach, dies while stunned, and room lights stop at the gallery', () => {
  const g = { x: 1.5, y: 3.5, aim: 0, stun: 0, lit: -1 };
  const half = 26;
  const sees = (x: number, y: number, more = {}) => inLight(TEST, { ...g, ...more }, { x, y }, half);
  assert.ok(sees(5.5, 3.5));
  assert.ok(!sees(5.5, 3.5, { aim: Math.PI }));
  assert.ok(!sees(1.5 + RANGE + 0.3, 3.5));
  assert.ok(!sees(5.5, 3.5, { stun: 1 }));
  assert.ok(sees(2.5, 3.5, { stun: 1 }));
  assert.ok(sees(2.5, 3.5, { aim: Math.PI })); // the glow goes all the way round
  assert.ok(!sees(8, 1.5));
  assert.ok(sees(8, 1.5, { lit: 1 }));
  assert.ok(!sees(4, 1.2, { lit: 1, aim: Math.PI }));
});
