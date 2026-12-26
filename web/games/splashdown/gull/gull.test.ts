import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK } from '../../../shared/protocol.ts';
import * as K from '../fight/messages.ts';
import { groundAt, lieAt, sunk } from '../../../engine/world.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { nearestFries } from './feast.ts';
import { CEILING, OUT, fly, hatch } from './fly.ts';
import { DIZZIED, DOWN, GULL, MESS, UNDER } from './told.ts';

const seeded = (seed: number) => {
  let r = seed * 7919 + 1;
  return () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
};
/** Two people and some robots down on the island, the first of them out. */
function setup(ids = [1, 2]) {
  const all = ids.map(id => ({ id, name: `P${id}`, color: id, connected: true }));
  const ctx = {
    settings: { ...R.defaults(), fill: 1, party: R.SOLO, twist: NONE },
    players: () => all,
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  const m = new Splashdown(ctx, seeded(5));
  let seq = 0;
  /** Ticks with the first one's controls held so. */
  const go = (seconds: number, k: Partial<K.Control> = {}) => {
    for (let i = 0; i < seconds / TICK; i++) {
      m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, ...k }))] });
      m.tick();
    }
  };
  go(4);
  for (const [i, p] of m.players.entries()) {
    const b = p.body as Jumper;
    const x = 8 + (i ? 120 + i * 3 : 0);
    const z = -21;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y: lieAt(m.world, x, z), z, vx: 0, vy: 0, vz: 0, ground: true });
    p.shield = 1e9;
  }
  const out = () => {
    const p = m.find(1)!;
    p.alive = false;
    m['eliminate'](p, 'splat');
  };
  const gull = () => {
    const g = m.view().gulls;
    if (!g?.length) return null;
    assert.equal(g.length, GULL);
    const [id, x, y, z, yaw, pitch, f] = g;
    return { id, x, y, z, yaw, pitch, f };
  };
  return { m, go, out, gull };
}

test('someone who is out can be a gull with Jump, and stop, but nobody who is still in', () => {
  const { m, go, out, gull } = setup();
  go(0.2, { b: K.JUMP });
  assert.equal(gull(), null);
  // Still holding it from when they were hit, or too soon to have seen who did it.
  out();
  go(0.5, { b: K.JUMP });
  go(0.2);
  go(0.1, { b: K.JUMP });
  assert.equal(gull(), null);
  assert.equal(m.viewFor(1).gullWait, 1);
  go(1.5);
  assert.equal(gull(), null);
  assert.equal(m.viewFor(1).gullWait, undefined);
  go(0.1, { b: K.JUMP });
  assert.equal(gull()?.id, 1);
  go(1);
  go(0.1, { b: K.GADGET });
  assert.equal(gull(), null);
  go(0.5);
  go(0.1, { b: K.JUMP });
  assert.ok(gull());
});

test('it flies where they look, lands on what is under it and takes off again', () => {
  const { go, out, gull } = setup();
  out();
  go(2);
  go(0.1, { b: K.JUMP });
  const a = gull()!;
  go(2, { fwd: 1, pitch: 0.4 });
  const b = gull()!;
  assert.ok(b.y > a.y + 8, `up to ${b.y} from ${a.y}`);
  assert.ok(b.z < a.z - 15, 'north');
  go(12, { fwd: -1, pitch: -0.6 });
  const c = gull()!;
  assert.ok(c.f & DOWN, 'down');
  go(1);
  assert.ok(Math.hypot(gull()!.x - c.x, gull()!.z - c.z) < 1, 'and stays there');
  go(0.8, { b: K.JUMP });
  assert.ok(!(gull()!.f & DOWN) && gull()!.y > c.y + 1.5, 'and up again');
});

