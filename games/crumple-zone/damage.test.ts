import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as P from './physics.ts';
import { BINS, MOST_CRUSH, PART, PARTS, type Car } from './car.ts';
import { impact, noseCrush } from './damage.ts';
import { car, pen, run } from './proving.ts';

const lost = (c: Car) => (1 - c.engine) * 100;
/** Car 1 drives into car 2's left side at `v`, square on. */
const tbone = (v: number, b = car(2, 0, 0, 0)) => { const a = car(1, 0, -7, Math.PI / 2, v); b.x = 0; b.y = 0; b.vx = b.vy = b.w = 0; b.h = 0; const hits = run([a, b], 0.5); return { a, b, hits }; };

test('a T-bone wrecks the one hit far more than the one hitting, and two or three of them finish a car', () => {
  const { a, b, hits } = tbone(12);
  assert.ok(lost(b) > 30 && lost(b) < 50, `victim: ${lost(b)}`);
  assert.ok(lost(a) < lost(b) / 4, `attacker: ${lost(a)}`);
  const crash = hits.find(h => h.e === 'crash')!;
  assert.deepEqual(crash.e === 'crash' && [crash.a, crash.b, crash.za, crash.zb, crash.tbone], [1, 2, 'front', 'side', true]);
  // Each car's share is told apart, so the one hitting hears what they did.
  assert.ok(crash.e === 'crash' && crash.db > crash.da * 4 && crash.n === crash.db, `dealt ${crash.e === 'crash' && crash.db}, took ${crash.e === 'crash' && crash.da}`);
  // Its doors are where it was hit, and caved in.
  assert.ok(b.parts[PART.doorFR] < 0.8 || b.parts[PART.doorRR] < 0.8);
  let n = 1;
  while (b.engine > 0 && n < 6) { b.engine > 0 && tbone(12, b); n++; }
  assert.ok(n >= 2 && n <= 3, `${n} T-bones`);
});
test('head-on at 12 m/s closing hurts both about the same, and not much; the radiator takes it', () => {
  const a = car(1, -6, 0, 0, 6), b = car(2, 6, 0, Math.PI, 6);
  run([a, b], 1);
  assert.ok(Math.abs(lost(a) - lost(b)) < 2 && lost(a) > 2 && lost(a) < 12, `${lost(a)} ${lost(b)}`);
  assert.ok(a.radiator < 0.95);
});
test('reversing into someone\'s side costs the reverser little', () => {
  const a = car(1, 0, -6, -Math.PI / 2, -8), b = car(2, 0, 0, 0);
  const hits = run([a, b], 1, { 1: { dy: 1 } });
  assert.ok(lost(a) < 6.5 && lost(b) > lost(a) * 2.5, `${lost(a)} ${lost(b)}`);
  assert.ok(hits.some(h => h.e === 'crash' && h.a === 1 && h.za === 'rear' && !h.tbone));
});
test('15 m/s into a concrete wall folds the nose back half a metre or so', () => {
  const a = car(1, 50, 0, 0, 15);
  const hits = run([a], 1);
  assert.ok(noseCrush(a) > 0.38 && noseCrush(a) < 0.65, `${noseCrush(a)}`);
  assert.ok(a.crush[0] > a.crush[6] + 0.3, 'the nose, not the doors');
  assert.ok(lost(a) > 5 && lost(a) < 30, `${lost(a)}`);
  assert.ok(hits.some(h => h.e === 'crash' && h.b === 0 && h.zb === null));
});
test('tyre walls soak up more than concrete', () => {
  const tyres = pen({ walls: [{ kind: 'tyres', points: [[-60, -60], [60, -60], [60, 60], [-60, 60]], loop: true }] });
  const a = car(1, 50, 0, 0, 15), b = car(1, 50, 0, 0, 15);
  run([a], 1); run([b], 1, {}, tyres);
  assert.ok(lost(b) < lost(a) * 0.75 && noseCrush(b) < noseCrush(a));
});
test('pushing at low speed for three seconds does nothing at all', () => {
  const a = car(1, 0, 0, 0), b = car(2, 4.95, 0, 0);
  const hits = run([a, b], 3, { 1: { dy: -1 } });
  assert.ok(b.x > 8, 'it pushed');
  assert.deepEqual([a.engine, b.engine, Math.max(...a.crush, ...b.crush)], [1, 1, 0]);
  assert.ok(!hits.some(h => h.e === 'hurt' || h.e === 'crash'));
});
test('crush never goes past what the metal allows, however often it is hit', () => {
  const c = P.newCar(1, { x: 0, y: 0, h: 0 });
  for (let i = 0; i < 40; i++) impact(c, 2.4, (i % 5 - 2) * 0.3, 120, i % 2 === 0, 1);
  for (let i = 0; i < 40; i++) impact(c, 0, -1, 90, true, 1);
  c.crush.forEach((d, i) => assert.ok(d <= MOST_CRUSH(i) + 1e-12, `bin ${i}: ${d}`));
  assert.ok(c.crush[0] > MOST_CRUSH(0) * 0.85, 'gets close to it');
  assert.equal(c.engine, 0);
});
test('crush is smooth round the body, deepest where it was hit, and narrower for a corner than for a flat wall', () => {
  const wide = P.newCar(1, { x: 0, y: 0, h: 0 }), narrow = P.newCar(1, { x: 0, y: 0, h: 0 });
  impact(wide, 0, 1, 30, false, 1); impact(narrow, 0, 1, 30, true, 1);
  const side = BINS / 4, spread = (c: Car) => c.crush.filter(d => d > c.crush[side] * 0.3).length;
  assert.ok(wide.crush[side] === Math.max(...wide.crush) && spread(wide) > spread(narrow));
  assert.ok(narrow.crush[side] > wide.crush[side], 'a post goes in deeper');
  for (let i = 0; i < BINS; i++) assert.ok(Math.abs(wide.crush[i] - wide.crush[(i + 1) % BINS]) < 0.12);
});
test('once the nose has folded up, front hits reach the engine', () => {
  const fresh = P.newCar(1, { x: 0, y: 0, h: 0 }), folded = P.newCar(1, { x: 0, y: 0, h: 0 });
  folded.crush = folded.crush.map((_, i) => (i <= 2 || i >= BINS - 2 ? 0.8 : 0));
  assert.ok(impact(folded, 2.4, 0, 40, false, 1).n > impact(fresh, 2.4, 0, 40, false, 1).n * 3);
});
test('parts come off as debris, flung from the car, and glass goes once', () => {
  const b = car(2, 0, 0, 0);
  const seen: P.Hit[] = [];
  for (let i = 0; i < 3; i++) seen.push(...tbone(13, b).hits);
  const parts = seen.filter(h => h.e === 'part' && h.id === 2), glass = seen.filter(h => h.e === 'glass' && h.id === 2);
  assert.ok(parts.length > 0, 'something came off');
  for (const p of parts) if (p.e === 'part') { assert.equal(b.parts[p.part], 0); assert.ok(p.vz > 0 && Math.hypot(p.x - b.x, p.y - b.y) < 4); }
  assert.equal(new Set(glass.map(g => g.e === 'glass' && g.part)).size, glass.length);
  assert.ok(glass.some(g => g.e === 'glass' && PARTS[g.part].startsWith('glass')));
});
test('a car with a boiling radiator cooks slowly, but not to death', () => {
  const a = car(1, 0, 0, 0);
  a.radiator = 0.1;
  run([a], 10);
  assert.ok(a.engine < 0.95 && a.engine > 0.85, `${a.engine}`);
  a.engine = 0.2; run([a], 60);
  assert.ok(a.engine >= 0.05 - 1e-9 && a.engine < 0.06 && a.wrecked === 0);
});
test('a dying engine misfires; a dead one coasts to a stop, is wrecked once, and stays a hulk that can be pushed', () => {
  const a = car(1, 0, 0, 0);
  a.engine = 0.1;
  const powers = Array.from({ length: 120 }, () => { run([a], 1 / 60, { 1: { dy: -1 } }); return P.powerOf(a); });
  assert.ok(Math.min(...powers) < 0.05 && Math.max(...powers) > 0.3, 'stutters');
  const b = car(1, -40, 0, 0, 15);
  b.engine = 0;
  b.last = 2; b.since = 0;
  const hits = run([b], 6, { 1: { dy: -1 } });
  assert.ok(Math.abs(P.speedOf(b)) < 0.05 && b.wrecked > 5);
  assert.deepEqual(hits.filter(h => h.e === 'wreck'), [{ e: 'wreck', id: 1, by: 2, fell: false }]);
  const d = car(3, b.x - 5.5, b.y, 0, 0), x = b.x;
  run([d, b], 2, { 3: { dy: -1 } });
  assert.ok(b.x > x + 1, 'pushed');
});
test('a hard landing bends wheels and dents the roof', () => {
  const a = car(1, 0, 0, 0, 5);
  a.z = 6; a.air = true;
  const hits = run([a], 2);
  assert.ok(hits.some(h => h.e === 'land' && h.n > 9));
  assert.ok(a.parts[PART.wheelFL] < 0.9 && a.roof > 0);
});
test('the damage setting scales every hit', () => {
  const at = (damage: number) => { const a = car(1, 0, -7, Math.PI / 2, 12), b = car(2, 0, 0, 0); for (let i = 0; i < 30; i++) P.step(pen(), [a, b], [], () => P.IDLE, { damage, edge: 0 }, 1 / 60); return lost(b); };
  assert.ok(at(0.6) < at(1) && at(1) < at(1.6));
});
test('whoever hit you last is remembered, for blame', () => {
  const { a, b } = tbone(10);
  assert.deepEqual([a.last, b.last], [2, 1]);
  assert.ok(b.since < 0.5);
});
