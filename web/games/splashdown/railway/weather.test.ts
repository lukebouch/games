import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import * as K from '../fight/messages.ts';
import { groundAt, type World } from '../../../engine/world.ts';
import { bare } from '../bare.ts';
import { island } from '../island.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import * as R from '../rules.ts';
import { DAYS } from '../skies/days.ts';
import type { avalanche } from '../tempest/avalanche.ts';
import { hillOf } from '../tempest/hill.ts';
import { LASTS, STEPS, lay as snows, sample, slideOf, stepAt } from '../tempest/slide.ts';
import { setNow } from '../tempest/sway.ts';
import type { twister } from '../tempest/twister.ts';
import { whirling } from '../tempest/whirled.ts';
import { FAILS, newFoot, twisterOf } from '../tempest/wind.ts';
import { NONE } from '../twists/days.ts';
import { NOSE, TAIL, outOf, trainAt } from './cars.ts';
import { LENGTH, TOP, newOn, on, wrap } from './line.ts';
import { EASES, Plan, newNow } from './plan.ts';
import type { railway } from './railway.ts';
import { lay } from './step.ts';
import { halting, ploughed } from './weather.ts';

const at = newOn();
const a = newNow();
const b = newNow();

test('told to stand still out on the line it brakes, waits, sets off again, and is only so much later after that', () => {
  for (const [from, until] of [
    [2100, 4000],
    [900, 2000],
    [5000, 5600],
  ]) {
    const plain = new Plan(100, 28800, 2, null);
    const held = new Plan(100, 28800, 2, null, [from, until]);
    let was = 0;
    let v = 0;
    let stood = 0;
    for (let t = 0; t < 12000; t++) {
      plain.at(t, a);
      held.at(t, b);
      if (t <= from) assert.ok(a.s === b.s && a.leaves <= b.leaves);
      if (t > from + EASES && t < until - EASES) {
        assert.ok(!b.v, `it goes ${b.v} at ${t}`);
        assert.ok(b.at >= 0 || b.leaves === until - EASES);
        stood++;
      }
      if (t) {
        const step = Math.abs(wrap(b.s - was + LENGTH / 2) - LENGTH / 2);
        assert.ok(step < TOP * TICK * 1.02, `it jumps ${step} m at ${t}`);
        assert.ok(Math.abs(b.v - v) < 2.2 * TICK, `it jolts at ${t}`);
      }
      if (t >= until) {
        plain.at(t - (until - from - EASES), a);
        assert.ok(Math.abs(a.s - b.s) < 0.001);
      }
      if (b.at >= 0 && Number.isFinite(b.leaves) && b.leaves > t) {
        held.at(b.leaves - 1, a);
        assert.equal(a.at, b.at);
        held.at(b.leaves + 2, a);
        assert.ok(a.at < 0 || b.leaves > from);
      }
      was = b.s;
      v = b.v;
    }
    assert.ok(stood > 50);
  }
});

test('a twister hardly ever comes near the train, wherever that is as it begins, and never so near for its having stopped', () => {
  const w = { ...island() };
  const foot = newFoot();
  let near = 0;
  let held = 0;
  let all = 0;
  const least = (plan: Plan, id: number, start: number) => {
    const tw = twisterOf(w, id);
    let l = Infinity;
    for (let t = 0; t < FAILS / TICK; t += 20) {
      tw.at(t, foot);
      if (foot.down < 0.1) continue;
      const { cars } = trainAt(plan, start + t);
      for (const f of cars) l = Math.min(l, Math.hypot(f.x - foot.x, f.z - foot.z));
    }
    return l;
  };
  for (let id = 1; id <= 40; id++) {
    for (const start of [700 + id * 90, 6000 + id * 130]) {
      const plan = new Plan(0, 28800, id, null);
      lay(w, plan);
      setNow(w, { gale: { id, t: 1 } });
      const halt = halting(w, plan, start + 1);
      const was = least(plan, id, start);
      all++;
      if (!halt) {
        if (was < 38) near++;
        continue;
      }
      held++;
      assert.ok(halt[0] > start + 5 && halt[1] > halt[0] + 2 * EASES);
      const now = least(new Plan(0, 28800, id, null, halt), id, start);
      assert.ok(now > was, `it is better off going on, with ${was} m to ${now}`);
      if (now < 38) near++;
    }
  }
  setNow(w, { gale: undefined });
  assert.ok(held > 8, `only ${held} of ${all} stopped it`);
  assert.ok(near <= all * 0.05, `${near} of ${all} still come near it`);
});