test('it never gets into the ground, over the edge or out of sight above', () => {
  const { m } = setup();
  const rnd = seeded(3);
  const w = m.world;
  for (let n = 0; n < 12; n++) {
    const g = hatch((rnd() - 0.5) * w.w, 60, (rnd() - 0.5) * w.d);
    let yaw = rnd() * 6;
    let pitch = 0;
    let b = 0;
    let fwd = 0;
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 50 === 0) {
        yaw += rnd() * 3 - 1.5;
        pitch = rnd() * 2.4 - 1.4;
        b = rnd() < 0.4 ? K.JUMP : 0;
        fwd = Math.round(rnd() * 2 - 1);
      }
      fly(w, g, K.tidy({ b, fwd, side: 0, yaw, pitch }));
      assert.ok(Number.isFinite(g.x + g.y + g.z));
      assert.ok(g.y < CEILING + 25);
      assert.ok(Math.abs(g.x) < w.w / 2 + OUT + 30 && Math.abs(g.z) < w.d / 2 + OUT + 30);
      if (Math.abs(g.x) < w.w / 2 - 1 && Math.abs(g.z) < w.d / 2 - 1)
        assert.ok(g.y > w.terrain.h[Math.floor(g.z + w.d / 2) * w.w + Math.floor(g.x + w.w / 2)] - 0.01);
    }
  }
});

test('the open sea past the edges holds it up, and it can fly home from there', () => {
  const { m } = setup();
  const w = m.world;
  const sea = w.backdrop.land!.water;
  for (const [x, z, yaw] of [
    [w.w / 2 + 30, 0, Math.PI / 2],
    [-w.w / 2 - 30, 0, -Math.PI / 2],
    [0, w.d / 2 + 30, 0],
    [0, -w.d / 2 - 30, Math.PI],
  ]) {
    for (const dizzy of [0, 200]) {
      const g = hatch(x, 15, z);
      g.dizzy = dizzy;
      for (let i = 0; i < 60 * 8; i++) {
        fly(w, g, K.tidy({ b: 0, fwd: 0, side: 0, yaw: yaw + Math.PI / 2, pitch: -1.4 }));
        assert.ok(g.y >= sea, `under the sea at ${g.y}`);
      }
      assert.ok(g.down && g.y === sea, 'afloat');
      for (let i = 0; i < 60 * 8; i++)
        fly(w, g, K.tidy({ b: i < 120 ? K.JUMP : 0, fwd: 1, side: 0, yaw, pitch: i < 120 ? 0.5 : 0 }));
      assert.ok(Math.abs(g.x) < w.w / 2 && Math.abs(g.z) < w.d / 2 && g.y > sea, 'home');
    }
  }
});

/** Somewhere in the open sea with water this deep all round. */
function deepSea(w: ReturnType<typeof setup>['m']['world'], deep: number) {
  for (let z = -w.d / 2 + 30; z < w.d / 2 - 30; z += 7) {
    for (let x = -w.w / 2 + 30; x < w.w / 2 - 30; x += 7) {
      if (
        [-12, 0, 12].every(i =>
          [-12, 0, 12].every(k => groundAt(w, x + i, z + k) < -deep && sunk(w, x + i, -1.5, z + k)),
        )
      )
        return { x, z };
    }
  }
  throw new Error('no deep sea');
}

test('it dives into the sea, swims about down there, and bursts back out into the air', () => {
  const { m } = setup();
  const w = m.world;
  const sea = w.backdrop.land!.water;
  const { x, z } = deepSea(w, 7);
  const g = hatch(x, 14, z);
  const run = (s: number, k: Partial<K.Control>) => {
    for (let i = 0; i < s / TICK; i++) fly(w, g, K.tidy({ ...K.IDLE, ...k }));
  };
  while (!g.under && g.y > sea - 1) run(TICK, { fwd: 1, pitch: -1.4 });
  run(0.4, { fwd: 1, pitch: -1.4 });
  assert.ok(g.under && !g.down && g.y < sea - 2, `down at ${g.y}`);
  run(0.5, { fwd: 1 });
  const { z: from, y } = g;
  run(1, { fwd: 1 });
  assert.ok(g.under && g.z < from - 5, 'swims on');
  assert.ok(Math.abs(g.y - y) < 1, 'level');
  run(3, { b: K.JUMP, pitch: 0.3 });
  assert.ok(!g.under && !g.down && g.y > sea + 3, `up at ${g.y}`);
});

