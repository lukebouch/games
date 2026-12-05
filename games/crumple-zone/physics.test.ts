import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from './physics.ts';
import { arenas } from './arenas.ts';
import { PART, type Car } from './car.ts';
import { height, surface } from './ground.ts';
import { predict } from './predict.ts';
import type { Bale, Driven } from './rules.ts';
import { TICK } from '../../shared/protocol.ts';
import { car, pen, run, W } from './proving.ts';

const finite = (c: Car) => [c.x, c.y, c.z, c.vx, c.vy, c.vz, c.h, c.w, c.roll, c.pitch, c.engine, ...c.crush, ...c.parts].every(Number.isFinite);

test('a car pulls away hard, tops out near 22 m/s, and reverses at about 10', () => {
  const a = car(1, -190, 0, 0), long = pen({}, 200);
  run([a], 3, { 1: { dy: -1 } }, long);
  assert.ok(P.speedOf(a) > 13 && P.speedOf(a) < 18, `3 s: ${P.speedOf(a)}`);
  run([a], 7, { 1: { dy: -1 } }, long);
  assert.ok(P.speedOf(a) > 19 && P.speedOf(a) < 23, `top: ${P.speedOf(a)}`);
  const b = car(1, 0, 0, 0);
  run([b], 5, { 1: { dy: 1 } });
  assert.ok(P.speedOf(b) < -8.5 && P.speedOf(b) > -10.5, `reverse: ${P.speedOf(b)}`);
});
test('steering turns it the way asked, it leans out of the turn, and the handbrake swings the tail', () => {
  const a = car(1, 0, 0, 0, 10);
  run([a], 1.5, { 1: { dy: -0.4, dx: 1 } });
  assert.ok(a.h < -0.5 && a.roll < 0, `right turn: ${a.h} ${a.roll}`);
  const grip = car(1, 0, 0, 0, 14), slide = car(1, 0, 0, 0, 14);
  run([grip], 0.8, { 1: { dx: -1 } }); run([slide], 0.8, { 1: { dx: -1, hb: true } });
  assert.ok(slide.h > grip.h + 0.15, `handbrake turns tighter: ${slide.h} ${grip.h}`);
});
test('deep mud bogs a car down, and oil takes its grip', () => {
  const dry = car(1, -50, 0, 0), wet = car(1, -50, 0, 0);
  run([dry], 8, { 1: { dy: -1 } }, pen({}, 200)); run([wet], 8, { 1: { dy: -1 } }, pen({ mud: 1 }, 200));
  assert.ok(P.speedOf(wet) < 12 && P.speedOf(dry) > 18, `${P.speedOf(wet)} ${P.speedOf(dry)}`);
  const oily = pen({ oil: [{ x: 0, y: 0, rx: 30, ry: 30, a: 0, deep: 1 }] }), a = car(1, 0, 0, 0, 12), b = car(1, 0, 0, 0, 12);
  run([a], 1, { 1: { dx: 1 } }); run([b], 1, { 1: { dx: 1 } }, oily);
  assert.ok(Math.abs(b.h) < Math.abs(a.h) * 0.7, `oil turns less: ${b.h} ${a.h}`);
  assert.deepEqual(surface(oily, 0, 0), { mud: 0, oil: 1 });
});
test('a ramp throws a car into the air, and it comes down again', () => {
  const fair = arenas.find(a => a.ramps.length)!, r = fair.ramps[0], a = car(1, r.x - 16 * Math.cos(r.a), r.y - 16 * Math.sin(r.a), r.a);
  let air = 0, top = 0;
  for (let i = 0; i < 300; i++) { run([a], TICK, { 1: { dy: -1 } }, fair); if (a.air) air++; top = Math.max(top, a.z); }
  assert.ok(air > 20 && top > r.high, `${air} ticks, ${top} m`);
  assert.ok(!a.air && a.z < 0.01);
});
test('the bowl tips cars back toward the middle', () => {
  const bowl = arenas.find(a => a.bowl)!, a = car(1, 31, 0, Math.PI);
  assert.ok(height(bowl, 31, 0, 0) > height(bowl, 20, 0, 0));
  run([a], 3, {}, bowl);
  assert.ok(a.x < 29, `rolls down: ${a.x}`);
  const side = car(1, 31, 0, Math.PI / 2);
  run([side], 3, {}, bowl);
  assert.ok(side.x > 30.5, `side on, the tyres hold it: ${side.x}`);
});
test('off the crumbling edge a car falls, and is gone, blamed on whoever pushed it', () => {
  const crumble = arenas.find(a => a.crumble)!, a = car(1, 12, 0, 0, 8);
  a.last = 2; a.since = 1;
  const hits = run([a], 3, {}, crumble, [], 14);
  assert.ok(!a.on);
  assert.deepEqual(hits.filter(h => h.e === 'wreck'), [{ e: 'wreck', id: 1, by: 2, fell: true }]);
});
test('cars never pass through each other or the walls, even flat out', () => {
  const a = car(1, -5, 0, 0, 25), b = car(2, 5, 0, Math.PI, 25);
  run([a, b], 1);
  assert.ok(a.x < b.x, `${a.x} ${b.x}`);
  const c = car(1, 0, -5, Math.PI / 2, 25), d = car(2, 0, 0, 0);
  run([c, d], 0.6);
  assert.ok(c.y < d.y);
  for (const h of [0, 0.4, Math.PI / 2, 2.6]) { const e = car(1, 0, 0, h, 30); run([e], 4, { 1: { dy: -1 } }); assert.ok(Math.abs(e.x) < W && Math.abs(e.y) < W, `${h}: ${e.x} ${e.y}`); }
  for (const arena of arenas) {
    const all = arena.spawns.slice(0, 8).map((s, i) => { const c = P.newCar(i + 1, s); return c; });
    run(all, 8, Object.fromEntries(all.map((c, i) => [c.id, { dy: -1, dx: i % 3 - 1 }])), arena, arena.bales.map(([x, y]) => ({ x, y, vx: 0, vy: 0, h: 0 })), arena.crumble?.from ?? 0);
    for (const c of all) if (c.on && !arena.crumble) assert.ok(Math.abs(c.x) < arena.w / 2 && Math.abs(c.y) < arena.h / 2, `${arena.name} ${c.id}: ${c.x} ${c.y}`);
    assert.ok(all.every(finite), arena.name);
  }
});
test('cars spawned on top of each other come apart, and nothing is ever not a number', () => {
  const a = car(1, 0, 0, 0), b = car(2, 0, 0, 0), c = car(3, 0.2, 0.1, 1);
  const hits = run([a, b, c], 1);
  assert.ok([a, b, c].every(finite));
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 1.5);
  assert.ok(!hits.some(h => h.e === 'hurt'), 'coming apart hurts nobody');
});
test('bales roll away when hit, and soak most of it up', () => {
  const bales: Bale[] = [{ x: 4, y: 0, vx: 0, vy: 0, h: 0 }], a = car(1, 0, 0, 0, 10);
  const hits = run([a], 1, {}, pen(), bales);
  assert.ok(bales[0].x > 8 && hits.some(h => h.e === 'bale'));
  assert.ok(a.engine > 0.97);
});
test('it all comes out the same every time', () => {
  const go = () => { const all = arenas[0].spawns.slice(0, 6).map((s, i) => P.newCar(i + 1, s)), hits = run(all, 6, Object.fromEntries(all.map(c => [c.id, { dy: -1, dx: 0.2 }])), arenas[0]); return JSON.stringify([all, hits]); };
  assert.equal(go(), go());
});
test('a browser running ahead draws the same as the server, given the same controls', () => {
  const arena = arenas[3], rules = { damage: 1, edge: 0 }, server = arena.spawns.slice(0, 2).map((s, i) => ({ ...P.newCar(i + 1, s), k: P.IDLE }) as Driven);
  const me = predict(1, () => ({ arena, rules, bales: [] }));
  me.snap(server, 0, 0, true);
  const k = { dx: 0.3, dy: -1, hb: false, horn: false };
  for (let i = 0; i < 40; i++) { const sent = me.send(k); me.run(sent); P.step(arena, server, [], id => (id === 1 ? k : P.IDLE), rules, TICK); }
  assert.ok(Math.hypot(me.find(1)!.x - server[0].x, me.find(1)!.y - server[0].y) < 1e-9);
});
test('8 cars and 10 bales step in well under 0.3 ms', () => {
  const arena = arenas[3], all = arena.spawns.map((s, i) => P.newCar(i + 1, s)), bales = arena.bales.map(([x, y]) => ({ x, y, vx: 0, vy: 0, h: 0 }));
  const k = Object.fromEntries(all.map((c, i) => [c.id, { dy: -1, dx: (i % 3 - 1) * 0.5 }]));
  run(all, 2, k, arena, bales);
  const t = performance.now();
  run(all, 10, k, arena, bales);
  const each = (performance.now() - t) / 600;
  assert.ok(each < 0.3, `${each} ms`);
});
test('a wheel coming off makes the car pull that way, harder than a bent one', () => {
  const pull = (cond: number) => { const a = car(1, -40, 0, 0, 15); a.parts[PART.wheelFL] = cond; run([a], 2, { 1: { dy: -1 } }); return a.h; };
  const gone = pull(0), bent = pull(0.4), fine = pull(1);
  assert.ok(Math.abs(fine) < 0.01 && bent > 0.08 && gone > bent * 1.5, `${fine} ${bent} ${gone}`);
  const a = car(1, -40, 0, 0, 15); a.parts[PART.wheelRR] = 0;
  const hits = run([a], 1, { 1: { dy: -1 } });
  assert.ok(a.roll > 0.01 && a.pitch < 0, `sits down on that corner: ${a.roll} ${a.pitch}`);
  assert.ok(hits.some(h => h.e === 'scrape'), 'the hub throws sparks');
});
