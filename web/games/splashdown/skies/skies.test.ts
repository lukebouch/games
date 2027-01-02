import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBody } from '../fight/guns.ts';
import { TICK } from '../../../shared/protocol.ts';
import { fly, opening } from '../canopy.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import { defaults, type Settings } from '../rules.ts';
import { DAYS } from './days.ts';
import { dress } from './dress.ts';
import { roofs } from './roofs.ts';
import { boltAt, flash } from './bolt.ts';
import { pick, sight, windOf } from './skies.ts';
import { dayAt, today, turned } from './today.ts';

const room = () => ({ cue: () => ({ start: 0, seed: 1 }), now: () => 0 });
const match = (settings: Partial<Settings> = {}, music = room(), rnd: () => number = Math.random) =>
  new Splashdown(
    {
      settings: { ...defaults(), ...settings },
      players: () => [{ id: 1, name: 'A', color: 0, connected: true }],
      music,
    } as never,
    rnd,
  );
const named = (name: string) => {
  const n = DAYS.findIndex(d => d.name === name);
  assert.ok(n >= 0, name);
  return n;
};

test('whatever the day, everything that can be touched is where it was', () => {
  const w = island();
  for (const day of DAYS) {
    const d = dress(w, day);
    for (const k of ['grid', 'ladders', 'lifts', 'water', 'w', 'd'] as const)
      assert.equal(d[k], w[k], `${day.name}: ${k}`);
    assert.deepEqual(d.terrain.h, w.terrain.h);
    w.boxes.forEach((b, i) => {
      const q = d.boxes[i];
      if (
        q !== b &&
        (['x0', 'y0', 'z0', 'x1', 'y1', 'z1', 'deco', 'see', 'veil', 'hide', 'off', 'rx', 'ry', 'rz'] as const).some(
          k => q[k] !== b[k],
        )
      )
        assert.fail(`${day.name} moves box ${i}`);
    });
    // What it adds is only to look at.
    assert.ok(d.boxes.slice(w.boxes.length).every(b => b.deco));
  }
});
test('in summer at noon the island is as it was built', () => {
  const w = island();
  const d = dress(w, DAYS[named('Clear noon')]);
  assert.deepEqual(d.boxes, w.boxes);
  assert.equal(d.terrain, w.terrain);
});
test('snow lies on open ground, and not under a roof', () => {
  const w = island();
  const d = dress(w, DAYS[named('Fresh powder')]);
  const top = roofs(w);
  const white = (c: string) => parseInt(c.slice(1, 3), 16) > 220 && parseInt(c.slice(5, 7), 16) > 235;
  const land = [...w.terrain.h].flatMap((y, i) => (y > 0.6 && !white(w.terrain.cap[i]) ? [i] : []));
  const indoors = land.filter(i => top[i] > w.terrain.h[i] + 2);
  const out = land.filter(i => top[i] === w.terrain.h[i]);
  assert.ok(indoors.length > 1000 && indoors.every(i => !white(d.terrain.cap[i])));
  assert.ok(out.filter(i => white(d.terrain.cap[i])).length > out.length * 0.5);
});

test('the host can choose the day, and left to chance a room never has the same one twice running', () => {
  DAYS.forEach((_, n) => assert.equal(match({ sky: n }).view().sky[0], n));
  const music = room();
  for (let i = 0; i < 3; i++) {
    const [last] = match({}, music).view().sky;
    // Any of the others may be next, and one that is dealt but never played doesn't count.
    const next = new Set(Array.from({ length: 600 }, () => pick(-1, Math.random, music)));
    assert.deepEqual([next.size, next.has(last)], [DAYS.length - 1, false]);
  }
  // Two matches of the same room.
  for (let i = 0; i < 5; i++) assert.notEqual(match({}, music).view().sky[0], match({}, music).view().sky[0]);
});
test('the weather turns once, part of the way through, and stays turned', () => {
  for (const [n, day] of DAYS.entries()) {
    for (const minutes of [7, 10, 13]) {
      const { sky } = match({ sky: n, minutes }).view();
      const whole = minutes * 60;
      if (!day.turns) {
        assert.equal(sky[1], 0);
        assert.equal(dayAt(sky, 1).turned, 0);
        continue;
      }
      assert.ok(sky[1] < whole * 0.8 && sky[1] - day.turns.over > whole * 0.3, `${day.name} turns at ${sky[1]} s`);
      let was = 0;
      for (let left = whole; left >= 0; left -= 5) {
        const now = turned(day, sky[1], left);
        assert.ok(now >= was);
        was = now;
      }
      assert.equal(was, 1);
      assert.equal(dayAt(sky, whole).weather, day.weather);
      assert.equal(dayAt(sky, 0).weather, day.turns.weather);
    }
  }
});
test('before play it is how the day begins, and afterwards how it ended', () => {
  const sky: [number, number] = [named('Storm coming'), 300];
  assert.equal(today({ sky, phase: 'ready', left: 3 })!.weather, 'cloud');
  assert.equal(today({ sky, phase: 'play', left: 200 })!.weather, 'storm');
  assert.equal(today({ sky, phase: 'over', left: 8 })!.weather, 'storm');
  assert.equal(today(null), null);
});

