import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { arenas } from './arenas.ts';
import type { Car } from './car.ts';
import { crumpleZone, REACH } from './match.ts';
import { predict } from './predict.ts';
import { lagged } from '../../kit/testing/lag.ts';
import { testMatch } from '../../kit/testing/match.ts';

const BOWL = 0, CRUMBLE = 1, FAIR = 3;
function setup(n: number, settings: Partial<G.Settings> = {}) {
  const t = testMatch(crumpleZone, n, { fill: 0, arena: BOWL, mode: G.POINTS, ...settings }), { m } = t;
  const at = (id: number) => m.seats.find(id)!, car = (id: number) => at(id).car!;
  /** Every event until now, as the view would have carried them. */
  const seen: G.Event[] = [];
  const run = (s: number) => { for (let i = 0; i < Math.round(s * 60) && !t.over; i++) { t.tick(); seen.push(...t.view().events); } };
  return { t, m, at, car, seen, run, go: () => t.until(m => m.phase.is('play')) };
}
/** Puts a car somewhere, still or moving the way it points. */
const place = (c: Car | undefined, x: number, y: number, h: number, v = 0) => Object.assign(c!, { x, y, h, vx: Math.cos(h) * v, vy: Math.sin(h) * v, w: 0 });
/** Car 1 drives into the side of car 2 at speed, on firm open ground in the bowl. */
function tbone(s: ReturnType<typeof setup>, a = 1, b = 2) {
  place(s.car(a), -9, -18, 0, 13); place(s.car(b), 0, -18, Math.PI / 2);
  for (let seq = 1; seq < 60; seq++) { s.t.input(a, { seq: s.at(a).inbox.ack + 1, dx: 0, dy: -1, hb: false, horn: false }); s.run(1 / 60); }
}

