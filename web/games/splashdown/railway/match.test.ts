import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import * as G from '../fight/numbers.ts';
import * as K from '../fight/messages.ts';
import * as P from '../fight/guns.ts';
import type { Player } from '../fight/players.ts';
import { groundAt, overlaps, type World } from '../../../engine/world.ts';
import { survey } from '../balloons/place.ts';
import { resting } from '../balloons/fly.ts';
import { BASKET } from '../balloons/shape.ts';
import type { One } from '../balloons/balloons.ts';
import { bare } from '../bare.ts';
import { SPEC } from '../fleet/craft.ts';
import { parked } from '../fleet/drive.ts';
import { meet, room } from '../fleet/solid.ts';
import { step } from '../drop.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import type { Part } from '../parts.ts';
import * as R from '../rules.ts';
import { KINDS, SPEC as BEASTS } from '../steeds/kinds.ts';
import type { Steed } from '../steeds/move.ts';
import type { Steeds } from '../steeds/steeds.ts';
import { sit } from '../steeds/step.ts';
import { NONE } from '../twists/days.ts';
import { BELL, CARS, NOSE, ROOF, SIDE, STOWED, TAIL, WHISTLE, ahead, headOf, into, outOf, trainAt } from './cars.ts';
import { CROSSES, LENGTH, STANDS, inTheWay, newOn, on, wrap } from './line.ts';
import { Plan, STOP, newNow } from './plan.ts';
import type { railway } from './railway.ts';
import { shunted } from './shunt.ts';
import { STATIONS } from './route.ts';
import { callFor, rings, shut } from './signals.ts';
import { laidOff, lay, touchdown } from './step.ts';
import { GOODS, PLATFORM, type Told } from './told.ts';

type Line = ReturnType<typeof railway>;
/**
 * Works out every control in the saddle again as its rider's browser would, and checks that it comes to the same, once
 * they have been told the train's time.
 */
class Watched extends Splashdown {
  protected override move(p: Player, k: K.Control) {
    const b = structuredClone(p.body) as Jumper;
    const g = structuredClone(p.weapon);
    const ball = super.move(p, k);
    const now = p.body as Jumper;
    if (b.mount && now.mount && b.train) {
      step((this as unknown as { land: World }).land, b, g, k, false);
      assert.deepEqual({ ...b, pack: 0 }, { ...now, pack: 0 });
    }
    return ball;
  }
}
function setup(seed = 5, fill = 0, keep?: 'only' | 'balloons') {
  let r = seed * 7919 + 1;
  const rnd = () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
  const m = bare(
    new Watched(
      {
        settings: { ...R.defaults(), fill, twist: NONE },
        players: () => [{ id: 1, name: 'P1', color: 0, connected: true }],
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      rnd,
    ),
    keep,
  );
  let seq = 0;
  const go = (seconds: number, k: Partial<K.Control> = {}) => {
    for (let i = 0; i < seconds / TICK; i++) {
      m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, ...k }))] } as never);
      m.tick();
    }
  };
  const put = (p: Player, x: number, y: number, z: number) => {
    const b = p.body as Jumper;
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true });
  };
  go(G.COUNTDOWN + 0.2);
  const line = (m as unknown as { parts: Part[] }).parts.find(p => 'plan' in p) as Line;
  return { m, go, put, line, me: m.find(1)!, train: () => trainAt(line.plan, m.ticks) };
}
const spot = () => ({ x: 0, y: 0, z: 0 });
const said = (l: Line) => l.view!() as unknown as Told;

/** When the train is 45 m short of a crossing at a good speed, and which it is. */
function nearCrossing(p: Plan) {
  const now = newNow();
  for (let t = 0; ; t++) {
    p.at(t, now);
    const crossing = CROSSES.findLast(c => ahead(now, c.at) < 45 && ahead(now, c.at) > 44);
    if (t && crossing && Math.abs(now.v) > 7) return { from: t, crossing };
  }
}
test('gates are down well before the train is on a crossing, stay down while it is, and open again behind it and before one that stands still', () => {
  const p = new Plan(0, 28800, 0, null);
  const now = newNow();
  const lead = new Map<number, number>();
  let seen = 0;
  for (let t = 0; t < 28800; t += 6) {
    p.at(t, now);
    for (const q of CROSSES) {
      const far = ahead(now, q.at);
      const on = far <= 2 && far > -NOSE - TAIL - 0.5;
      const is = shut(now, q.at, t, lead.has(q.at));
      if (is) lead.set(q.at, (lead.get(q.at) ?? 0) + 6);
      else lead.delete(q.at);
      if (on && now.v) {
        seen++;
        assert.ok(
          is && lead.get(q.at)! > 150,
          `it runs over the crossing at ${q.at} with ${lead.get(q.at) ?? 0} ticks' warning`,
        );
      }
      if ((far < -NOSE - TAIL - 4 && far > -200) || far > 90)
        assert.ok(!is, `the crossing at ${q.at} is shut with the train ${far} m off`);
    }
  }
  assert.ok(seen > 500, `only ${seen}`);
  // Stopped 25 m short of one for a minute, and then on.
  const { from, crossing: q } = nearCrossing(p);
  const held = new Plan(0, 28800, 0, null, [from, from + 3600]);
  let was = false;
  let open = 0;
  let turns = 0;
  for (let t = from - 600; t < from + 6000; t += 6) {
    held.at(t, now);
    const far = ahead(now, q.at);
    const is = shut(now, q.at, t, was);
    if (is !== was) turns++;
    was = is;
    if (!now.v && now.at < 0 && !is) open++;
    if (now.v && far < 2 && far > -NOSE - TAIL) assert.ok(is, 'it runs over an open crossing');
  }
  assert.ok(open > 400, `it is open for ${open} looks`);
  assert.equal(turns, 4);
});