test('robots see as far as ever on a clear day, and less in fog, thick snow and the dark', () => {
  const at = (name: string, late = false) => {
    const n = named(name);
    return sight([n, DAYS[n].turns ? 300 : 0], late ? 0 : 480);
  };
  assert.equal(at('Clear noon'), 1);
  assert.ok(at('Sea fog') < 0.7 && at('Sea fog') < at('Sea fog', true), 'the fog burns off');
  assert.ok(at('Snowstorm', true) < 0.5 && at('Snowstorm', true) < at('Snowstorm'));
  assert.ok(at('Midsummer night') < 1);
  DAYS.forEach((d, n) => assert.ok(sight([n, 300], 0) >= 0.3 && sight([n, 300], 480) <= 1, d.name));
});

test('a canopy is carried downwind on a day that blows, and as ever on one that does not', () => {
  assert.equal(windOf(named('Clear noon')), undefined);
  const land = (n: number) => {
    const b = newBody(0, 200, 0);
    let a = opening(0, windOf(n));
    let t = 0;
    for (; b.y > 0 && t < 120; t += TICK) {
      a = fly(b, a, { side: 0, fwd: 0 }, 1e5, 1e5);
      b.x += b.vx * TICK;
      b.y += b.vy * TICK;
      b.z += b.vz * TICK;
    }
    return { x: b.x, z: b.z, t };
  };
  const calm = land(named('Clear noon'));
  const blown = land(named('Leaves flying'));
  assert.ok(Math.abs(calm.x) < 1);
  assert.ok(blown.x > 25 && blown.x < 100, `carried ${blown.x} m in ${blown.t} s`);
  assert.ok(Math.abs(blown.t - calm.t) < 1, 'and comes down no faster');
  // Whoever jumps is told of it, so that their own browser flies them the same.
  const m = match({ sky: named('Leaves flying'), fill: 0 });
  const b = m.find(1)!.body as Jumper;
  assert.deepEqual(b.aboard!.f.wind, windOf(named('Leaves flying')));
});

test('everyone sees the same lightning, only in a storm, and never more than three flashes in a second', () => {
  const ticks = Array.from({ length: 12_000 }, (_, i) => i);
  assert.ok(ticks.every(t => !boltAt(t, 0, 640, 560)));
  const seen = ticks.map(t => boltAt(t, 1, 640, 560));
  const bolts = new Map(seen.flatMap(b => (b ? [[b.n, b] as const] : [])));
  assert.ok(bolts.size > 30);
  // It doesn't matter when anyone starts to look.
  for (const b of bolts.values()) assert.deepEqual(boltAt(b.at + 40, 1, 640, 560), b);
  for (const calm of [false, true]) {
    const bright = ticks.map((t, i) => {
      const b = seen[i];
      return b ? flash((t - b.at) * TICK, calm) : 0;
    });
    const rises = bright.flatMap((f, i) => (i && f - bright[i - 1] > 0.1 ? [i] : []));
    for (const i of rises) assert.ok(rises.filter(j => j >= i && j < i + 1 / TICK).length <= 3);
    if (calm) assert.ok(rises.length === 0 && Math.max(...bright) < 0.3);
  }
});
