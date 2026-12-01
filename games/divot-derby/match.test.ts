import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as P from './physics.ts';
import type { Part } from './level.ts';
import { levels } from './levels/index.ts';
import { divotDerby } from './match.ts';
import { GRACE, MOST } from '../../kit/match/away.ts';
import { testMatch } from '../../kit/testing/match.ts';

function setup(n: number, change: Partial<G.Settings> = {}) {
  const t = testMatch(divotDerby, n, change), { m, people, input } = t;
  const run = (s: number) => t.tick(Math.ceil(s * 60 - 1e-6));
  const until = (phase: G.Phase) => { t.until(() => m.phase.is(phase), 400); assert.equal(m.phase.name, phase); };
  const [a, b, c] = m.players.list;
  const hit = (p: typeof a, angle: number, power: number) => input(p.id, { a: 'shot', hole: m.hole, strokes: p.strokes, angle, power });
  /** Drops a ball beside the cup and taps it in. */
  const sink = (p: typeof a) => { const [x, y] = m.course.level.cup; Object.assign(p.ball, { x: x - 0.8, y, moving: false, ghost: true }); hit(p, 0, 0.18); run(1); assert.equal(p.life, 'in'); };
  until('play');
  return { ...t, people, run, until, hit, sink, a, b, c };
}

test('courses have the holes asked for, without repeats', () => {
  const holes = (course: number, order = 0) => G.holesFor({ ...G.defaults(), course, order });
  assert.deepEqual(holes(3), [0, 1, 2]);
  assert.deepEqual(holes(G.SINGLE + 4), [4]);
  assert.equal(new Set(holes(0, 1)).size, levels.length);
  assert.equal(new Set(holes(6, 1)).size, 6);
});

test('a shot counts once, only at rest, and only with sane numbers', () => {
  const { m, run, hit, input, a } = setup(2);
  for (const bad of [null, 5, {}, { a: 'shot' }, { a: 'taunt', n: 99 }, { a: 'taunt', n: '__proto__' }, { a: 'shot', hole: 0, strokes: 0, angle: NaN, power: 1 }, { a: 'shot', hole: 0, strokes: 0, angle: 0, power: '1' }, { a: 'shot', hole: 1, strokes: 0, angle: 0, power: 1 }]) input(a.id, bad);
  assert.equal(a.strokes, 0);
  hit(a, Math.PI, 99);
  assert.ok(Math.hypot(a.ball.vx, a.ball.vy) <= P.MAX_SPEED + 1e-9);
  input(a.id, { a: 'shot', hole: 0, strokes: 0, angle: 0, power: 1 });
  hit(a, 0, 1);
  assert.equal(a.strokes, 1);
  run(12);
  assert.ok(!a.ball.moving);
});

test('nobody can be knocked off the tee, but later balls collide', () => {
  const { m, run, hit, a, b } = setup(2);
  hit(a, 0, 0.3); run(4);
  assert.deepEqual([b.ball.x, b.ball.y], [...m.course.level.tee]);
  hit(b, 0, 0.2); run(4);
  const was = a.ball.x;
  hit(b, 0, 0.7); run(0.8);
  assert.ok(a.ball.x > was + 0.5);
  assert.ok(b.ball.x < a.ball.x);
});
test('bumping can be turned off', () => {
  const { run, hit, a, b } = setup(2, { knocks: 0 });
  hit(a, 0, 0.3); run(4); const was = a.ball.x;
  hit(b, 0, 0.7); run(1);
  assert.equal(a.ball.x, was);
});

test('water costs a stroke and puts the ball back where it was hit from', () => {
  const { m, run, hit, a } = setup(1, { course: G.SINGLE + levels.findIndex(l => l.name === 'Moat Point') });
  Object.assign(a.ball, { x: 7.5, y: 2 }); hit(a, 0, 0.5); run(0.6);
  assert.deepEqual([a.ball.x, a.ball.y, a.ball.moving], [7.5, 2, false]);
  assert.equal(a.strokes, 2);
  assert.ok(m.view().events.some(e => e.e === 'splash'));
});

test('strokes add up over the holes and the lowest total wins', () => {
  const { m, tick, until, sink, a, b } = setup(2, { course: 3 });
  for (let h = 0; h < 3; h++) {
    sink(a);
    b.strokes = 3; sink(b);
    until(h < 2 ? 'card' : 'over');
    assert.equal(a.scores.length, h + 1);
    if (h < 2) until('play');
  }
  assert.deepEqual([m.totalOf(a), m.totalOf(b)], [3, 12]);
  tick(400);
  assert.equal(m.result, 'p1 wins!');
});
test('playing for speed scores the finishing place, and ties are shared', () => {
  const { m, tick, until, sink, a, b, c } = setup(3, { course: 3, scoring: 1 });
  b.strokes = 5; sink(b); sink(a); c.life = 'failed'; until('card');
  assert.deepEqual([a.scores, b.scores, c.scores], [[2], [1], [3]]);
  until('play'); sink(a); sink(b); sink(c); until('card');
  until('play'); c.life = 'failed'; a.life = 'failed'; b.life = 'failed'; until('over');
  tick(400);
  assert.equal(m.result, 'p1 and p2 tie!');
});