test('on the water it stays afloat until it means to dive, and left alone it floats back up', () => {
  const { m } = setup();
  const w = m.world;
  const sea = w.backdrop.land!.water;
  const { x, z } = deepSea(w, 5);
  const g = hatch(x, 5, z);
  const run = (s: number, k: Partial<K.Control>) => {
    for (let i = 0; i < s / TICK; i++) fly(w, g, K.tidy({ ...K.IDLE, ...k }));
  };
  run(6, { fwd: -1, pitch: -0.6 });
  assert.ok(g.down && !g.under, 'lands if it brakes');
  run(1, { pitch: -1 });
  run(1, { fwd: 1, pitch: -0.2 });
  assert.ok(g.down && Math.abs(g.y - sea) < 0.01, 'afloat');
  run(1, { b: K.CROUCH });
  assert.ok(g.under && g.y < sea - 2, 'crouch');
  run(8, {});
  assert.ok(g.down && !g.under && Math.abs(g.y - sea) < 0.01, 'up again');
  run(1, { fwd: 1, pitch: -1 });
  assert.ok(g.under, 'and down');
  g.dizzy = 200;
  run(8, {});
  assert.ok(!g.under && g.y >= sea - 0.01, 'and up, dizzy');
});

test('under water it stays over the sea bed and inside the map, whatever it does', () => {
  const { m } = setup();
  const w = m.world;
  const rnd = seeded(9);
  const { x, z } = deepSea(w, 7);
  let wet = 0;
  for (let n = 0; n < 12; n++) {
    const g = hatch(n % 2 ? x : w.w / 2 - 6, 6, z);
    let yaw = rnd() * 6;
    let pitch = -1;
    let b = 0;
    let fwd = 1;
    for (let i = 0; i < 60 * 40; i++) {
      if (i % 50 === 0) {
        yaw += rnd() * 2 - 1;
        pitch = rnd() * 2 - 1.4;
        b = rnd() < 0.2 ? K.CROUCH : 0;
        fwd = rnd() < 0.8 ? 1 : 0;
        if (n % 2 === 0) yaw = -Math.PI / 2;
      }
      fly(w, g, K.tidy({ b, fwd, side: 0, yaw, pitch }));
      assert.ok(Number.isFinite(g.x + g.y + g.z));
      if (g.under) {
        wet++;
        assert.ok(Math.abs(g.x) < w.w / 2 && Math.abs(g.z) < w.d / 2);
        assert.ok(g.y >= groundAt(w, g.x, g.z) - 0.01);
      }
    }
  }
  assert.ok(wet > 2000, `${wet}`);
});

test('it can come up into a room of air under the sea, and go out again', () => {
  const { m } = setup();
  const w = m.world;
  // Rise from below into every room there is a way into.
  let ways = 0;
  for (const a of w.airs!) {
    for (let x = a.x0 + 0.5; x < a.x1; x += 0.5) {
      for (let z = a.z0 + 0.5; z < a.z1; z += 0.5) {
        const g = hatch(x, a.y0 - 1, z);
        g.under = true;
        g.rising = 0;
        g.vy = 0;
        if (!sunk(w, x, g.y, z) || groundAt(w, x, z) > g.y) continue;
        for (let i = 0; i < 90; i++) fly(w, g, K.IDLE);
        if (!g.down || Math.abs(g.y - a.y0) > 0.01) {
          assert.ok(g.y < a.y0 + 0.01 || g.y > -0.7, `neither in nor out at ${g.y}`);
          continue;
        }
        ways++;
        for (let i = 0; i < 30; i++) fly(w, g, K.tidy({ ...K.IDLE, b: K.CROUCH }));
        assert.ok(g.y <= a.y0, `not thrown up to the top: ${g.y}`);
      }
    }
  }
  assert.ok(ways > 0);
});

