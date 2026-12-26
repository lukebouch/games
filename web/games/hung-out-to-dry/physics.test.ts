import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as land from './land.ts';
import * as physics from './physics.ts';
import { GAP, Trail, falling, struck } from './line/line.ts';
import { Ahead } from './flying/predict.ts';
import { hungOutToDry } from './match.ts';
import type { Own, View } from './rules.ts';
import { lagged } from '../../kit/testing/lag.ts';
import { testMatch } from '../../kit/testing/match.ts';

const DT = 1 / 60;
const go = (b: physics.Body, k: Partial<physics.Control>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) {
    if (physics.step(b, { ...physics.IDLE, ...k }, DT)) return true;
  }
  return false;
};
const sky = () => physics.newBody(0, 200, 500, 0);

test('flies straight and level when let go, whatever it was doing', () => {
  const b = sky();
  go(b, { x: 1, y: 1 }, 1);
  go(b, {}, 3);
  assert.ok(Math.abs(b.pitch) < 0.01 && Math.abs(b.w) < 0.001);
  assert.ok(Math.abs(b.v - physics.CRUISE) < 1);
});
test('right is right, up is up, and left and right are alike', () => {
  const r = sky();
  const l = sky();
  go(r, { x: 1, y: 0.5 }, 0.5);
  go(l, { x: -1, y: 0.5 }, 0.5);
  assert.ok(r.x > 1 && r.y > 201 && r.z < 500);
  assert.ok(Math.abs(r.x + l.x) < 1e-9);
});
test('it never stalls, however long it climbs', () => {
  const b = sky();
  b.n = 30;
  let least = Infinity;
  for (let i = 0; i < 600; i++) {
    physics.step(b, { ...physics.IDLE, y: 1 }, DT);
    least = Math.min(least, b.v);
  }
  assert.ok(least > 20);
  assert.ok(b.y < physics.CEILING + 60);
});
test('laundry makes it slower and wider', () => {
  const a = sky();
  const b = sky();
  b.n = 20;
  const wide = (q: physics.Body) => {
    go(q, { x: 1 }, 1.5);
    return q.v / Math.abs(q.w);
  };
  const ra = wide(a);
  const rb = wide(b);
  assert.ok(b.v < a.v * 0.9);
  assert.ok(rb > ra * 1.05);
});
test('boost runs out, waits, and comes back', () => {
  const b = sky();
  go(b, { boost: true }, 1);
  assert.ok(b.v > physics.CRUISE * 1.4);
  go(b, { boost: true }, physics.FUEL);
  assert.ok(b.dry);
  go(b, {}, physics.REFUEL * physics.DRY + 0.1);
  assert.ok(!b.dry && b.fuel > 0);
});
test('a roll goes the way it is steered, and needs a rest', () => {
  const b = sky();
  physics.step(b, { ...physics.IDLE, x: -1, roll: true }, DT);
  assert.ok(physics.rolling(b) && physics.dodging(b));
  assert.equal(b.side, -1);
  go(b, { roll: true }, physics.ROLL + 0.1);
  assert.ok(!physics.rolling(b));
});
test('the edge of the world turns everyone back', () => {
  for (const yaw of [0, 1, 2, 3, -1, -2]) {
    const b = physics.newBody(-Math.sin(yaw) * 600, 120, -Math.cos(yaw) * 600, yaw);
    go(b, {}, 14);
    assert.ok(Math.hypot(b.x, b.z) < physics.EDGE + physics.SOFT + 60, `yaw ${yaw}: ${Math.hypot(b.x, b.z)}`);
  }
});
test('mountains, houses and the bridge are hard, and the sea only pushes', () => {
  const peak = physics.newBody(230, 120, 60, 0);
  assert.ok(go(peak, {}, 6));
  const h = land.houses()[0];
  const b = physics.newBody(h.x, h.y + 4, h.z, 0);
  assert.ok(land.blocked(b.x, b.y, b.z, 1.6));
  assert.ok(go(physics.newBody(land.BRIDGE.x, land.BRIDGE.deck, land.BRIDGE.z + 40, 0), {}, 2));
  const sea = physics.newBody(0, 30, 560, Math.PI);
  assert.ok(!go(sea, { y: -1 }, 5));
  assert.ok(sea.y >= physics.SKIM - 0.01);
  const under = physics.newBody(land.BRIDGE.x, 22, land.BRIDGE.z + 60, 0);
  assert.ok(!go(under, {}, 2.4), 'there is room under the bridge');
});
test('a trail goes where its plane went, and pieces hang from it in order', () => {
  const t = new Trail();
  const out: number[] = [];
  for (let i = 0; i <= 100; i++) t.push(0, 50, -i);
  t.hang(0, 50, -100, 5, out);
  assert.equal(out.length, 18);
  for (let i = 0; i < 5; i++) {
    assert.ok(Math.abs(out[5 + i * 3] + 100 - 6 - i * GAP) < 0.01);
    assert.ok(out[4 + i * 3] < 50);
  }
  t.reset();
  t.hang(1, 2, 3, 2, out);
  assert.equal(out.length, 9);
  assert.ok(out.every(Number.isFinite));
});
test('a line is cut at the first piece that something comes near enough to', () => {
  const l = [0, 0, 0, 0, 0, 3, 0, 0, 6, 0, 0, 9];
  const by = (...way: [number, number, number, number, number, number]) => struck(l, 3, 1, ...way);
  assert.equal(by(-5, 0, 4, 5, 0, 4), 1);
  assert.equal(by(0, 0.9, 8, 0, 0.9, 1), 0);
  assert.equal(by(0, 0.9, 7, 0, 0.9, 7), 2, 'something that hangs still');
  assert.equal(by(-5, 1.1, 4, 5, 1.1, 4), -1);
  assert.equal(by(-5, 0, 11, 5, 0, 11), -1);
  assert.equal(struck(l, 9, 1, -5, 0, 7, 5, 0, 7), 2, 'one that has just grown');
  assert.equal(struck([0, 0, 0], 4, 1, 0, 0, 0, 1, 0, 0), -1);
});
test('what comes loose drifts down and rests', () => {
  const l = { id: 1, kind: 0, x: 0, y: 60, z: 560, vx: 4, vz: 0, t: 0 };
  assert.ok(falling(l, 0).y === 60);
  assert.ok(falling(l, 4).y < 50 && !falling(l, 4).down);
  assert.ok(falling(l, 30).down);
});
test('every place there is to be is clear of the ground', () => {
  for (const s of [...land.spots(), ...land.doors(), ...land.pegs()]) {
    assert.ok(s.y > land.surface(s.x, s.z) + 6, JSON.stringify(s));
    assert.ok(!land.blocked(s.x, s.y, s.z, 2), JSON.stringify(s));
  }
  for (const s of land.spots()) assert.ok(Math.hypot(s.x, s.z) < 400);
  for (const d of land.doors())
    assert.ok(!go(physics.newBody(d.x, d.y, d.z, d.yaw), {}, 1.5), `nobody crashes on the way in at ${d.x}, ${d.z}`);
});
test('a browser running ahead agrees with the server in the end', () => {
  const t = testMatch(hungOutToDry, 1, { robots: 0 });
  t.until(m => m.phase.is('play'));
  const me = new Ahead();
  let n = 0;
  const net = lagged(
    t,
    {
      1: {
        view(v: View, own: Own) {
          me.snap(own, v.phase === 'play');
        },
        tick() {
          n++;
          return me.tick({
            x: n < 90 ? 0.5 : 0,
            y: n < 60 ? 0.25 : 0,
            boost: n > 30 && n < 70,
            fire: false,
            roll: n === 100,
          });
        },
      },
    },
    { delay: 0.08, jitter: 0.02 },
  );
  net.run(1);
  const real = t.m.seats.find(1)!.b;
  const gap = () => Math.hypot(me.me!.x - real.x, me.me!.y - real.y, me.me!.z - real.z);
  assert.ok(gap() > 2, 'ahead of the server');
  net.run(3);
  // Just as far ahead as the delay, along the same way.
  assert.ok(gap() < physics.CRUISE * 0.3);
  assert.ok(Math.abs(me.me!.yaw - real.yaw) < 0.002);
});
test('nothing on a line shakes as its plane turns', () => {
  const b = physics.newBody(0, 200, 0, 0);
  const t = new Trail();
  const n = (b.n = 20);
  const seen: number[][] = [];
  for (let i = 0; i < 240; i++) {
    physics.step(b, { ...physics.IDLE, x: 1 }, DT);
    t.push(b.x, b.y, b.z);
    const s = Math.sin(b.yaw);
    const c = Math.cos(b.yaw);
    const h = t.hang(b.x, b.y, b.z, n, []);
    const now: number[] = [];
    // As it is seen from the plane, where in a steady turn it all but hangs still.
    for (let k = 1; k <= n; k++) {
      const x = h[k * 3] - b.x;
      const z = h[k * 3 + 2] - b.z;
      now.push(x * c - z * s, x * s + z * c);
    }
    seen.push(now);
  }
  for (let i = 200; i < 240; i++) {
    for (let j = 0; j < n * 2; j++)
      assert.ok(Math.abs(seen[i][j] - 2 * seen[i - 1][j] + seen[i - 2][j]) < 0.03, `${Math.floor(j / 2)} shakes`);
  }
});
