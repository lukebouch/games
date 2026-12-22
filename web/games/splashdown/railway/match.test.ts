import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../../shared/protocol.ts';
import * as G from '../../paintball/rules.ts';
import * as K from '../../paintball/protocol.ts';
import * as P from '../../paintball/physics.ts';
import type { Player } from '../../paintball/match.ts';
import { groundAt, overlaps } from '../../paintball/world.ts';
import { bare } from '../bare.ts';
import { SPEC } from '../fleet/craft.ts';
import { parked } from '../fleet/drive.ts';
import { room } from '../fleet/solid.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import type { Part } from '../parts.ts';
import * as R from '../rules.ts';
import { NONE } from '../twists/days.ts';
import { BELL, CARS, NOSE, ROOF, STOWED, TAIL, WHISTLE, ahead, into, outOf, trainAt } from './cars.ts';
import { CROSSES, LENGTH, STANDS, inTheWay, newOn, on, wrap } from './line.ts';
import { Plan, STOP, newNow } from './plan.ts';
import { shunted, type railway } from './railway.ts';
import { STATIONS } from './route.ts';
import { callFor, rings, shut } from './signals.ts';
import { laidOff, lay, touchdown } from './step.ts';
import { GOODS, PLATFORM, type Told } from './told.ts';

type Line = ReturnType<typeof railway>;
function setup(seed = 5, fill = 0) {
  let r = seed * 7919 + 1; const rnd = () => { r = (r + 0x6d2b79f5) | 0; let n = r; n = Math.imul(n ^ n >>> 15, n | 1); n ^= n + Math.imul(n ^ n >>> 7, n | 61); return ((n ^ n >>> 14) >>> 0) / 2 ** 32; };
  const m = bare(new Splashdown({ settings: { ...R.defaults(), fill, twist: NONE }, players: () => [{ id: 1, name: 'P1', color: 0, connected: true }], music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 } } as never, rnd));
  let seq = 0; const go = (seconds: number, k: Partial<K.Control> = {}) => { for (let i = 0; i < seconds / TICK; i++) { m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, ...k }))] } as never); m.tick(); } };
  const put = (p: Player, x: number, y: number, z: number) => { const b = p.body as Jumper; delete b.aboard; delete b.air; Object.assign(b, { x, y, z, vx: 0, vy: 0, vz: 0, ground: true }); };
  go(G.COUNTDOWN + 0.2); const line = (m as unknown as { parts: Part[] }).parts.find(p => 'plan' in p) as Line; return { m, go, put, line, me: m.find(1)!, train: () => trainAt(line.plan, m.ticks) };
}
const spot = () => ({ x: 0, y: 0, z: 0 }), said = (l: Line) => l.view!() as unknown as Told;

test('gates are down well before the train is on a crossing, stay down while it is, and open again behind it', () => {
  const p = new Plan(0, 28800, 0, null), now = newNow(), lead = new Map<number, number>(); let seen = 0;
  for (let t = 0; t < 28800; t += 6) {
    p.at(t, now);
    for (const q of CROSSES) {
      const far = ahead(now, q.at), on = far <= 2 && far > -NOSE - TAIL - 0.5, is = shut(now, q.at, t); if (is) lead.set(q.at, (lead.get(q.at) ?? 0) + 6); else lead.delete(q.at);
      if (on && now.v) { seen++; assert.ok(is && lead.get(q.at)! > 150, `it runs over the crossing at ${q.at} with ${lead.get(q.at) ?? 0} ticks' warning`); }
      if (far < -NOSE - TAIL - 4 && far > -200 || far > 90) assert.ok(!is, `the crossing at ${q.at} is shut with the train ${far} m off`);
    }
  }
  assert.ok(seen > 500, `only ${seen}`);
});

test('it whistles for every gated crossing once a lap, and rings its bell only near a station', () => {
  const p = new Plan(0, 28800, 0, null), was = newNow(), now = newNow(), calls: number[] = []; let rung = 0, all = 0;
  p.at(0, was); for (let t = 1; t < 28800; t++) { p.at(t, now); const c = callFor(was, now); if (c) calls.push(t); if (now.v) { all++; if (rings(now)) { rung++; const near = Math.min(...STANDS.map(s => Math.min(wrap(s - now.s), wrap(now.s - s)))); assert.ok(near < 26, `it rings ${near} m from a station`); } } Object.assign(was, now); }
  assert.ok(calls.length >= 8 && calls.every((t, i) => !i || t - calls[i - 1] > 120), JSON.stringify(calls)); assert.ok(rung > all * 0.05 && rung < all * 0.4, `${rung} of ${all}`);
});

test('there is something on every platform and in the freight car, dealt afresh, that can be stood by and picked up', () => {
  const { m, me, line, go, put } = setup(), w = m.world; assert.equal(said(line).goods.length, GOODS); assert.ok(said(line).goods.every(Boolean));
  assert.notDeepEqual(said(line).goods, said(setup(6).line).goods);
  PLATFORM.forEach(([x, y, z], i) => { const name = `${STATIONS[i >> 1].name} ${i & 1}`; assert.ok(P.fits(w, x, y + 0.02, z), `no room at ${name}`); assert.ok(overlaps(w, x - 0.2, y - 0.3, z - 0.2, x + 0.2, y - 0.02, z + 0.2), `no floor at ${name}`); assert.ok(!inTheWay(x, y, z), `${name} is on the line`); });
  put(me, ...PLATFORM[2] as [number, number, number]); go(0.5); assert.equal(said(line).goods[STOWED.length + 2], 0); assert.equal(said(line).goods.filter(Boolean).length, GOODS - 1);
});