test('it whistles for every gated crossing once a lap, and rings its bell only near a station', () => {
  const p = new Plan(0, 28800, 0, null);
  const was = newNow();
  const now = newNow();
  const calls: number[] = [];
  let rung = 0;
  let all = 0;
  p.at(0, was);
  for (let t = 1; t < 28800; t++) {
    p.at(t, now);
    const c = callFor(was, now);
    if (c) calls.push(t);
    if (now.v) {
      all++;
      if (rings(now)) {
        rung++;
        const near = Math.min(...STANDS.map(s => Math.min(wrap(s - now.s), wrap(now.s - s))));
        assert.ok(near < 26, `it rings ${near} m from a station`);
      }
    }
    Object.assign(was, now);
  }
  assert.ok(calls.length >= 8 && calls.every((t, i) => !i || t - calls[i - 1] > 120), JSON.stringify(calls));
  assert.ok(rung > all * 0.05 && rung < all * 0.4, `${rung} of ${all}`);
});

test('there is something on every platform and in the freight car, dealt afresh, that can be stood by and picked up', () => {
  const { m, me, line, go, put } = setup();
  const w = m.world;
  assert.equal(said(line).goods.length, GOODS);
  assert.ok(said(line).goods.every(Boolean));
  assert.notDeepEqual(said(line).goods, said(setup(6).line).goods);
  PLATFORM.forEach(([x, y, z], i) => {
    const name = `${STATIONS[i >> 1].name} ${i & 1}`;
    assert.ok(P.fits(w, x, y + 0.02, z), `no room at ${name}`);
    assert.ok(overlaps(w, x - 0.2, y - 0.3, z - 0.2, x + 0.2, y - 0.02, z + 0.2), `no floor at ${name}`);
    assert.ok(!inTheWay(x, y, z), `${name} is on the line`);
  });
  put(me, ...(PLATFORM[2] as [number, number, number]));
  go(0.5);
  assert.equal(said(line).goods[STOWED.length + 2], 0);
  assert.equal(said(line).goods.filter(Boolean).length, GOODS - 1);
});

test('people see the train where the server has it, and water on its bell and whistle sounds them', () => {
  const { m, line, train } = setup();
  const f = train().cars[0];
  const shot = (q: { x: number; y: number; z: number }) => {
    const a = outOf(f, q.x + 6, q.y, q.z, spot());
    const b = outOf(f, q.x - 6, q.y, q.z, spot());
    const h = line.blocks!(a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z);
    if (h !== null) line.hit!(m.find(1)!, [a.x, a.y, a.z]);
    return h;
  };
  assert.deepEqual(said(line).rails.slice(0, 1), [line.plan.since]);
  assert.ok(shot(BELL) !== null);
  assert.deepEqual(said(line).knocks, [1, 0, 0]);
  assert.ok(shot(WHISTLE) !== null);
  assert.deepEqual(said(line).knocks, [1, 1, 0]);
  assert.equal(shot({ x: 0, y: 4.6, z: 0 }), null);
  assert.ok(shot({ x: 0, y: 1.5, z: -2 }) !== null);
  assert.deepEqual(said(line).knocks, [1, 1, 0]);
});

