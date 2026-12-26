import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { Kit } from '../../engine/kit.ts';
import { field, idsOf, setup } from './testing/match.ts';

test('elimination: splatted is out for the match, and the last team in wins', () => {
  const { m, splat, go, end } = setup(4, { mode: G.ELIMINATION });
  const [r1, r2] = idsOf(m, 0);
  const [b1] = idsOf(m, 1);
  splat(b1, r1);
  const p = m.find(r1)!;
  const own = m.viewFor(r1);
  assert.deepEqual([own.out, own.by, own.back], ['splat', b1, undefined]);
  go({}, G.ticks(10));
  assert.ok(!p.alive, 'never back');
  assert.deepEqual(m.view().teams![0], 1, 'red has one left');
  splat(b1, r2);
  assert.equal(m.phase.name, 'over');
  assert.equal(end(), 'Blue wins at Paintball!');
});

test('elimination: bases are ordinary ground', () => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  for (let i = 0; i < 4; i++) {
    k.spawn(0, -28, -6 + i * 4);
    k.spawn(1, 28, -6 + i * 4);
  }
  const w = k.done();
  w.bases.push({ side: 0, x0: -32, z0: -10, x1: -20, z1: 10, y0: 0, y1: 4 });
  assert.equal(setup(2, { mode: G.TEAM_BATTLE }, w).m.world.bases.length, 1);
  const a = setup(2, { mode: G.ELIMINATION }, w).m.world;
  const b = setup(2, { mode: G.ELIMINATION }, w).m.world;
  assert.deepEqual(a.bases, []);
  assert.equal(a, b, 'the same field each match, so what is worked out from it is kept');
});

test('elimination: outside the ring counts down, back inside starts again, and running out is out', () => {
  const { m, put, go } = setup(3, { mode: G.LAST_STANDING });
  const q = m.ring!;
  m.phase.left = G.ticks(q.s / 2);
  // Half closed: inside near the middle, outside near where it began.
  const far = (k: number) => [q.x + q.r * k, q.z] as const;
  put(1, ...far(0.1));
  put(2, ...far(0.9));
  put(3, q.x - q.r * 0.1, q.z);
  go({}, 60);
  assert.ok(!m.viewFor(1).outside);
  assert.ok(m.viewFor(2).outside! < G.RING_OUT && m.viewFor(2).outside! > G.RING_OUT - 70);
  put(2, ...far(0.1));
  go();
  assert.equal(m.viewFor(2).outside, undefined, 'back in, it starts again');
  put(2, ...far(0.9));
  go({}, G.RING_OUT + 1);
  assert.equal(m.viewFor(2).out, 'ring');
  assert.ok(m.view().events.some(e => e.e === 'out' && e.on === 2 && e.ring));
  assert.equal(m.phase.name, 'play', 'two are still in');
});

test('elimination: when the ring is gone, whoever lasted longest wins, and together is a tie', () => {
  const s = setup(2, { mode: G.LAST_STANDING });
  const q = s.m.ring!;
  s.put(1, q.x, q.z);
  s.put(2, q.x, q.z);
  s.m.phase.left = 0;
  s.go({}, G.RING_OUT - 1);
  s.put(1, q.x, q.z);
  s.m.find(1)!.outside = 0;
  s.go({}, 2);
  assert.equal(s.m.viewFor(2).out, 'ring');
  assert.equal(s.m.phase.name, 'over', 'the one still in wins, though the ring would soon have had them too');
  assert.equal(s.end(), 'p1 wins at Paintball!');
  const t = setup(2, { mode: G.LAST_STANDING });
  const r = t.m.ring!;
  t.put(1, r.x, r.z);
  t.put(2, r.x, r.z);
  t.m.phase.left = 0;
  t.go({}, G.RING_OUT + 1);
  assert.deepEqual([t.m.viewFor(1).out, t.m.viewFor(2).out], ['ring', 'ring']);
  assert.equal(t.end(), 'p1 and p2 share the win at Paintball!');
});

test("elimination: late joiners watch until the next match, and take no robot's place", () => {
  const { m, join, go } = setup(1, { mode: G.ELIMINATION, fill: 2 });
  const robots = m.seats.robots.length;
  join(7);
  go();
  const p = m.find(7)!;
  assert.deepEqual([p.alive, m.viewFor(7).out, m.seats.robots.length], [false, 'late', robots]);
  const t = setup(1, { mode: G.ELIMINATION, fill: 2 }, field(), false);
  t.join(7);
  t.go();
  assert.ok(t.m.find(7)!.alive, 'in the countdown they play');
});

test('elimination: time to reconnect comes back while they are here, but coming and going still uses it up', () => {
  const { m, leave, join, go } = setup(3, { mode: G.LAST_STANDING });
  const p = m.find(2)!;
  leave(2);
  go({}, 400);
  assert.equal(p.grace, G.ONE_LIFE_GRACE - 400);
  join(2);
  go({}, 400);
  assert.equal(p.grace, G.ONE_LIFE_GRACE - 300);
  go({}, 1300);
  assert.equal(p.grace, G.ONE_LIFE_GRACE);
  for (let i = 0; i < 2 * G.ONE_LIFE_GRACE && p.alive; i++) {
    leave(2);
    go();
    join(2);
    go();
  }
  assert.equal(p.fate, 'away');
});

test('elimination: away too long is out for good', () => {
  const { m, leave, join, go } = setup(3, { mode: G.LAST_STANDING });
  leave(2);
  go({}, G.ONE_LIFE_GRACE - 10);
  assert.ok(m.find(2)!.alive, 'a short drop costs nobody the match');
  join(2);
  go();
  assert.ok(m.find(2)!.alive);
  leave(2);
  go({}, 14);
  assert.equal(m.viewFor(2).out, 'away');
  join(2);
  go({}, 400);
  assert.ok(!m.find(2)!.alive);
});
