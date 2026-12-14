import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from './course.ts';
import * as E from './edit.ts';
import * as G from './rules.ts';
import { steer } from './robot.ts';
import { peckingOrder } from './match.ts';
import { GRACE, MOST } from '../../kit/match/away.ts';
import { testMatch } from '../../kit/testing/match.ts';

function setup(n: number, change: Partial<G.Settings> = {}) {
  const t = testMatch(peckingOrder, n, { course: 0, ...change }), { m, input } = t;
  const run = (s: number) => t.tick(Math.ceil(s * 60 - 1e-6));
  const until = (phase: G.Phase, s = 200) => assert.ok(t.until(m => m.phase.is(phase), s), `${phase}, not ${m.phase.name}`);
  const p = (id: number) => m.players.find(id)!;
  /** Puts these over the line one after another. */
  const land = (...ids: number[]) => { for (const id of ids) { Object.assign(p(id).bird, { y: m.course.length - 0.01, z: 0, vy: 9, stun: 0, safe: 9, peckSafe: 9 }); t.tick(3); } };
  /** One lap, finishing in this order. */
  const lap = (...ids: number[]) => { until('race'); land(...ids); };
  const line = (y = 100, len = 12): [number, number][] => Array.from({ length: len }, (_, i) => [m.course.middle(y) - 4 + i * 0.6, y]);
  const place = (id: number, brush = 'mud', pts: unknown = line(), forLap = m.lap) => { run(0.2); input(id, { a: 'place', lap: forLap, brush, pts }); };
  return { ...t, run, until, land, lap, line, place, p };
}