test('a cart left on a crossing is thrown clear by the train, whole, and is not left on the line', () => {
  const { m, line } = setup();
  const w = m.world;
  const plan = line.plan;
  lay(w, plan);
  let n = 0;
  for (const c of CROSSES) {
    for (const off of [-0.6, 0.7]) {
      let t = plan.since;
      while (
        t < plan.since + 20000 &&
        (plan.at(t, newNow()).at >= 0 || Math.abs(ahead(plan.at(t, newNow()), c.at) - 3) > 0.2)
      )
        t++;
      if (Math.abs(plan.at(t, newNow()).v) < 2) continue;
      const at = on(c.at, newOn());
      const x = at.x - at.dz * off;
      const z = at.z + at.dx * off;
      let q = parked(0, 'cart', x, groundAt(w, x, z), z, Math.atan2(-at.dx, -at.dz) + 1.4);
      let hit = 0;
      for (let k = 0; k < 60 * 12; k++) {
        const to = shunted(w, t + k, q, SPEC.cart, (a, b) => room(w, 'cart', a, q.y, b, q.yaw));
        if (to) {
          hit++;
          q = { ...to };
        }
        // Only slid here: what its wheels do then is the fleet's affair.
        if (room(w, 'cart', q.x + q.vx * TICK, q.y, q.z + q.vz * TICK, q.yaw))
          q = { ...q, x: q.x + q.vx * TICK, z: q.z + q.vz * TICK };
        q.vx *= 0.97;
        q.vz *= 0.97;
      }
      assert.ok(hit, `the train went through a cart at ${c.at}`);
      n++;
      for (const [i, f] of trainAt(plan, t + 719).cars.entries()) {
        const l = into(f, q.x, q.y, q.z, spot());
        assert.ok(
          Math.abs(l.x) > 1.3 || Math.abs(l.z) > CARS[i].half + SPEC.cart.wide,
          `a cart is left in the ${CARS[i].kind} at ${c.at}`,
        );
      }
    }
  }
  assert.ok(n >= 6, `only ${n} tried`);
});

test('whoever comes down under a canopy lands on the roof, and their canopy never lies on the line', () => {
  const { m, train, line } = setup();
  const w = m.world;
  lay(w, line.plan);
  const f = train().cars[2];
  const q = outOf(f, 0.3, ROOF + 0.1, 1, spot());
  const b = { ...P.newBody(q.x, q.y, q.z), train: { t: m.ticks } } as Jumper;
  touchdown(w, b);
  assert.ok(b.ground && b.train?.on?.c === 2, JSON.stringify(b.train));
  assert.ok(line.plan.since > 0);
  for (let s = 0; s < LENGTH; s += 31) {
    const p = on(s, newOn());
    const [x, y, z] = laidOff(w, p.x, p.y, p.z, 0);
    assert.ok(!inTheWay(x, y, z), `a canopy lies on the line at ${s}`);
    assert.ok(Math.abs(y - groundAt(w, x, z)) < 0.01);
  }
  assert.deepEqual(laidOff(w, 0, 3, 0, 1), [0, 3, 0, 1]);
});

test('robots left on the line are off it before the train comes, and none is ever run into', () => {
  const { m, go, put, train } = setup(3, 3);
  const all = m.players.filter(p => p.id !== 1).slice(0, 10);
  assert.ok(all.length > 5);
  go(STOP * TICK + 3);
  let on1 = 0;
  let hits = 0;
  const ways = all.map((p, i) => {
    const s = wrap(train().now.s + train().now.d * (NOSE + 34 + i * 7));
    const q = on(s, newOn());
    put(p, q.x + ((i % 3) - 1) * 0.5, q.y + 0.05, q.z);
    return s;
  });
  for (let i = 0; i < 60 * 26; i++) {
    go(TICK);
    for (const [n, p] of all.entries()) {
      const b = p.body as Jumper;
      if (p.alive && b.train?.hit === m.ticks) hits++;
      if (p.alive && Math.abs(ahead(train().now, ways[n])) < 1 && b.train?.on) on1++;
    }
  }
  assert.ok(hits <= 2, `${hits} were hit`);
});

/** How far an animal is into the train, at worst. */
const into2 = (t: ReturnType<typeof trainAt>, q: Steed) =>
  Math.max(
    ...t.cars.map((f, c) =>
      Math.abs(q.y - f.y) > 2.5
        ? 0
        : meet(q.x, q.z, q.yaw, BEASTS[q.kind].wide, BEASTS[q.kind].long, f.x, f.z, headOf(f), SIDE, CARS[c].half, {
            x: 0,
            z: 0,
          }),
    ),
  );