type Line = ReturnType<typeof railway>;
type Snow = ReturnType<typeof avalanche>;
function winter(seed: number, keep: 'crack' | 'strike' = 'crack') {
  let r = seed * 7919 + 1;
  const rnd = () => {
    r = (r + 0x6d2b79f5) | 0;
    let n = r;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 2 ** 32;
  };
  const m = bare(
    new Splashdown(
      {
        settings: {
          ...R.defaults(),
          fill: 0,
          twist: NONE,
          party: R.SOLO,
          sky: DAYS.findIndex(d => d.name === 'Fresh powder'),
        },
        players: () => [{ id: 1, name: 'P1', color: 0, connected: true }],
        music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
      } as never,
      rnd,
    ),
    keep,
  );
  let seq = 0;
  const go = (ticks: number) => {
    for (let i = 0; i < ticks; i++) {
      if (m.find(1)) m.find(1)!.outside = 0;
      m.input(1, { a: 'run', k: [K.pack(++seq, K.IDLE)] } as never);
      m.tick();
    }
  };
  while (!m.phase.is('play')) m.tick();
  go(10);
  const { land } = m as unknown as { land: World };
  return {
    m,
    go,
    land,
    me: m.find(1)!,
    line: m.parts.find(p => 'plan' in p) as Line,
    snow: m.parts.find(p => 'crack' in p) as Snow,
  };
}
/** The face whose snow comes down over the line, and which metres of that. */
const over = (() => {
  const w = island();
  let best = { face: -1, on: [] as number[] };
  hillOf(w).faces.forEach((_, face) => {
    const s = slideOf(w, { id: 9000 + face, face });
    const high = Float64Array.from(w.terrain.h);
    s.reach(STEPS);
    snows(w, s, s.after(STEPS)!, high);
    const covered: number[] = [];
    for (let q = 0; q < LENGTH; q++) {
      on(q, at);
      const c = Math.floor(at.z + w.d / 2) * w.w + Math.floor(at.x + w.w / 2);
      if (high[c] > at.y + 0.2 && w.terrain.h[c] < at.y + 1) covered.push(q);
    }
    if (covered.length > best.on.length) best = { face, on: covered };
  });
  return best;
})();

test('the train never goes into an avalanche that still runs, and ploughs what has set off the line', () => {
  assert.ok(over.on.length > 30, 'no snow gets to the line');
  const [low, high] = [Math.min(...over.on), Math.max(...over.on)];
  let waited = 0;
  let cleared = 0;
  // With the train on its way there, right before it, in the middle of it, and long gone.
  for (const [gap, near] of [
    [150, 2],
    [60, 2],
    [25, 2],
    [-45, 2],
    [600, 90],
  ]) {
    const { m, go, land, line, snow } = winter(3);
    const w = land;
    const now = newNow();
    let t = m.ticks;
    const front = (n: number) => {
      line.plan.at(n, now);
      return now.d > 0 ? wrap(low - now.s - NOSE) : wrap(now.s - TAIL - high);
    };
    while (
      t < m.ticks + 26000 &&
      !(Math.abs(wrap(front(t) - gap + LENGTH / 2) - LENGTH / 2) < near && Math.abs(now.v) > 3)
    )
      t += 6;
    assert.ok(t < m.ticks + 26000, `it is never ${gap} m off`);
    go(t - m.ticks);
    const inside = () => {
      line.plan.at(m.ticks, now);
      return over.on.some(q => wrap(q - now.s + TAIL) < NOSE + TAIL);
    };
    const was = inside();
    snow.crack(over.face);
    const start = m.ticks;
    let out = !was;
    for (let i = 0; i < LASTS + 2; i++) {
      go(1);
      const s = slideOf(w, { id: (m.view() as unknown as { slide: number[] }).slide[0], face: over.face });
      const still = s.after(stepAt(i));
      if (!inside()) {
        out = true;
        continue;
      }
      if (!out || !still || i > LASTS - 2) continue;
      // Only a dusting of it, if anything, gets as far as where it stands, and never enough to have anyone off their
      // feet.
      for (const f of trainAt(line.plan, m.ticks).cars) {
        const p = outOf(f, 0, 0, 0, { x: 0, y: 0, z: 0 });
        const d = sample(s, still, p.x, p.z);
        assert.ok(!d || d.deep < 0.4 || d.y > p.y + 4, `with ${gap} m to go it is in ${d?.deep} m of running snow`);
      }
    }
    if ((m.view() as unknown as { rails: number[] }).rails.length > 3) waited++;
    const deep = () =>
      over.on.filter(q => {
        on(q, at);
        return groundAt(w, at.x, at.z) > at.y + 0.15;
      }).length;
    const lies = deep();
    assert.ok(lies || was, 'nothing lies on the line');
    // Somebody's browser comes to the same ground.
    const own = Float64Array.from(w.terrain.h);
    const id = (m.view() as unknown as { slide: number[] }).slide[0];
    const s = slideOf(w, { id, face: over.face });
    snows(w, s, s.after(STEPS)!, own);
    const been = new Set<number>();
    for (let i = 0; i < 60 * 80; i++) {
      go(1);
      line.plan.at(m.ticks, now);
      for (const q of over.on) {
        if (wrap(q - now.s + TAIL) < NOSE + TAIL) been.add(q);
      }
    }
    for (const q of been) {
      on(q, at);
      assert.ok(groundAt(w, at.x, at.z) < at.y + 0.15, `snow lies on the line at ${q}, where the train has been`);
    }
    if (been.size === over.on.length) cleared++;
    ploughed(w, own, start + LASTS, m.ticks);
    assert.ok(
      own.every((h, c) => h === w.high![c]),
      'a browser has other ground than the match',
    );
  }
  assert.ok(waited >= 3, `it waited only ${waited} times`);
  assert.ok(cleared >= 2, `it cleared the line only ${cleared} times`);
});