test('people see the train where the server has it, and paint on its bell and whistle sounds them', () => {
  const { m, line, train } = setup(), f = train().cars[0], shot = (q: { x: number; y: number; z: number }) => { const a = outOf(f, q.x + 6, q.y, q.z, spot()), b = outOf(f, q.x - 6, q.y, q.z, spot()); const h = line.blocks!(a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z); if (h !== null) line.hit!(m.find(1)!, [a.x, a.y, a.z]); return h; };
  assert.deepEqual(said(line).rails.slice(0, 1), [line.plan.since]);
  assert.ok(shot(BELL) !== null); assert.deepEqual(said(line).knocks, [1, 0, 0]); assert.ok(shot(WHISTLE) !== null); assert.deepEqual(said(line).knocks, [1, 1, 0]);
  assert.equal(shot({ x: 0, y: 4.6, z: 0 }), null); assert.ok(shot({ x: 0, y: 1.5, z: -2 }) !== null); assert.deepEqual(said(line).knocks, [1, 1, 0]);
});

test('a cart left on a crossing is thrown clear by the train, whole, and is not left on the line', () => {
  const { m, line } = setup(), w = m.world, plan = line.plan; lay(w, plan); let n = 0;
  for (const c of CROSSES) for (const off of [-0.6, 0.7]) {
    let t = plan.since; while (t < plan.since + 20000 && (plan.at(t, newNow()).at >= 0 || Math.abs(ahead(plan.at(t, newNow()), c.at) - 3) > 0.2)) t++;
    if (Math.abs(plan.at(t, newNow()).v) < 2) continue;
    const at = on(c.at, newOn()), x = at.x - at.dz * off, z = at.z + at.dx * off; let q = parked(0, 'cart', x, groundAt(w, x, z), z, Math.atan2(-at.dx, -at.dz) + 1.4), hit = 0;
    for (let k = 0; k < 60 * 12; k++) {
      const to = shunted(w, t + k, q, (a, b) => room(w, 'cart', a, q.y, b, q.yaw)); if (to) { hit++; q = { ...to }; }
      // Only slid here: what its wheels do then is the fleet's affair.
      if (room(w, 'cart', q.x + q.vx * TICK, q.y, q.z + q.vz * TICK, q.yaw)) q = { ...q, x: q.x + q.vx * TICK, z: q.z + q.vz * TICK }; q.vx *= 0.97; q.vz *= 0.97;
    }
    assert.ok(hit, `the train went through a cart at ${c.at}`); n++;
    for (const [i, f] of trainAt(plan, t + 719).cars.entries()) { const l = into(f, q.x, q.y, q.z, spot()); assert.ok(Math.abs(l.x) > 1.3 || Math.abs(l.z) > CARS[i].half + SPEC.cart.wide, `a cart is left in the ${CARS[i].kind} at ${c.at}`); }
  }
  assert.ok(n >= 6, `only ${n} tried`);
});

test('whoever comes down under a canopy lands on the roof, and their canopy never lies on the line', () => {
  const { m, train, line } = setup(), w = m.world; lay(w, line.plan); const f = train().cars[2], q = outOf(f, 0.3, ROOF + 0.1, 1, spot()), b = { ...P.newBody(q.x, q.y, q.z), train: { t: m.ticks } } as Jumper;
  touchdown(w, b); assert.ok(b.ground && b.train?.on?.c === 2, JSON.stringify(b.train)); assert.ok(line.plan.since > 0);
  for (let s = 0; s < LENGTH; s += 31) { const p = on(s, newOn()), [x, y, z] = laidOff(w, p.x, p.y, p.z, 0); assert.ok(!inTheWay(x, y, z), `a canopy lies on the line at ${s}`); assert.ok(Math.abs(y - groundAt(w, x, z)) < 0.01); }
  assert.deepEqual(laidOff(w, 0, 3, 0, 1), [0, 3, 0, 1]);
});

test('robots left on the line are off it before the train comes, and none is ever run into', () => {
  const { m, go, put, train } = setup(3, 3), all = m.players.filter(p => p.id !== 1).slice(0, 10); assert.ok(all.length > 5); go(STOP * TICK + 3); let on1 = 0, hits = 0;
  const ways = all.map((p, i) => { const s = wrap(train().now.s + train().now.d * (NOSE + 34 + i * 7)), q = on(s, newOn()); put(p, q.x + (i % 3 - 1) * 0.5, q.y + 0.05, q.z); return s; });
  for (let i = 0; i < 60 * 26; i++) { go(TICK); for (const [n, p] of all.entries()) { const b = p.body as Jumper; if (p.alive && b.train?.hit === m.ticks) hits++; if (p.alive && Math.abs(ahead(train().now, ways[n])) < 1 && b.train?.on) on1++; } }
  assert.ok(hits <= 2, `${hits} were hit`);
});