test('the stroke limit ends a hole, and time running out does too', () => {
  const { run, until, hit, a, b } = setup(2, { limit: 6, time: 45 });
  a.strokes = 5; hit(a, 0, 0.1); run(3);
  assert.equal(a.life, 'failed');
  until('card');
  assert.deepEqual([a.scores, b.scores], [[7], [7]]);
});
test('the last one left gets a short clock, and leaving does not hold everyone up', () => {
  const { m, people, run, sink, a } = setup(3);
  sink(a); assert.equal(m.rush, false);
  people[2].connected = false; run(GRACE - 0.1); assert.equal(m.rush, false); run(0.2);
  assert.ok(m.rush && m.phase.left <= G.RUSH);
  people[1].connected = false; run(GRACE); assert.equal(m.phase.name, 'play'); run(1.5);
  assert.equal(m.phase.name, 'card');
});
test('someone who arrives late plays on, and pays the worst score for holes they missed', () => {
  const { m, people, until, sink, a, b } = setup(2);
  sink(a); b.strokes = 4; sink(b); until('card');
  people.push({ id: 9, name: 'late', color: 5, connected: true }); m.join(9, 5);
  const late = m.players.list[2];
  assert.equal(late.life, 'out'); assert.equal(m.totalOf(late), 5);
  until('play'); assert.equal(late.life, 'play');
  sink(late); assert.equal(late.strokes, 1);
  m.remove(b.id); m.tick();
  assert.ok(Number.isFinite(m.totalOf(late)));
});
test('goodies: one effect for one shot, and gone until it comes back', () => {
  const hole = levels.findIndex(l => l.parts?.some(p => p.kind === 'goody')), { m, run, hit, a, b } = setup(2, { course: G.SINGLE + hole });
  const i = m.course.parts.findIndex(p => p.kind === 'goody'), part = m.course.parts[i] as Extract<Part, { kind: 'goody' }>;
  Object.assign(a.ball, { x: part.at[0] - 0.8, y: part.at[1], ghost: false }); hit(a, 0, 0.2); run(0.5);
  assert.ok(m.view().taken.includes(i));
  assert.ok(a.perk || b.dizzy);
  a.perk = 'big'; run(3); hit(a, 0, 0.2);
  assert.equal(a.perk, null); assert.ok(a.ball.mass > 1);
  run(4); assert.equal(a.ball.mass, 1);
  run(G.GOODY_BACK); assert.ok(!m.view().taken.includes(i));
});
test('a hole with nobody connected stops where it is until they are back or gone for good', () => {
  const { m, tick, run, hit, join, leave, remove, a } = setup(1, { course: 3 });
  hit(a, 0, 0.5); run(0.2); const { t } = m, { left } = m.phase, { x } = a.ball;
  leave(1); run(14);
  assert.deepEqual([m.phase.name, m.t, m.phase.left, a.ball.x], ['play', t, left, x]);
  join(1); tick(); assert.ok(m.phase.left < left && a.ball.x !== x && a.life === 'play');
  leave(1); run(1); remove(1); run(1.3); assert.equal(m.phase.name, 'card');
});
test('a hole waits a while for whoever drops, and again if they were back, but not once they are gone for good', () => {
  const s = setup(2); s.sink(s.a); s.leave(2); s.run(GRACE - 0.2); s.join(2); s.run(0.1); s.leave(2); s.run(GRACE - 0.2);
  assert.ok(s.m.phase.is('play') && s.b.life === 'play'); s.run(1.6); assert.equal(s.m.phase.name, 'card');
  const r = setup(2); r.sink(r.a); r.leave(2); r.remove(2); r.run(1.3); assert.equal(r.m.phase.name, 'card');
});
test('a clock shortened because others dropped out is given back when one returns, but not if they are gone for good', () => {
  const s = setup(3); s.sink(s.a); const { left } = s.m.phase;
  s.leave(3); s.run(GRACE + 2); assert.ok(s.m.rush && s.m.phase.left <= G.RUSH);
  s.join(3); s.tick(); assert.ok(!s.m.rush && Math.abs(s.m.phase.left - (left - GRACE - 2)) < 0.1);
  s.leave(3); s.remove(3); s.tick(); assert.ok(s.m.rush);
  s.join(); s.run(0.1); assert.ok(s.m.rush && s.m.phase.left <= G.RUSH);
});
test('dropping again and again holds nobody up for long', () => {
  const { m, tick, join, leave, sink, a } = setup(2);
  sink(a); m.phase.left = 60;
  let off = 0;
  for (let i = 0; i < 60 * 60 && m.phase.is('play'); i++) { if (i % 30 === 0) join(2); else if (i % 30 === 1) leave(2); if (i % 30) off++; tick(); }
  assert.ok(off / 60 > MOST - 0.5 && off / 60 < MOST + 2, `${off / 60}`);
});