test('everyone is told that it is under, and it lets go of nothing down there', () => {
  const { m, go, out, gull } = setup();
  const { x, z } = deepSea(m.world, 7);
  Object.assign(m.find(1)!.body, { x, y: 3, z });
  out();
  go(2);
  go(0.1, { b: K.JUMP });
  go(4, { fwd: 1, pitch: -1.2 });
  assert.ok(gull()!.f & UNDER);
  go(0.1, { b: K.FIRE, fwd: 1, pitch: -1.2 });
  assert.equal(m.view().poops?.length, 0);
  go(3, { b: K.JUMP });
  assert.ok(!(gull()!.f & UNDER));
});

test('ground it is somehow inside puts it back on top', () => {
  const { m } = setup();
  const w = m.world;
  const x = 8.5;
  const z = -20.5;
  const top = lieAt(w, x, z);
  const g = hatch(x, top - 0.5, z);
  g.vy = -5;
  g.rising = 0;
  fly(w, g, K.IDLE);
  assert.ok(g.y >= top);
});

test('its poop lands on heads, does them no harm, and comes off in water', () => {
  const { m, go, out, gull } = setup();
  out();
  go(2);
  go(0.1, { b: K.JUMP });
  go(1, { b: K.JUMP });
  const p = m.find(2)!;
  const g = gull()!;
  p.shield = 0;
  // Right under it, and it goes on as it was, so a little further along.
  const b = p.body;
  b.x = g.x;
  b.z = g.z;
  b.y = lieAt(m.world, g.x, g.z);
  for (let i = 0; i < 8 && !m.viewFor(1).gull?.[1]; i++) {
    go(0.02, { b: K.FIRE, fwd: -1 });
    for (let j = 0; j < 100; j++) {
      const d = m.view().poops?.[0];
      if (d) {
        const t = (m.ticks - d.t) * TICK;
        b.x = d.p[0] + d.v[0] * t;
        b.z = d.p[2] + d.v[2] * t;
      }
      go(TICK, { fwd: -1 });
    }
  }
  assert.ok(m.viewFor(1).gull![1] > 0, 'hit');
  assert.ok(p.alive);
  assert.equal(m.find(1)!.splats, 0);
  assert.equal(m.viewFor(2).gull, undefined);
  assert.deepEqual(m.view().pooped!.slice(0, 2), [2, 1]);
  m.parts.find(q => q.after)!.doused!(p);
  assert.deepEqual(m.view().pooped, []);
});

test('its poop stays where it lands for a while, and not on water', () => {
  const { m, go, out, gull } = setup();
  out();
  go(2);
  go(0.1, { b: K.JUMP });
  go(1, { b: K.JUMP });
  go(0.1, { b: K.FIRE });
  for (let i = 0; i < 300 && !m.view().messes!.length; i++) go(TICK);
  const l = m.view().messes!;
  assert.equal(l.length, MESS);
  assert.ok(l[6] > 0.5, 'on the ground');
  assert.ok(Math.hypot(l[2] - gull()!.x, l[4] - gull()!.z) < 40);
  go(31);
  assert.deepEqual(m.view().messes, []);
});