test('whoever rides the train as the snow comes is swept off it or carried clear of it, and is whole either way', () => {
  const { m, go, me, line, snow } = winter(4);
  const body = me.body as Jumper;
  const now = newNow();
  const mid = over.on[over.on.length >> 1];
  let t = m.ticks;
  for (; ; t += 6) {
    line.plan.at(t, now);
    if (Math.abs(now.v) > 3 && Math.abs(now.s - mid) < 3) break;
    assert.ok(t < m.ticks + 28000);
  }
  go(t - m.ticks);
  const q = outOf(trainAt(line.plan, m.ticks).cars[3], 0.2, 1.2, 2.6, { x: 0, y: 0, z: 0 });
  delete body.aboard;
  delete body.air;
  Object.assign(body, { ...q, vx: 0, vy: 0, vz: 0, ground: true });
  go(3);
  assert.ok(body.train?.on, 'they aren\u2019t on it');
  snow.crack(over.face);
  for (let i = 0; i < LASTS + 60; i++) {
    go(1);
    assert.ok(me.alive && Number.isFinite(body.x + body.y + body.z));
    assert.ok(!(body.train?.on && body.snow), 'it is in the snow and on the train');
  }
});

test('a twister that comes right over the train has whoever rides it off it, and lets go of them whole', () => {
  const { m, go, me, line } = winter(5, 'strike');
  const w = m.world;
  const body = me.body as Jumper;
  const wind = m.parts.find(p => 'strike' in p) as ReturnType<typeof twister>;
  const foot = newFoot();
  const LEAD = 90;
  go(1200);
  // One that is over the line right where it will be by then, too soon for it to have stopped.
  const f = trainAt(line.plan, m.ticks + LEAD).cars[3];
  let id = 0;
  let skip = 0;
  for (let i = 1; i < 400 && !id; i++) {
    const tw = twisterOf(w, i);
    for (let t = LEAD; t < FAILS / TICK - 600; t += 30) {
      tw.at(t, foot);
      if (foot.down > 0.95 && Math.hypot(foot.x - f.x, foot.z - f.z) < 3) {
        id = i;
        skip = t - LEAD;
        break;
      }
    }
  }
  assert.ok(id, 'there is no such twister');
  const q = outOf(trainAt(line.plan, m.ticks).cars[3], 0.2, 1.2, 2.6, { x: 0, y: 0, z: 0 });
  delete body.aboard;
  delete body.air;
  Object.assign(body, { ...q, vx: 0, vy: 0, vz: 0, ground: true });
  go(3);
  assert.ok(body.train?.on, 'they aren\u2019t on it');
  wind.strike(id, skip);
  let up = 0;
  for (let i = 0; i < 1500; i++) {
    go(1);
    assert.ok(me.alive && Number.isFinite(body.x + body.y + body.z));
    if (whirling(body) && up++) assert.ok(!body.train?.on, 'it has them and so has the train');
  }
  assert.ok(up > 30, `it had them for ${up} ticks`);
  assert.ok(!whirling(body), 'it never lets go');
});