test('points: last place never scores, and the last lap counts double', () => {
  for (let n = 1; n <= 8; n++) {
    const all = Array.from({ length: n }, (_, i) => G.points(i + 1, n, false));
    assert.equal(all[n - 1], 0); assert.deepEqual(all, [...all].sort((a, b) => b - a));
    assert.deepEqual(Array.from({ length: n }, (_, i) => G.points(i + 1, n, true)), all.map(v => v * 2));
  }
});
test('a match is so many laps, with last place editing between them, and the best total wins', () => {
  const { m, run, until, lap } = setup(3, { laps: 3 });
  lap(1, 2, 3); until('card');
  assert.deepEqual(m.players.list.map(p => p.score), [3, 1, 0]);
  assert.equal(m.editor, 3); until('edit');
  until('grid'); lap(2, 1, 3); until('edit');
  until('grid'); assert.equal(m.lap, 3);
  lap(3, 2, 1); until('over');
  assert.deepEqual(m.players.list.map(p => p.score), [4, 6, 6]);
  run(G.OVER + 0.1); assert.equal(m.result, 'p2 and p3 share the top perch!');
});
test('tied on points, whoever did worse in the latest lap is last', () => {
  const { m, until, lap } = setup(3);
  lap(1, 2, 3); until('edit'); until('grid');
  lap(3, 2, 1); until('card');
  assert.deepEqual(m.players.list.map(p => p.score), [3, 2, 3]);
  until('edit'); until('grid');
  lap(2, 1, 3); until('card');
  assert.deepEqual(m.players.list.map(p => p.score), [4, 5, 3]);
  // 4, 5, 3 → make 1 and 3 level, with 1 behind in this lap.
  m.players.list[2].score = 4; m.players.list[0].place = 3; m.players.list[2].place = 2;
  assert.equal(m.lastPlace()!.id, 1);
});
test('the editor is the bottom of the standings, not whoever lost one lap', () => {
  const { m, until, lap } = setup(3);
  lap(1, 2, 3); until('edit'); until('grid');
  lap(2, 3, 1); until('card');
  assert.equal(m.editor, 3);
});
test('once someone is down the rest get a short clock, and whoever misses it scores nothing', () => {
  const { m, until, lap, run, p, tick } = setup(3);
  lap(1); assert.ok(m.rush && m.phase.left <= G.RUSH);
  for (const id of [2, 3]) Object.assign(p(id).bird, { y: 20, best: 20 + id });
  for (let i = 0; i < 60 * 13 && m.phase.is('race'); i++) { for (const id of [2, 3]) p(id).bird.y = 20 + id; tick(); }
  assert.equal(m.phase.name, 'card');
  assert.deepEqual([p(2).gain, p(3).gain, p(2).time], [0, 0, null]);
  assert.ok(p(3).place < p(2).place);
  run(0); until('edit');
});
test('only the editor can draw, only while editing, and only as many strokes as allowed', () => {
  const { m, until, lap, place } = setup(3, { strokes: 2 });
  lap(1, 2, 3); until('card'); const n = m.course.strokes.length;
  place(3); assert.equal(m.course.strokes.length, n);
  until('edit'); place(1); place(2); assert.equal(m.course.strokes.length, n);
  place(3, 'mud', undefined, m.lap + 1); assert.equal(m.course.strokes.length, n);
  place(3, 'mud'); place(3, 'ice'); place(3, 'log'); assert.equal(m.course.strokes.length, n + 2); assert.equal(m.used, 2);
  assert.deepEqual(m.course.strokes.slice(-2).map(s => [s.kind, s.by, s.lap]), [['mud', 3, 2], ['ice', 3, 2]]);
});
test('bad input of any kind changes nothing and never throws', () => {
  const { m, until, lap, line, run, input, view } = setup(2);
  lap(1, 2); until('edit'); const before = JSON.stringify(m.course.strokes);
  const odd: unknown[] = [null, 0, 'x', [], {}, { a: 'place' }, { a: 'place', lap: 1, brush: 'hedge', pts: 'no' }, { a: 'place', lap: 1, brush: '__proto__', pts: line() }, { a: 'place', lap: 1, brush: 'mud', pts: [[{}, {}], [[], []]] },
    { a: 'draft', brush: 'mud', pts: [[1, NaN]], x: 0, y: 0 }, { a: 'draft', brush: 'mud', pts: Array(99).fill([1, 1]), x: 0, y: 0 }, { a: 'draft', brush: 'mud', pts: [], x: 0, y: '9' }, { a: 'run', seq: 'x', dx: 1e9 }, { a: 'undo', lap: 1 }, { a: 'done', lap: 1 }, { a: 'undo' }, { a: 'done' }];
  for (const d of odd) { run(0.2); for (const id of [1, 2, 99]) input(id, d); }
  assert.equal(JSON.stringify(m.course.strokes), before); assert.equal(m.phase.name, 'edit');
  JSON.stringify(view());
});
test('everyone sees a line as it is drawn, but never one that could not be', () => {
  const { m, until, lap, line, place, input, seen, view } = setup(2);
  lap(1, 2); until('edit');
  const draft = (pts: unknown, brush = 'hedge', x = 1) => { input(2, { a: 'draft', brush, pts, x, y: 40 }); return seen(1)[0].view.draft!; };
  for (const brush of E.BRUSHES) for (const n of [0, 1, 2, 9]) assert.deepEqual(draft(line(100, n), brush), { brush, pts: line(100, n), x: 1, y: 40 });
  const mid = m.course.middle(100), strokes = JSON.stringify(m.course.strokes);
  for (const far of [1e4, 1e9, 1e300, -1e300, Number.MAX_VALUE]) for (const bad of [[far, 100], [mid, far], [far, far]]) for (const brush of ['hedge', 'rake']) {
    draft(line());
    assert.deepEqual(draft([[mid, 100], bad], brush, far).pts, []);
    assert.ok(Math.abs(view().draft!.x) <= m.course.length);
    place(2, brush, [[mid, 100], bad]);
    assert.equal(JSON.stringify(m.course.strokes), strokes);
  }
  // Nor one longer than the brush can draw.
  const along = draft([[mid, 60], [mid, 160]]).pts;
  assert.ok(E.lengthOf(along) <= E.REACH.hedge + 1e-9);
});
test('a hedge that would close the hill is refused and costs nothing', () => {
  const { m, until, lap, place, view } = setup(2, { strokes: 3 });
  lap(1, 2); until('edit');
  const y = 165, x0 = m.course.middle(y) - m.course.half(y);
  const half = (from: number): [number, number][] => Array.from({ length: 16 }, (_, i) => [x0 + from + i * 0.6, y]);
  place(2, 'hedge', half(0)); place(2, 'hedge', half(8.8));
  assert.equal(m.used, 1); assert.ok(C.route(m.course).ok);
  assert.ok(view().events.some((e: G.GameEvent) => e.e === 'refused'));
});
test('undo takes back this edit\'s strokes and no one else\'s', () => {
  const { m, until, lap, place, run, input } = setup(2, { strokes: 3 });
  lap(1, 2); until('edit'); const n = m.course.strokes.length;
  place(2); place(2, 'rake'); run(0.1);
  input(2, { a: 'undo', lap: 1 }); assert.equal(m.course.strokes.length, n + 1);
  for (let i = 0; i < 5; i++) input(2, { a: 'undo', lap: 1 });
  assert.equal(m.course.strokes.length, n); assert.equal(m.used, 0);
});
test('an idle editor runs out of time and the farmer draws instead', () => {
  const { m, until, lap, run, view } = setup(3, { time: 15 });
  lap(1, 2, 3); until('edit'); const before = JSON.stringify(m.course.strokes);
  run(14.9); assert.equal(m.editor, 3);
  run(0.3); assert.equal(m.editor, 0); assert.notEqual(JSON.stringify(m.course.strokes), before);
  assert.ok(view().events.some((e: G.GameEvent) => e.e === 'drew' && e.by === 0));
  until('grid', 6); assert.ok(C.route(m.course).ok);
});
test('an editor who drops out gets a moment to come back, then the farmer takes over', () => {
  const { m, until, lap, run, leave, join, place, input } = setup(3);
  lap(1, 2, 3); until('edit');
  leave(3); run(3); join(3); run(1); assert.equal(m.editor, 3);
  place(3); assert.equal(m.used, 1);
  input(3, { a: 'undo', lap: 1 });
  leave(3); run(GRACE + 0.1); assert.equal(m.editor, 0);
  until('grid', 6);
});
test('an editor who leaves for good hands over at once, and one gone before editing is skipped', () => {
  const one = setup(3); one.lap(1, 2, 3); one.until('edit'); one.remove(3); one.tick(); assert.equal(one.m.editor, 0); one.until('grid', 6);
  const two = setup(3); two.lap(1, 2, 3); two.until('card'); two.remove(3); two.until('edit'); assert.equal(two.m.editor, 2);
  const three = setup(2); three.lap(1, 2); three.until('card'); three.leave(1); three.leave(2); three.until('edit'); three.until('grid', 12);
});
test('an editor who drops while the results are up keeps their turn, for what is left of their grace', () => {
  const dropped = (left: number, n = 3) => { const t = setup(n); t.lap(...[1, 2, 3].slice(0, n)); t.until('card'); t.run(t.m.phase.left - left); t.leave(n); t.until('edit'); return t; };
  for (const n of [3, 1]) {
    const { m, view, run, join, place, input, until } = dropped(2, n); assert.equal(view().editor, n);
    run(GRACE - 2.2); join(n); run(1); assert.equal(m.editor, n);
    place(n); assert.equal(m.used, 1);
    input(n, { a: 'done', lap: 1 }); until('grid', 4); assert.equal(m.editor, n);
  }
  const late = dropped(4); assert.equal(late.m.editor, 3);
  late.run(0.8); assert.equal(late.m.editor, 3); late.run(0.4); assert.equal(late.m.editor, 0);
  assert.ok(late.view().events.some((e: G.GameEvent) => e.e === 'drew' && e.by === 0));
  late.until('grid', 6);
  const gone = dropped(2); gone.remove(3); gone.tick(); assert.equal(gone.m.editor, 0);
});
test('last place offline as the lap ends keeps the edit if they are back in time, and is passed over if not', () => {
  const ended = () => { const t = setup(3); t.until('race'); t.leave(3); t.land(1, 2, 3); t.until('card'); return t; };
  const a = ended(); assert.equal(a.m.editor, 3); a.run(1); a.join(3); a.until('edit'); assert.equal(a.m.editor, 3); a.place(3); assert.equal(a.m.used, 1);
  const b = ended(); b.until('edit'); assert.equal(b.m.editor, 2);
  const c = ended(); c.remove(3); c.until('edit'); assert.equal(c.m.editor, 2);
});
test('an editor who is out of grace as editing begins is passed over', () => {
  const a = setup(3); a.lap(1, 2, 3); a.until('card'); a.leave(3); a.run(a.m.phase.left - 0.1); a.m.phase.left = 1; a.until('edit'); assert.equal(a.m.editor, 2);
  // Out of it from the race, however lately they dropped again.
  const b = setup(3); b.until('race'); b.m.phase.left = 60;
  for (let i = 0; i < MOST; i++) { b.leave(3); b.run(1); b.join(3); b.run(0.1); }
  b.land(1, 2, 3); b.until('card'); assert.equal(b.m.editor, 3);
  b.run(b.m.phase.left - 1); b.leave(3); b.until('edit'); assert.equal(b.m.editor, 2);
});
test('leaving mid-race does not hold everyone up, and coming back gives the chicken back', () => {
  const { m, until, land, leave, join, run, p, view, tick } = setup(3);
  until('race'); run(1); leave(2); assert.ok(p(2).bird.ghost);
  const y = p(2).bird.y; run(1); assert.ok(p(2).bird.y > y);
  join(2); assert.ok(!p(2).bird.ghost && p(2).bird.life === 'run'); assert.ok(view().strokes);
  leave(2); land(1, 3); tick(); assert.equal(m.phase.name, 'race');
  run(GRACE + 0.1); assert.equal(m.phase.name, 'card');
  assert.equal(p(2).gain, 0);
});
test('removing players at any moment never breaks the match', () => {
  for (const phase of ['grid', 'race', 'card', 'edit'] as const) for (const who of [1, 2, 3]) {
    const { m, until, lap, remove, run, view, tick } = setup(3, { laps: 3 });
    if (phase === 'card' || phase === 'edit') lap(1, 2, 3);
    until(phase); remove(who); run(1); JSON.stringify(view());
    for (let i = 0; i < 60 * 500 && !m.result; i++) tick();
    assert.ok(m.result, `${phase} ${who}`);
  }
});
test('late joiners wait for the next lap, start level with last place, and are not handed the pencil', () => {
  const { m, until, lap, land, p, view, join } = setup(3);
  lap(1, 2, 3); until('edit'); until('race');
  join(9, 7);
  assert.equal(p(9).bird.life, 'out'); assert.equal(p(9).score, 0);
  land(1, 2, 3); until('card'); assert.equal(m.editor, 3);
  assert.ok(view().strokes);
  until('edit'); until('grid'); assert.equal(p(9).bird.life, 'run');
});
test('nobody starts inside anybody, and the bottom of the standings starts a little ahead', () => {
  const { m, until, lap } = setup(8);
  lap(1, 2, 3, 4, 5, 6, 7, 8); until('edit'); until('grid');
  for (const a of m.players.list) for (const b of m.players.list) if (a !== b) assert.ok(Math.hypot(a.bird.x - b.bird.x, a.bird.y - b.bird.y) > 1);
  const by = m.standings(); assert.ok(by[7].bird.y > by[0].bird.y); assert.ok(by[7].bird.y <= C.START);
});
test('the hill is sent only when it changes or someone needs it', () => {
  const { run, until, lap, place, join, leave, view } = setup(2);
  assert.ok(view().strokes); run(0.1); assert.ok(!view().strokes);
  lap(1, 2); until('edit'); view(); place(2); assert.ok(view().strokes); assert.ok(!view().strokes);
  leave(1); join(1); assert.ok(view().strokes);
});
test('alone, the player edits their own hill and the result is their best lap', () => {
  const { m, until, lap, place, run, input } = setup(1, { laps: 3 });
  lap(1); until('edit'); assert.equal(m.editor, 1); place(1); assert.equal(m.used, 1);
  input(1, { a: 'done', lap: 1 }); until('grid', 4);
  lap(1); until('edit'); until('grid'); lap(1); until('over'); run(G.OVER + 0.1);
  assert.match(m.result!, /^Best lap [\d.]+ sec$/);
});
test('eight simulated players play a whole match on every course, editing as they go', () => {
  for (const course of [0, 1, 2, 3]) {
    const { m, input, view, tick } = setup(8, { course, laps: 3, strokes: 3, time: 15 });
    let seq = 0;
    while (!m.result && m.time < 400) {
      seq++;
      if (m.phase.is('race')) for (const p of m.players.list) input(p.id, { a: 'run', seq, ...steer(m.course, m.route, p.bird, 0.4 + p.id * 0.07), ...(seq % 90 < 12 && p.id === seq % 8 ? { dx: 1 } : {}) });
      if (m.phase.is('edit') && seq % 30 === 0) { const y = 30 + (seq * 37) % 230; input(m.editor, { a: 'place', lap: m.lap, brush: ['hedge', 'mud', 'log', 'gale', 'ice'][(seq / 30) % 5], pts: Array.from({ length: 14 }, (_, i) => [m.course.middle(y) - 4 + i * 0.6, y]) }); }
      tick();
      if (seq % 2) assert.ok(JSON.stringify(view()).length < 60_000);
    }
    assert.ok(m.result);
    assert.ok(m.players.list.every(p => p.best !== null), `${course}`);
  }
});
test('a flap inside a burst still flaps', () => {
  const { until, p, input, tick } = setup(1);
  until('race');
  for (let seq = 1; seq <= 25; seq++) input(1, { a: 'run', seq, dx: 0, dy: 0, f: seq === 3 });
  let flaps = 0;
  for (let i = 0; i < 25; i++) { tick(); flaps += +p(1).control.f; }
  assert.equal(flaps, 1);
});
test('a lap with nobody connected stops where it is until they are back or gone for good', () => {
  const { m, tick, join, leave, remove, until, run, p } = setup(1);
  until('race'); run(2); const { t } = m, { left } = m.phase, { y } = p(1).bird;
  leave(1); tick(); assert.equal(m.phase.name, 'race'); run(14);
  assert.deepEqual([m.t, m.phase.left, p(1).bird.y], [t, left, y]);
  join(1); run(1); assert.ok(m.phase.is('race') && m.t > t && m.phase.left < left);
  leave(1); run(1); remove(1); tick(); assert.equal(m.phase.name, 'card');
});
test('a lap waits for whoever drops again, but not for those gone for good', () => {
  const a = setup(2); a.until('race'); a.leave(2); a.land(1); a.run(GRACE - 1); a.join(2); a.run(0.1);
  Object.assign(a.p(2).bird, { y: 20, best: 20 }); a.leave(2); a.run(GRACE - 1); assert.equal(a.m.phase.name, 'race');
  a.remove(2); a.tick(); assert.equal(a.m.phase.name, 'card');
});
test('dropping again and again holds nobody up for long', () => {
  const { m, tick, join, leave, until, land, p } = setup(2);
  until('race'); land(1); m.phase.left = 60;
  let off = 0;
  for (let i = 0; i < 60 * 60 && m.phase.is('race'); i++) { if (i % 30 === 0) join(2); else if (i % 30 === 1) leave(2); if (i % 30) off++; p(2).bird.y = 20; tick(); }
  assert.ok(off / 60 > MOST - 0.5 && off / 60 < MOST + 2, `${off / 60}`);
});
test('back on the grid, or before a lap nobody was there for has started, they run it', () => {
  for (const n of [1, 2]) for (const left of [2.5, 0.1, -3]) {
    const { m, until, lap, run, leave, join, p, tick } = setup(n);
    lap(...[1, 2].slice(0, n)); until('edit'); for (let id = 1; id <= n; id++) leave(id);
    run(GRACE + 0.1); until('grid'); assert.equal(p(1).bird.life, 'out');
    run(G.GRID - left); join(1);
    assert.deepEqual([p(1).bird.life, p(1).bird.ghost, p(1).bird.y], ['run', false, C.START]);
    if (left > 0) assert.ok(m.phase.is('grid'));
    until('race'); run(1); assert.ok(m.phase.is('race') && p(1).bird.y > C.START);
    if (n > 1) { join(2); tick(); assert.equal(p(2).bird.life, 'out'); }
  }
});
test('a lap is lined up for those who may yet be back, whoever else comes, but not for those who took too long', () => {
  for (const when of ['edit', 'grid'] as const) for (const other of [false, true]) {
    const { m, until, lap, run, leave, join, p } = setup(3);
    lap(1, 2, 3); until('edit'); until('grid'); lap(1, 2, 3); until(when);
    if (when === 'edit') { m.phase.left = 0.5; m.editor = 1; assert.ok(m.phase.is('edit')); (m as any).ended = true; } else m.phase.left = 1;
    leave(2); until('grid'); if (other) join(9);
    assert.deepEqual([p(2).bird.life, p(2).bird.ghost], ['run', true]);
    m.phase.left = Math.min(m.phase.left, 2); until('race'); run(0.5); join(2); run(0.5);
    assert.ok(m.phase.is('race')); assert.deepEqual([p(2).bird.life, p(2).bird.ghost], ['run', false]);
  }
  const late = setup(2); late.lap(1, 2); late.until('card'); late.leave(2); late.until('race'); late.run(1); late.join(2); late.run(0.1);
  assert.equal(late.p(2).bird.life, 'out'); late.land(1); assert.equal(late.m.phase.name, 'card');
});
test('back on a new connection, even before the old one is seen to drop, controls are counted afresh from 1', () => {
  const { until, input, tick, run, own, join, p } = setup(2);
  until('race');
  for (let seq = 1; seq <= 40; seq++) { input(1, { a: 'run', seq, dx: 0, dy: 1, f: false }); tick(); }
  assert.ok(own(1).ack > 30);
  join(1); assert.equal(own(1).ack, 0);
  input(1, { a: 'run', seq: 1, dx: 1, dy: 1, f: false }); run(0.1);
  assert.equal(p(1).control.dx, 1); assert.equal(own(1).ack, 1);
});