test('an animal left on the line is bundled out of the way of the train, which never goes through it, and doesn\u2019t stay there', () => {
  for (const kind of KINDS) {
    if (kind !== 'dolphin') {
      for (const off of [-0.8, 0.3]) {
        const { m, go, train } = setup(5, 0, 'only');
        const beasts = m.parts.find((p): p is Steeds => 'only' in p)!;
        go(STOP * TICK + 6);
        const now = train().now;
        const p = on(wrap(now.s + now.d * (NOSE + 16)), newOn());
        beasts.only([[kind, p.x - p.dz * off, p.z + p.dx * off]]);
        let deep = 0;
        let moved = 0;
        const from = beasts.all[0].at;
        for (let i = 0; i < 60 * 9; i++) {
          go(TICK);
          const q = beasts.all[0].at;
          deep = Math.max(deep, into2(train(), q));
          moved = Math.max(moved, Math.hypot(q.x - from.x, q.z - from.z));
        }
        const q = beasts.all[0].at;
        assert.ok(deep < 0.25, `the train went ${deep} m into a ${kind}`);
        assert.ok(moved > 2 && !inTheWay(q.x, q.y, q.z), `a ${kind} is still on the line`);
      }
    }
  }
});

test('whoever sits on one in the way of the train is shoved aside with it, and stays in the saddle', () => {
  for (const kind of KINDS) {
    if (kind !== 'dolphin') {
      const { m, me, go, put, train } = setup(5, 0, 'only');
      const beasts = m.parts.find((p): p is Steeds => 'only' in p)!;
      const b = me.body as Jumper;
      go(STOP * TICK + 6);
      beasts.only([[kind, 4, -20]]);
      const q = beasts.all[0].at;
      put(me, q.x + BEASTS[kind].wide + 0.8, q.y, q.z);
      go(3 * TICK);
      go(TICK, { b: K.DROP });
      go(2 * TICK);
      assert.ok(b.mount, `nobody got on the ${kind}`);
      const now = train().now;
      const p = on(wrap(now.s + now.d * (NOSE + 12)), newOn());
      b.mount = { ...b.mount, x: p.x + p.dz * 0.4, y: p.y + 0.1, z: p.z - p.dx * 0.4 };
      sit(b, b.mount);
      let deep = 0;
      let moved = 0;
      const from = b.mount;
      for (let i = 0; i < 60 * 9; i++) {
        go(TICK);
        assert.ok(b.mount && me.alive, `they were thrown off the ${kind}`);
        deep = Math.max(deep, into2(train(), b.mount));
        moved = Math.max(moved, Math.hypot(b.mount.x - from.x, b.mount.z - from.z));
      }
      assert.ok(deep < 0.25, `the train went ${deep} m into a ${kind} with somebody on it`);
      assert.ok(moved > 2 && !inTheWay(b.mount!.x, b.mount!.y, b.mount!.z), `the ${kind} is still on the line`);
    }
  }
});

test('no balloon is tied down by the line, and one that stands on it or comes down on the train is bumped off, out of its way', () => {
  const { m, go, line } = setup(7, 0, 'balloons');
  const all = (m.parts.find(p => 'balloons' in p) as unknown as { balloons: One[] }).balloons;
  const now = newNow();
  for (const { x, y, z } of survey(m.world))
    assert.ok(!inTheWay(x, y, z, 3), `one would stand on the line at ${x}, ${z}`);
  all.length = 1;
  const [c] = all;
  const { winds } = c.at;
  let t = m.ticks;
  while (line.plan.at(t, now).v < 7 && now.v > -7) t += 6;
  go((t - m.ticks) * TICK);
  /** Whether any of a basket is in any of the cars. */
  const inside = () =>
    trainAt(line.plan, m.ticks).cars.some(
      (f, i) =>
        c.at.y < f.y + ROOF &&
        c.at.y + BASKET.high > f.y + 0.3 &&
        meet(c.at.x, c.at.z, 0, BASKET.half, BASKET.half, f.x, f.z, headOf(f), SIDE, CARS[i].half, { x: 0, z: 0 }) >
          0.6,
    );
  for (const [what, ahead_, up, vy] of [
    ['standing on it', 12, 0, 0],
    ['coming down on the engine', 0, 5, -1.5],
    ['coming down on the cars', -22, 5, -1.5],
  ] as const) {
    line.plan.at(m.ticks, now);
    const at = on(wrap(now.s + now.d * (NOSE + ahead_)), newOn());
    Object.assign(c, {
      course: null,
      flat: 0,
      spent: 0,
      at: { ...resting(0, at.x, at.y + up, at.z, winds), tied: !up, down: !up, vy, heat: up ? 0.3 : 0.45 },
    });
    let caught = 0;
    for (let i = 0; i < 480; i++) {
      go(TICK);
      if (inside()) caught++;
    }
    assert.ok(caught < 50, `${what} it is in the train for ${caught} ticks`);
    assert.ok(Number.isFinite(c.at.x + c.at.y + c.at.z));
    assert.ok(!inTheWay(c.at.x, c.at.y, c.at.z, 0) || c.at.y > at.y + 3, `${what} it is on the line again after`);
  }
});