test('a match counts in, plays for its time, and says who won', () => {
  const { t, m, at, go } = setup(2, { minutes: 3 });
  assert.ok(go()); assert.ok(Math.abs(t.time - G.READY) < 0.1);
  at(2).dealt = 30;
  assert.ok(t.until(m => m.phase.is('over'), 181));
  t.run(0.5); assert.equal(t.music.playing()!.mode, 'smashEnd');
  t.run(G.OVER + 0.1);
  assert.equal(m.result, 'p2 wins!');
});
test('a match plays one of the songs, never the last one again, and its top layer comes in for the last stretch', () => {
  const { t, go } = setup(2, { minutes: 1 });
  assert.ok(go()); t.run(0.5);
  const song = t.music.playing()!;
  assert.equal(song.mode, 'smash'); assert.equal(t.view().hurry, false);
  assert.ok(t.until(m => m.phase.left <= 30));
  t.tick(); assert.equal(t.view().hurry, true); assert.equal(t.music.playing(), song);
  const next = testMatch(crumpleZone, 2, { fill: 0 }, { music: t.music });
  assert.notEqual(next.music.cues.at(-1)!.seed, song.seed);
});
test('nobody moves during the count-in', () => {
  const { t, car } = setup(1);
  const x = car(1).x;
  for (let seq = 1; seq < 100; seq++) { t.input(1, { seq, dx: 0, dy: -1, hb: false, horn: false }); t.tick(); }
  assert.equal(car(1).x, x);
});
test('headlines for ties, for nothing at all and for playing alone', () => {
  const end = (n: number, mode: number, ...dealt: number[]) => { const { t, m } = setup(n, { minutes: 3, mode }); dealt.forEach((d, i) => { m.seats.list[i].dealt = d; m.seats.list[i].held = d; }); t.run(200); return m.result; };
  assert.equal(end(2, G.POINTS, 4, 4), 'p1 and p2 tie!');
  assert.equal(end(2, G.POINTS), 'Nobody scored!');
  assert.equal(end(1, G.POINTS, 12), '12 points');
  assert.equal(end(1, G.CROWN, 9), '9 seconds wearing the crown');
  assert.equal(end(1, G.LAST), 'Survived with 100% engine');
});
test('Last car running: a wreck is out for good, is credited, stays as a hulk, and the last car standing wins', () => {
  const s = setup(3, { mode: G.LAST }), { m, car, at, seen, run, go } = s;
  go();
  Object.assign(car(2), { engine: 0, last: 1, since: 0 }); run(0.1);
  assert.deepEqual(seen.find(e => e.e === 'wreck'), { e: 'wreck', id: 2, by: 1, fell: false });
  assert.ok(at(2).out && at(1).wrecks === 1 && at(1).score === 1);
  assert.ok(car(2).on && car(2).wrecked > 0, 'the hulk stays in the arena');
  run(G.RESPAWN + 1);
  assert.equal(car(2).engine, 0, 'and never comes back');
  assert.ok(m.phase.is('play'));
  Object.assign(car(3), { engine: 0, last: 1, since: 0 }); run(0.1);
  assert.ok(m.phase.is('over'));
  run(G.OVER + 0.5);
  assert.equal(m.result, 'p1 is the last car running!');
  assert.deepEqual(m.standings().map(q => q.id), [1, 3, 2], 'by the order they went out');
});
test('Last car running: on time, survivors are ranked by engine left; someone joining late watches', () => {
  const { t, m, car, at, go } = setup(2, { mode: G.LAST, minutes: 3 });
  go();
  car(1).engine = 0.4; car(2).engine = 0.7;
  const p = t.join();
  assert.ok(at(p.id).out && at(p.id).car === null);
  assert.ok(!t.view().cars.some((c: G.Driven) => c.id === p.id));
  t.run(200);
  assert.equal(m.result, 'p2 is the last car running!');
});
test('a fall into the pit wrecks the car and is credited to whoever hit or pushed it', () => {
  for (const [last, near] of [[1, false], [0, true]] as const) {
    const s = setup(2, { arena: CRUMBLE, mode: G.LAST }), { car, at, seen, run, go } = s;
    go();
    place(car(2), 33, 0, 0);
    if (last) Object.assign(car(2), { last, since: 0 });
    place(car(1), near ? 29 : -20, near ? 0 : 0, Math.PI);
    run(2.5);
    const w = seen.find(e => e.e === 'wreck');
    assert.deepEqual(w, { e: 'wreck', id: 2, by: 1, fell: true });
    assert.ok(!car(2).on && at(2).out && at(1).wrecks === 1);
  }
});
test('the edge of The Crumble closes in over the match, and is 0 elsewhere', () => {
  const { t, m, go } = setup(1, { arena: CRUMBLE, minutes: 3 });
  const { from, to } = arenas[CRUMBLE].crumble!;
  assert.equal(t.view().edge, from);
  go(); t.run(20);
  assert.equal(m.edge, from, 'firm for the first 15%');
  t.run(90); assert.ok(m.edge < from && m.edge > to);
  t.run(60); assert.ok(Math.abs(m.edge - to) < 0.01);
  assert.ok(Math.abs(t.view().edge - to) < 0.01);
  const other = setup(1, { arena: FAIR }); other.go(); other.t.run(100);
  assert.equal(other.t.view().edge, 0);
});
test('Points: damage done scores, a wreck scores more, and the wrecked come back fresh', () => {
  const s = setup(2), { car, at, seen, run, go } = s;
  go();
  tbone(s);
  assert.ok(at(1).dealt > 5, `dealt ${at(1).dealt}`);
  assert.equal(at(1).score, Math.round(at(1).dealt));
  assert.ok(at(1).dealt > at(2).dealt * 2, 'the side takes far more than the nose');
  assert.ok(seen.some(e => e.e === 'crash' && e.a === 1 && e.b === 2 && e.tbone));
  assert.ok(!seen.some(e => (e as { e: string }).e === 'hurt'), 'browsers never hear of hurt');
  const before = at(1).score;
  Object.assign(car(2), { engine: 0, last: 1, since: 0 }); run(0.1);
  assert.equal(at(1).score, before + G.WRECK_POINTS);
  assert.ok(at(2).back > 0 && !at(2).out);
  run(G.RESPAWN + 0.2);
  assert.ok(seen.some(e => e.e === 'back' && e.id === 2));
  assert.ok(P.alive(car(2)) && car(2).engine === 1 && car(2).crush.every(c => c === 0));
});
test('Crown: picked up by driving through it, knocked away by a hit, dropped where its wearer is wrecked', () => {
  const s = setup(2, { mode: G.CROWN }), { m, car, at, seen, run, go } = s;
  go();
  assert.ok(m.crownAt);
  place(car(2), m.crownAt!.x + REACH / 2, m.crownAt!.y, 0); run(0.1);
  assert.equal(m.crown, 2);
  assert.ok(seen.some(e => e.e === 'crown' && e.id === 2 && e.from === 0));
  run(3); assert.ok(at(2).score >= 2);
  tbone(s);
  assert.equal(m.crown, 1, 'a hard enough hit takes it');
  assert.ok(seen.some(e => e.e === 'crown' && e.id === 1 && e.from === 2));
  place(car(1), 5, 10, 0);
  Object.assign(car(1), { engine: 0 }); run(0.1);
  assert.equal(m.crown, 0);
  assert.ok(Math.abs(m.crownAt!.x - car(1).x) < 1 && Math.abs(m.crownAt!.y - car(1).y) < 1);
  run(G.RESPAWN + 0.5);
  assert.ok(P.alive(car(1)));
});
test('the crown never starts on a post', () => {
  for (const arena of [CRUMBLE, FAIR]) {
    const { m } = setup(1, { mode: G.CROWN, arena });
    assert.ok(arenas[arena].posts.every(p => Math.hypot(p.x - m.crownAt!.x, p.y - m.crownAt!.y) > p.r + REACH));
  }
});
test('a horn is one event a press', () => {
  const { t, seen, run, go } = setup(1);
  go();
  for (let seq = 1; seq <= 30; seq++) { t.input(1, { seq, dx: 0, dy: 0, hb: false, horn: seq > 5 }); run(1 / 60); }
  assert.equal(seen.filter(e => e.e === 'horn').length, 1);
});
test('controls are brought within bounds, and rubbish is dropped', () => {
  const { t, at, go } = setup(1);
  go(); t.input(1, { seq: 1, dx: 99, dy: 'x', hb: 1, horn: true });
  t.tick(); assert.deepEqual(at(1).k, { dx: 1, dy: 0, hb: false, horn: true });
  for (const bad of [null, 7, 'x', [], {}, { seq: 'x' }]) t.input(1, bad);
  t.tick();
  assert.deepEqual(t.own(1), { ack: 1 });
});
test('robots fill the arena, and give up their seats to people', () => {
  const { t, m, go } = setup(1, { fill: 4, mode: G.LAST });
  assert.deepEqual([m.seats.list.length, m.seats.robots.length], [4, 3]);
  go(); t.run(30);
  assert.ok(m.seats.robots.some(r => r.car!.engine < 1), 'they get stuck in');
  const { id } = t.join();
  assert.deepEqual([m.seats.list.length, m.seats.robots.length], [4, 2]);
  assert.equal(m.seats.find(id)!.car!.id, id, 'the car changes hands too');
  t.remove(id);
  assert.deepEqual([m.seats.list.length, m.seats.robots.length], [4, 3]);
});
test('a robot drives for whoever drops out, until they are back', () => {
  const { t, car, go } = setup(2, { fill: 2 });
  go();
  const was = { ...car(1) };
  t.leave(1); t.run(8);
  assert.ok(Math.hypot(car(1).x - was.x, car(1).y - was.y) > 3);
  t.join(1); t.input(1, { seq: 1, dx: 0, dy: 0, hb: false, horn: false }); t.tick();
  assert.deepEqual(t.own(1), { ack: 1 });
});
test('a whole match of robots stays sane', () => {
  for (const arena of [0, 1, 2, 3]) {
    const t = testMatch(crumpleZone, 1, { fill: 8, arena, mode: G.POINTS, minutes: 3 });
    t.remove(1);
    t.run(60);
    for (const c of t.view().cars as G.Driven[]) assert.ok([c.x, c.y, c.z, c.h, c.engine, ...c.crush].every(Number.isFinite), arenas[arena].name);
  }
});
test('a browser running ahead agrees with the server in the end', () => {
  const { t, m, go } = setup(1, { arena: FAIR });
  go();
  let v: G.View = t.view();
  const me = predict(1, () => ({ arena: arenas[v.arena], rules: { damage: 1, edge: v.edge }, bales: v.bales }));
  let n = 0;
  const net = lagged(t, { 1: {
    view(view: G.View, own: G.Own) { v = view; me.snap(view.cars, view.time, own.ack, view.phase === 'play'); },
    tick() { const k = me.send({ dx: n < 90 ? 0.4 : 0, dy: n < 120 ? -1 : n < 200 ? 1 : 0, hb: n >= 200, horn: false }); n++; me.run(k); return k; },
  } }, { delay: 0.08, jitter: 0.02 });
  net.run(1.5);
  const real = m.seats.find(1)!.car!, apart = () => Math.hypot(me.find(1)!.x - real.x, me.find(1)!.y - real.y);
  assert.ok(apart() > 0.05, 'ahead of the server while moving');
  net.run(3);
  assert.ok(apart() < 0.01, `${apart()}`);
});
