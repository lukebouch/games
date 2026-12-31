import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GATES, crosses, gate, lapTime, rallyStart, restart } from './rally.ts';
import { HOOP, blocked, surface } from './land.ts';
import { IDLE, step } from './physics.ts';
import { TICK } from '../../shared/protocol.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { hungOutToDry } from './match.ts';
import { headline, type View } from './rules.ts';
import { wire } from './wire.ts';

test('a wing by the rim does not score. The middle of the plane must pass through the opening, either way', () => {
  for (const g of GATES) {
    const point = (along: number, side = 0, up = 0) => ({
      x: g.x + Math.sin(g.yaw) * along + Math.cos(g.yaw) * side,
      y: g.y + up,
      z: g.z + Math.cos(g.yaw) * along - Math.sin(g.yaw) * side,
    });
    assert.ok(crosses(g, point(-4), point(2)));
    assert.ok(crosses(g, point(3), point(-3)));
    assert.ok(!crosses(g, point(-2), point(-0.1)));
    assert.ok(!crosses(g, point(-2, HOOP + 0.2), point(2, HOOP + 0.2)));
    assert.ok(!crosses(g, point(-2, 12, 12), point(2, 12, 12)));
    assert.ok(crosses(g, point(-2, HOOP + 1), point(2, HOOP - 2)));
  }
});

test('the gates clear the hills, buildings, sea and suspension bridge all the way around', () => {
  for (const g of GATES)
    for (let deg = 0; deg < 360; deg += 10) {
      const a = (deg * Math.PI) / 180;
      const x = g.x + Math.cos(g.yaw) * HOOP * Math.cos(a),
        z = g.z - Math.sin(g.yaw) * HOOP * Math.cos(a),
        y = g.y + HOOP * Math.sin(a);
      assert.ok(y > surface(x, z) + 3 && !blocked(x, y, z, 2), JSON.stringify(g));
    }
});

test('all eight starting places are level with the first hoop and can fly straight through it', () => {
  const starts = new Set();
  for (let i = 0; i < 8; i++) {
    const b = rallyStart(i);
    let ticks = 0,
      passed = false;
    while (ticks < 5 / TICK && !passed) {
      const from = { ...b };
      assert.ok(!step(b, IDLE, TICK));
      passed = crosses(gate(0), from, b);
      ticks++;
    }
    assert.ok(passed);
    starts.add(ticks);
  }
  assert.equal(starts.size, 1);
});

test('robots in every lane finish two laps and the faster levels make tighter turns', () => {
  let last = 0;
  for (const skill of [0, 1, 2]) {
    const t = testMatch(hungOutToDry, 1, { mode: 2, minutes: 3, robots: 7, skill });
    t.until(m => m.phase.name === 'over');
    const { players }: View = t.view();
    for (const p of players) {
      assert.ok(p.score >= 2 * GATES.length, `lane ${p.color} at skill ${skill} got ${p.score}`);
      if (skill === 2) assert.equal(p.life, 1);
    }
    const total = players.reduce((sum, p) => sum + p.score, 0);
    assert.ok(total > last);
    last = total;
  }
});

test('the rally counts a gate once, does not issue pins or laundry, and starts a retry on the leg just missed', () => {
  const t = testMatch(hungOutToDry, 1, { mode: 2, minutes: 2, robots: 0 });
  t.until(m => m.phase.name === 'play');
  const p = t.m.seats.list[0];
  let seq = 0;
  function fly(n: number, fire = false) {
    for (let j = 0; j < n; j++) {
      t.input(1, { ...IDLE, seq: ++seq, fire });
      t.tick();
    }
  }
  fly(240);
  assert.equal(p.score, 1);
  const v: View = t.view();
  assert.equal(v.rally, true);
  assert.deepEqual(wire.unpack(wire.pack(v)), v);
  assert.equal(v.events.filter(e => e.e === 'gate').length, 1);
  assert.equal(v.players[0].kinds, '');
  assert.equal(t.own(1).pins, 0);
  assert.equal(parseInt(v.pegs, 32), 0);
  fly(6, true);
  assert.ok(p.out > 0);
  assert.equal(t.m.pinsOut.length, 0);
  assert.equal(t.m.tally.crashes, 0);
  fly(125);
  assert.equal(p.score, 1);
  assert.equal(p.life, 2);
  assert.ok(Math.hypot(p.b.x - gate(0).x, p.b.z - gate(0).z) < 20);
  assert.equal(p.out, 0);
});

test('a robot that misses a gate can retry it before hitting the mountains', () => {
  const t = testMatch(hungOutToDry, 1, { mode: 2, minutes: 2, robots: 1 });
  t.until(m => m.phase.name === 'play');
  const other = t.m.seats.list.find(s => s.id < 0)!;
  other.leg = 8;
  t.tick();
  assert.ok(other.out > 0);
  assert.equal(other.score, 0);
  assert.equal(t.m.tally.crashes, 0);
  t.run(7);
  assert.equal(other.life, 2);
  assert.ok(other.score > 0);
});

test('a new spectator gets the full standings and fastest lap of all eight pilots', () => {
  const t = testMatch(hungOutToDry, 1, { mode: 2, minutes: 2, robots: 7, skill: 2 });
  t.until(m => m.phase.name === 'over');
  const v: View = t.watch().view;
  assert.equal(v.players.length, 8);
  for (const p of v.players) {
    assert.ok(p.score >= 2 * GATES.length, p.id + ' has ' + p.score);
    assert.ok(p.rally && p.rally.best > 0 && p.rally.best < 60);
    assert.equal(p.life, 1);
  }
  assert.match(t.m.journal() ?? '', /"gate"/);
  assert.equal(t.m.monitor().facts.Mode, 'Fjord Rally');
  assert.ok(t.m.monitor().players.every(p => 'Gates' in p.stats));
  assert.equal(t.m.loose.length, 0);
  t.run(7);
  assert.ok(t.m.result?.includes('win') || t.m.result?.includes('tie'));
});

test('a timed rally breaks equal gate counts by who passed the last one first', () => {
  const one = { id: 1, score: 8, rally: { last: 35, best: 0, since: 3 } },
    two = { ...one, id: 2, rally: { ...one.rally, last: 34.9 } };
  assert.equal(headline([], [one, two], String), '2 wins!');
  assert.equal(headline([], [one], String), '8 gates');
  assert.equal(lapTime(60.007), '1:00.01');
  for (let i = 1; i <= GATES.length; i++) {
    const b = restart(i, 0),
      to = gate(i);
    assert.equal(b.x, gate(i - 1).x);
    assert.ok(Math.abs(Math.atan2(b.x - to.x, b.z - to.z) - b.yaw) < 0.01);
  }
});