test('it eats fries, there are always more, and paint only makes it dizzy', () => {
  const { m, go, out, gull } = setup();
  out();
  go(2);
  go(0.1, { b: K.JUMP });
  const part = m.parts.find(p => p.after)!;
  const f = m.view().fries!;
  assert.equal(f.length, 9);
  for (let i = 0; i < 9; i += 3) assert.ok(Math.abs(f[i]) < m.world.w / 2 && Math.abs(f[i + 2]) < m.world.d / 2);
  // Up over everything, across to whichever is nearest, and down on top of it.
  const steer = (x: number, y: number, z: number, until: () => boolean) => {
    for (let i = 0; i < 2400 && !until(); i++) {
      const g = gull()!;
      const d = Math.hypot(x - g.x, z - g.z);
      go(TICK, {
        yaw: Math.atan2(-(x - g.x), -(z - g.z)),
        pitch: Math.atan2(y - g.y, Math.max(0.2, d)),
        fwd: d < 12 ? -1 : 0,
        b: y > g.y + 4 ? K.JUMP : 0,
      });
    }
  };
  const near = [0, 3, 6].sort(
    (i, j) => Math.hypot(f[i] - gull()!.x, f[i + 2] - gull()!.z) - Math.hypot(f[j] - gull()!.x, f[j + 2] - gull()!.z),
  )[0];
  const [x, y, z] = f.slice(near, near + 3);
  const eaten = () => m.viewFor(1).gull![0] > 0;
  steer(x, y + 25, z, () => eaten() || Math.hypot(x - gull()!.x, z - gull()!.z) < 2);
  steer(x, y + 0.2, z, eaten);
  assert.equal(m.viewFor(1).gull![0], 1);
  assert.equal(m.view().fries!.length, 9);
  assert.notDeepEqual(m.view().fries, f);
  const g = gull()!;
  assert.equal(part.blocks, undefined, 'a gull cannot shield a player or detonate a rocket');
  part.graze!(g.x - 1, g.y + 8, g.z, 2, 0, 0);
  assert.ok(!(gull()!.f & DIZZIED));
  part.graze!(g.x - 1, g.y + 0.2, g.z, 2, 0, 0);
  go(TICK);
  assert.ok(gull()!.f & DIZZIED);
  go(3);
  assert.ok(!(gull()!.f & DIZZIED));
});

test('the fry arrow is relative to the beak and accounts for height', () => {
  const g = { x: 0, y: 10.2, z: 0 };
  const fries = [0, 30, 0, 4, 7, 0];
  assert.deepEqual(nearestFries(g, 0, fries), { bearing: Math.PI / 2, height: -3, distance: 5 });
  assert.equal(nearestFries(g, -Math.PI / 2, fries).bearing, 0);
});

test('a flock keeps its haul through watching and reconnecting, and cannot keep a bot match going', () => {
  const { m, go, out } = setup([1, 2, 3]);
  out();
  go(2);
  go(0.1, { b: K.JUMP });
  const [x, y, z] = m.view().fries!;
  // Two eliminated players fly through the same helping in one tick.
  const other = m.find(3)!;
  other.alive = false;
  m['eliminate'](other, 'splat');
  go(2);
  const part = m.parts.find(p => p.after)!;
  for (const id of [1, 3]) {
    const p = m.find(id)!;
    if (id === 1) part.after!(p, { ...K.IDLE, b: K.GADGET });
    Object.assign(p.body, { x, y, z });
    part.after!(p, K.IDLE);
    part.after!(p, { ...K.IDLE, b: K.JUMP });
  }
  assert.equal(m.view().gulls!.length, 2 * GULL);
  assert.equal(m.viewFor(1).flock, 1);
  assert.equal(m.viewFor(3).flock, 1);
  assert.equal(m.viewFor(1).gull![0], 1);
  assert.equal(m.viewFor(3).gull![0], 0);
  assert.equal(m.viewFor(2).flock, undefined);
  m.leave(1);
  m.tick();
  assert.equal(m.view().gulls!.length, GULL);
  m.join(1, 1);
  assert.equal(m.viewFor(1).gull![0], 1);
  assert.equal(m.viewFor(1).out, 'splat');
  m.remove(3);
  m.tick();
  assert.equal(m.viewFor(1).flock, 1);
  assert.equal(m.view().phase, 'play');
  const p = m.find(2)!;
  p.alive = false;
  m['eliminate'](p, 'ring');
  m.tick();
  assert.equal(m.view().phase, 'over');
});
