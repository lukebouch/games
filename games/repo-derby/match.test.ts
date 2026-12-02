import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as P from './physics.ts';
import { repoDerby } from './match.ts';
import { tracks } from './tracks/index.ts';
import { TICK, allowed } from '../../shared/protocol.ts';
import { Room } from '../../shared/server/room.ts';
import { listen } from '../../shared/client/views.ts';
import { isRobot } from '../../kit/robots.ts';
import { GRACE, MOST } from '../../kit/match/away.ts';
import { testMatch } from '../../kit/testing/match.ts';

function setup(n: number, change: Partial<G.Settings> = {}) {
  const t = testMatch(repoDerby, n, { track: 0, bots: 0, ...change }), { m } = t;
  const p = (id: number) => m.players.find(id)!;
  const go = () => { t.run(G.GRID + 0.1); assert.equal(m.phase.name, 'race'); };
  const give = (id: number) => { Object.assign(m.world.wreck, { by: id, grip: 0, rope: P.ROPE }); const b = p(id).truck; Object.assign(m.world.wreck, { x: b.x - Math.cos(b.a) * 6, y: b.y - Math.sin(b.a) * 6, vx: 0, vy: 0, s: b.s }); };
  return { ...t, go, p, give };
}

test('nobody moves until the countdown ends', () => {
  const { p, run, go, input } = setup(2), x = p(1).truck.x;
  input(1, { a: 'drive', seq: 1, dx: 0, dy: -1, f: false, j: false });
  run(2); assert.equal(p(1).truck.x, x);
  go();
});
test('everyone starts on the road, behind the line, apart, and facing the wreck', () => {
  for (let n = 1; n <= 8; n++) for (let track = 0; track < tracks.length; track++) {
    const { m } = setup(n, { track });
    m.players.list.forEach(({ truck: b }, i) => {
      assert.ok(Math.abs(b.off) < m.track.half - 1 && m.track.gap(b.s, 0) < -2);
      for (const o of m.players.list.slice(0, i)) assert.ok(Math.hypot(b.x - o.truck.x, b.y - o.truck.y) > 2.4);
    });
  }
});
test('robots fill the seats asked for, without sharing a color, name or id with anyone', () => {
  for (let n = 1; n <= 8; n++) for (const bots of G.SETTINGS.bots.options.map(o => o[0])) {
    const { m } = setup(n, { bots });
    assert.equal(m.players.list.length, Math.max(n, bots));
    for (const k of ['id', 'color'] as const) assert.equal(new Set(m.players.list.map(p => p[k])).size, m.players.list.length);
    assert.equal(new Set(m.players.robots.map(p => p.name)).size, m.players.robots.length);
    assert.equal(m.players.robots.length, m.players.list.filter(p => p.bot).length); assert.ok(m.players.robots.every(p => isRobot(p.id)));
  }
});
test('a robot gives up its seat, and its color, to a newcomer', () => {
  const { m, go, give, join, p } = setup(1, { bots: 4 });
  go();
  const bot = m.players.robots[0];
  give(bot.id); join(9, bot.color);
  assert.equal(m.players.list.length, 4); assert.ok(!m.players.list.includes(bot));
  assert.equal(m.world.wreck.by, 0, 'it leaves the wreck behind'); assert.ok(p(9).truck.on);
});
test('robots with nobody to make room for stay put', () => {
  const { m, go, join } = setup(3, { bots: 8 });
  go(); join(9, 7);
  assert.equal(m.players.list.length, 8); assert.equal(new Set(m.players.list.map(p => p.color)).size, 8);
});
test('first to haul enough laps wins', () => {
  const { m, go, give, p, run, input } = setup(2, { laps: 2 });
  go(); give(2);
  p(2).truck.laps = 1; p(2).truck.tow = m.track.length - 0.2; p(2).truck.vx = Math.cos(p(2).truck.a) * 20; p(2).truck.vy = Math.sin(p(2).truck.a) * 20;
  input(2, { a: 'drive', seq: 1, dx: 0, dy: -1, f: false, j: false });
  run(0.3);
  assert.equal(p(2).truck.laps, 2); assert.equal(m.phase.name, 'over'); assert.equal(m.result, null);
  run(G.OVER + 0.1); assert.equal(m.result, 'p2 gets the wreck!');
});
test('when time runs out, whoever is hauling may finish, until they lose it or take too long', () => {
  const start = () => { const s = setup(2, { time: 3 }); s.go(); s.give(1); s.run(2); s.give(1); s.m.phase.left = 0.01; s.run(0.1); return s; };
  const held = start(); assert.equal(held.m.phase.name, 'race'); assert.ok(held.m.last);
  held.run(G.LAST_HAUL + 0.1); assert.equal(held.m.phase.name, 'over');
  const lost = start(); lost.m.world.wreck.by = 0; lost.run(0.05); assert.equal(lost.m.phase.name, 'over');
  const robbed = start(); robbed.give(2); robbed.run(0.05); assert.equal(robbed.m.phase.name, 'over');
  const loose = setup(2); loose.go(); loose.m.phase.left = 0.01; loose.run(0.1); assert.equal(loose.m.phase.name, 'over', 'nobody was hauling');
});
test('standings go by laps, then progress kept, then everything hauled; only a dead heat is a tie', () => {
  const { m, p, go, run } = setup(3);
  go();
  Object.assign(p(1).truck, { laps: 1, tow: 100, hauled: 900 }); Object.assign(p(2).truck, { laps: 1, tow: 100, hauled: 950 }); Object.assign(p(3).truck, { laps: 0, tow: 400, hauled: 2000 });
  assert.deepEqual(m.standings().map(q => q.id), [2, 1, 3]);
  p(1).truck.hauled = 950; m.phase.left = 0.01; run(G.OVER + 0.2);
  assert.equal(m.result, 'p1 and p2 split the scrap!');
});
test('alone without robots, it is a time trial', () => {
  const { m, p, go, run } = setup(1);
  go(); m.world.t = 83; p(1).truck.laps = 2; run(G.OVER + 0.2);
  assert.equal(m.result, '2 laps in 1:23');
});
test('leaving drops the wreck, and coming back puts you where you were, unable to touch anyone for a moment', () => {
  const { m, p, go, give, leave, run, join, remove } = setup(3);
  go(); run(1); give(1); p(1).truck.tow = m.track.length * 0.6; leave(1);
  assert.equal(m.world.wreck.by, 0); assert.equal(p(1).truck.on, false); assert.equal(p(1).truck.tow, m.track.length * 0.5);
  const at = p(1).truck.s;
  join(1);
  assert.ok(p(1).truck.on && p(1).truck.ghost > 1); assert.ok(Math.abs(m.track.gap(p(1).truck.s, at)) < 0.1);
  assert.equal(p(1).truck.tow, m.track.length * 0.5); assert.equal(m.world.wreck.by, 0);
  p(1).truck.laps = 1; leave(1); join(1); assert.equal(p(1).truck.laps, 1);
  leave(1); remove(1); assert.equal(m.players.list.length, 2); assert.equal(m.world.trucks.length, 2);
});
test('a refresh moves nobody up the track, and leaves them stopped on the road', () => {
  for (let track = 0; track < tracks.length; track++) for (const side of [-1, 0, 1]) {
    const { m, p, go, run, leave, join } = setup(2, { track }), b = p(1).truck;
    go(); P.putTruck(m.track, b, m.world.wreck.s - 306, side * (m.track.half + 2));
    Object.assign(b, { vx: 20, vy: 5, w: 1, cool: P.ROBBED, held: true });
    const { s, laps, tow, hauled } = b;
    leave(1); run(1); join(1);
    assert.ok(Math.abs(m.track.gap(b.s, s)) < 0.1, `${m.track.gap(b.s, s)}m`); assert.ok(Math.abs(b.off) < m.track.half); assert.equal(Math.sign(b.off), side);
    assert.ok(P.speed(b) === 0 && b.w === 0); assert.deepEqual([b.ghost, b.cool, b.held], [2, P.ROBBED, false], 'and no sooner able to fire');
    assert.deepEqual([b.laps, b.tow, b.hauled], [laps, tow, hauled]);
  }
});
test('refreshing over and over while hauling gets nobody any of a lap', () => {
  const { m, p, go, run, give, leave, join } = setup(2), q = m.track.length / P.QUARTERS;
  go(); P.putTruck(m.track, p(1).truck, 100, 0); give(1); p(1).truck.tow = q * 2 - 1;
  for (let i = 0; i < 5; i++) { leave(1); run(0.2); join(1); run(0.2); assert.deepEqual([p(1).truck.laps, p(1).truck.tow, m.world.wreck.by], [0, q, 0]); give(1); }
});
test('anyone new to the race, or away since before it, starts behind the wreck', () => {
  const { m, people, p, go, join, leave } = setup(1), behind = (id: number) => assert.ok(Math.abs(m.track.gap(m.world.wreck.s, p(id).truck.s) - 60) < 2);
  people.push({ id: 9, name: 'p9', color: 5, connected: false }); m.players.add(9, 5);
  go(); P.put(m.track, m.world.wreck, 300, 0);
  join(9); behind(9);
  join(8); behind(8);
  // Where they have been since is theirs to come back to.
  P.putTruck(m.track, p(8).truck, 50, 0); leave(8); leave(8); join(8); assert.ok(Math.abs(m.track.gap(p(8).truck.s, 50)) < 0.1);
});
function lastHaul(n: number, change: Partial<G.Settings> = {}) {
  const s = setup(n, change);
  s.go(); s.p(1).truck.tow = s.m.track.length * 0.3; s.give(1); s.m.phase.left = 0.01; s.tick();
  const drive = (seq: number) => s.input(1, { a: 'drive', seq, dx: 0, dy: -1, f: false, j: false });
  assert.ok(s.m.last && s.m.phase.is('race'));
  return { ...s, b: s.p(1).truck, drive };
}
test('whoever drops on the last haul has a while to come back and go on with it', () => {
  const { m, b, run, tick, leave, join, drive, view } = lastHaul(2);
  Object.assign(b, { ghost: 0, cool: 3, safe: 0 }); const { left } = m.phase, { x } = b, { tow } = b;
  leave(1); run(GRACE - 0.2);
  assert.ok(m.phase.is('race') && b.on && m.world.wreck.by === 1); assert.ok(Math.abs(m.phase.left - (left - GRACE + 0.2)) < 0.1);
  assert.ok(Math.abs(b.x - x) < 0.5 && Math.abs(b.tow - tow) < 0.5); assert.equal(view().trucks[0].dy, 0);
  const { cool } = b; b.x += 2;
  const at = { ...b }; join(1); assert.deepEqual({ ...b }, at, 'as they left it, and no safer'); assert.ok(cool < 3);
  drive(1); run(0.5); assert.ok(P.speed(b) > 1 && m.world.wreck.by === 1);
  b.tow = m.track.length - 0.01; run(0.1); assert.equal(b.laps, 1); assert.ok(m.phase.is('over')); tick();
});
test('a last haul ends once its hauler has been gone too long, or is gone for good', () => {
  const late = lastHaul(2), q = late.m.track.length / P.QUARTERS;
  late.leave(1); late.run(GRACE + 0.1);
  assert.ok(late.m.phase.is('over') && !late.b.on); assert.deepEqual([late.b.tow, late.m.world.wreck.by], [q, 0]);
  const gone = lastHaul(2); gone.leave(1); gone.run(1); gone.remove(1); gone.tick(); assert.ok(gone.m.phase.is('over'));
  // Leaving on purpose is a drop and a removal, before the next tick.
  const quit = lastHaul(2); quit.remove(1); quit.tick(); assert.ok(quit.m.phase.is('over'));
});
test('dropping on the last haul takes nobody any further than letting go of everything', () => {
  for (let track = 0; track < tracks.length; track++) {
    const [tow, hauled] = [true, false].map(drop => {
      const { m, b, run, leave, p, give } = lastHaul(2, { track });
      P.putTruck(m.track, p(2).truck, 300, 0); P.putTruck(m.track, b, 100, 0); give(1); Object.assign(b, { vx: Math.cos(b.a) * 20, vy: Math.sin(b.a) * 20 });
      if (drop) leave(1);
      run(GRACE - 0.2); assert.ok(m.phase.is('race') && m.world.wreck.by === 1);
      return [b.tow, b.hauled];
    });
    assert.deepEqual(tow, hauled);
  }
});
test('a hauler who has dropped can be robbed, or lose the wreck, as ever', () => {
  const robbed = lastHaul(2), { m, p, b } = robbed;
  robbed.leave(1); m.world.wreck.grip = 0; P.putTruck(m.track, p(2).truck, m.world.wreck.s - 6, 0); robbed.run(0.2);
  robbed.input(2, { a: 'drive', seq: 1, dx: 0, dy: 0, f: true, j: false }); robbed.run(P.FLIGHT + P.TUG + 0.3);
  assert.deepEqual([m.phase.name, m.world.wreck.by, p(2).steals], ['over', 2, 1]); assert.ok(b.cool === P.ROBBED && b.on);
  robbed.join(1); assert.equal(b.cool, P.ROBBED);
  const loose = lastHaul(2); loose.leave(1); loose.run(1); P.unhook(loose.m.track, loose.m.world, loose.m.rules); loose.tick(); assert.ok(loose.m.phase.is('over'));
});
test('dropping again and again holds a last haul up no longer', () => {
  const { m, tick, join, leave } = lastHaul(2);
  let off = 0;
  for (let i = 0; i < 60 * 25 && m.phase.is('race'); i++) { if (i % 30 === 0) join(1); else if (i % 30 === 1) leave(1); if (i % 30) off++; tick(); }
  assert.ok(m.phase.is('over') && Math.abs(off / 60 - MOST) < 0.1, `${off / 60}`);
});
test('a last haul with nobody connected stops where it is until someone is back or they are gone for good', () => {
  for (const bots of [0, 4]) {
    const { m, b, run, tick, leave, join, remove, drive } = lastHaul(1, { bots });
    const { left } = m.phase, { t } = m.world, at = m.players.list.map(p => p.truck.x);
    leave(1); run(14);
    assert.deepEqual([m.phase.name, m.phase.left, m.world.t, m.players.list.map(p => p.truck.x)], ['race', left, t, at]);
    join(1); drive(1); tick(); assert.ok(m.phase.is('race') && m.phase.left < left && m.world.wreck.by === 1 && b.on);
    leave(1); run(1); remove(1); tick(); assert.ok(m.phase.is('over'));
  }
});
test('a time trial goes on from its last haul, and its time leaves out the wait', () => {
  const { m, b, run, leave, join, drive } = lastHaul(1, { laps: 1 });
  m.world.t = 83; leave(1); run(14); join(1); drive(1); b.tow = m.track.length - 0.01; run(0.1);
  assert.ok(m.phase.is('over')); run(G.OVER + 0.1); assert.equal(m.result, '1 lap in 1:23');
});
test('only the hauler is waited for, and only on the last haul', () => {
  const s = lastHaul(3); s.leave(2); assert.ok(!s.p(2).truck.on); s.run(GRACE + 1); assert.ok(s.m.phase.is('race') && s.b.on);
  const early = setup(2); early.go(); early.give(1); early.leave(1); assert.ok(!early.p(1).truck.on && !early.m.world.wreck.by);
  const alone = setup(1); alone.go(); const { left } = alone.m.phase; alone.leave(1); alone.run(1); assert.ok(alone.m.phase.left < left - 0.9);
});
test('a wreck nobody goes for is moved somewhere fair', () => {
  const { m, run, go, p } = setup(2);
  go(); P.put(m.track, m.world.wreck, 300, 0); m.world.wreck.loose = 0;
  run(P.LOOSE + 0.5);
  assert.ok(Math.abs(m.track.gap(m.world.wreck.s, 300)) > 5);
  for (const q of [1, 2]) { const d = m.track.wrap(m.world.wreck.s - p(q).truck.s); assert.ok(d >= 44 && d < 110, `${d}`); }
  run(2); assert.ok(Math.abs(m.world.wreck.z - m.track.height(m.world.wreck.s)) < 0.1, 'it lands');
  // Someone bearing down on it stops that.
  P.put(m.track, m.world.wreck, 300, 0); P.putTruck(m.track, p(1).truck, 270, 0); m.world.wreck.loose = P.LOOSE - 0.1; run(0.5);
  assert.ok(Math.abs(m.track.gap(m.world.wreck.s, 300)) < 1);
});
test('garbage is ignored', () => {
  const { go, run, p, input } = setup(2);
  go();
  for (const d of [null, 5, 'x', [], {}, { a: 'drive' }, { a: 'drive', seq: 'x' }, { a: 'drive', seq: 1e300 }, { a: 'drive', seq: 1, dx: NaN, dy: {}, f: 1, j: 'y' }, { a: 'drive', seq: 2, dx: 1e9, dy: -Infinity }, { a: '__proto__' }]) { input(1, d); input(77, d); }
  run(1);
  assert.ok([p(1).truck.x, p(1).truck.y, p(1).truck.a].every(Number.isFinite)); assert.ok(P.speed(p(1).truck) < 1);
});
test('views are small, and events go out once', () => {
  const { go, run, view } = setup(1, { bots: 8 });
  go(); run(20);
  const v = view(); assert.ok(JSON.stringify({ ...v, events: [] }).length < 6500, `${JSON.stringify(v).length}`);
  assert.deepEqual(view().events, []);
});
test('every setting plays through to a result', () => {
  for (const [key, s] of Object.entries(G.SETTINGS)) for (const [v] of s.options) {
    const { m, run } = setup(1, { bots: 3, [key]: v });
    assert.ok(allowed(G.SETTINGS, key, v));
    run(G.GRID + 8); m.phase.left = Math.min(m.phase.left, 0.01); run(G.LAST_HAUL + G.OVER + 1);
    assert.ok(m.result, `${key} ${v}`);
  }
});
test('robots haul laps on every track', () => {
  for (let track = 0; track < tracks.length; track++) {
    const { m, run, remove } = setup(1, { track, bots: 4, laps: 5, time: 8 });
    remove(1);
    run(G.GRID + 400);
    const hauled = m.players.list.reduce((n, p) => n + p.truck.hauled, 0);
    assert.ok(hauled > m.track.length * 4, `${tracks[track].name}: ${hauled / m.track.length} laps`);
    assert.ok(m.players.list.reduce((n, p) => n + p.steals, 0) > 5);
  }
});
test('a room can play it', () => {
  const room = new Room('ABC', [repoDerby]), got: any[] = [], p = room.join('Ann', 't', listen(m => got.push(m)));
  assert.ok(typeof p !== 'string');
  room.pick(p, 'repo-derby'); room.start(p);
  for (let i = 0; i < 60; i++) room.tick();
  const view = got.findLast(m => m.t === 'view');
  assert.equal(view.view.phase, 'grid'); assert.equal(view.own.ack, 0); assert.equal(view.view.trucks.length, 4); assert.ok(TICK > 0);
});
test('firing, and letting go of a drift, inside a burst still count', () => {
  const { p, go, input, tick } = setup(1);
  go();
  input(1, { a: 'drive', seq: 1, dx: 1, dy: -1, f: false, j: true }); tick();
  for (let seq = 2; seq <= 26; seq++) input(1, { a: 'drive', seq, dx: 1, dy: -1, f: seq === 4, j: seq !== 4 });
  let fired = 0, loose = 0;
  for (let i = 0; i < 25; i++) { tick(); fired += +p(1).control.f; loose += +!p(1).control.j; }
  assert.deepEqual([fired, loose], [1, 1]);
});
test('back on a new connection, even before the old one is seen to drop, controls are counted afresh from 1', () => {
  const { go, input, tick, run, own, join, p } = setup(2);
  go();
  for (let seq = 1; seq <= 40; seq++) { input(1, { a: 'drive', seq, dx: 0, dy: -1, f: false, j: false }); tick(); }
  assert.ok(own(1).ack > 30);
  join(1); assert.equal(own(1).ack, 0); assert.ok(p(1).truck.on);
  input(1, { a: 'drive', seq: 1, dx: 1, dy: -1, f: false, j: false }); run(0.1);
  assert.equal(p(1).control.dx, 1); assert.equal(own(1).ack, 1);
});
