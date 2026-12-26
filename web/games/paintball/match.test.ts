import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { REWIND, paintball } from './match.ts';
import { Bot } from './bot.ts';
import { buildNav } from '../../engine/nav.ts';
import { testYard } from './maps/test-yard.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { testMatch } from '../../kit/testing/match.ts';
import type { World } from '../../engine/world.ts';
import { field, idsOf, seeded, setup } from './testing/match.ts';

test('what someone wears goes by their rank: Rookie, then Pro, then Trooper from rank 3 on', () => {
  assert.deepEqual(
    [1, 2, 3, 4].map(r => G.OUTFIT_NAMES[G.outfitOf(r)]),
    ['Rookie', 'Pro', 'Trooper', 'Trooper'],
  );
});

test('teams are balanced and shuffled, everyone starts on their own side out of the way', () => {
  for (let n = 2; n <= 8; n++) {
    const { m } = setup(n);
    assert.ok(Math.abs(idsOf(m, 0).length - idsOf(m, 1).length) <= 1);
    for (const p of m.players) assert.equal(Math.sign(p.body.x), p.team === 0 ? -1 : 1);
    assert.equal(new Set(m.players.map(p => p.body.x + ' ' + p.body.z)).size, n);
  }
  const splits = new Set<string>();
  for (let i = 0; i < 40; i++)
    splits.add(String(testMatch(paintball, 4, { map: 0 }, { seed: i }).m.players.map(p => p.team)));
  assert.ok(splits.size > 2);
});

test('the countdown freezes feet and fingers but not eyes', () => {
  const { m, go } = setup(2, {}, field(), false);
  const at = JSON.stringify(m.find(1)!.body);
  go({ 1: { fwd: 1, b: K.FIRE, yaw: 1, pitch: 0.5 } }, 179);
  assert.equal(m.phase.name, 'ready');
  assert.equal(JSON.stringify(m.find(1)!.body), at);
  assert.equal(m.find(1)!.shield, 120);
  const v = m.view();
  assert.deepEqual([v.phase, v.players[0].p!.slice(3)], ['ready', [1, 0.5]] as unknown[]);
  assert.equal(m.viewFor(1).ack, 179);
  go();
  assert.equal(m.phase.name, 'play');
});

test('a splat: hit, out, score, feed, wait, back with a shield that shooting ends', () => {
  const { m, splat, go } = setup(2);
  m.view();
  splat(1, 2);
  const { facts, players } = m.monitor();
  assert.deepEqual([facts.Red, facts.Blue], m.teamScores);
  assert.deepEqual(
    players!.map(p => [p.stats.Splats, p.stats.Outs, p.stats.Status]),
    [
      [1, 0, 'Alive'],
      [0, 1, 'Respawning'],
    ],
  );
  const v = m.view();
  const kinds = v.events.map(e => e.e);
  assert.deepEqual(kinds, ['shot', 'hit', 'out']);
  assert.deepEqual(
    v.events.map(e => e.id),
    [...v.events.keys()].map(i => i + v.events[0].id),
  );
  const hit = v.events[1] as K.GameEvent & { e: 'hit' };
  assert.deepEqual([hit.by, hit.on, hit.safe], [1, 2, undefined]);
  assert.ok(hit.n[0] < -0.9);
  assert.equal(v.teams![m.find(1)!.team], 1);
  const p = m.find(2)!;
  const seen = v.players.find(q => q.id === 2)!;
  assert.deepEqual([seen.outs, seen.p, seen.f & K.ALIVE], [1, undefined, 0]);
  const own = m.viewFor(2);
  assert.deepEqual([own.me, own.by], [undefined, 1]);
  assert.ok(own.back! > 270 && own.back! <= 300);
  assert.ok(seen.f & K.RESPAWNING);
  go({}, own.back! - 1);
  assert.ok(!p.alive);
  assert.ok(m.view().players.find(q => q.id === 2)!.f & K.RESPAWNING);
  go();
  assert.ok(p.alive);
  assert.equal(p.life, 2);
  const back = m.view();
  const flags = back.players.find(q => q.id === 2)!.f;
  assert.ok(back.events.some(e => e.e === 'back' && e.on === 2));
  assert.equal(flags & K.RESPAWNING, 0);
  assert.ok(flags & K.SHIELDED);
  go({ 2: { b: K.FIRE } });
  assert.equal(p.shield, 0);
  const b = m.find(1)!;
  b.shield = 0;
  go({}, 130);
  assert.equal(m.viewFor(2).shield, 0);
});

test('the Explore scoreboard has no time limit or competition scores', () => {
  const { m } = setup(1, { mode: G.EXPLORE });
  const { facts, players } = m.monitor();
  assert.equal(facts['Time left'], 'No limit');
  assert.deepEqual(players![0].stats, { Status: 'Alive', Gun: 'Rifle' });
});

test('a shield stops paint', () => {
  const { m, put, go } = setup(2);
  put(1, 10, 0);
  put(2, 13, 0).shield = 100;
  m.view();
  go({ 1: { b: K.FIRE, yaw: -Math.PI / 2 } });
  go({}, 10);
  assert.ok(m.find(2)!.alive);
  const e = m.view().events.find(q => q.e === 'hit') as K.GameEvent & { e: 'hit' };
  assert.deepEqual(e.safe, 1);
});

test('paint goes through your own team, to splat whoever is behind them', () => {
  const { m, put, go } = setup(4);
  const [a, b] = idsOf(m, 0);
  const [c] = idsOf(m, 1);
  put(a, 10, 0);
  put(b, 13, 0);
  put(c, 16, 0);
  m.view();
  go({ [a]: { b: K.FIRE, yaw: -Math.PI / 2 } });
  go({}, 12);
  assert.ok(m.find(b)!.alive);
  assert.ok(!m.find(c)!.alive);
  assert.deepEqual(
    m
      .view()
      .events.filter(e => e.e === 'hit')
      .map(e => (e as K.GameEvent & { e: 'hit' }).on),
    [c],
  );
  assert.deepEqual([m.tally, m.find(a)!.splats, m.find(b)!.outs], [[1, 0], 1, 0]);
});

test('hoppers empty and refill, and a held trigger through silence fires nothing', () => {
  const { m, put, go } = setup(2);
  const p = put(1, 0, 0);
  m.view();
  go({ 1: { b: K.FIRE, yaw: 0, pitch: 1 } }, 291);
  assert.equal(p.weapon.ammo, 0);
  const e = m.view().events;
  assert.deepEqual([e.filter(q => q.e === 'shot').length, e.filter(q => q.e === 'reload').length], [30, 1]);
  go({}, 125);
  assert.equal(p.weapon.ammo, 30);
  go({ 1: { b: K.FIRE } });
  m.view();
  for (let i = 0; i < 60; i++) m.tick();
  assert.equal(m.view().events.filter(q => q.e === 'shot').length, 0);
});

test('paintballs mark the world, and stop at walls', () => {
  const { m, put, go } = setup(
    2,
    {},
    field(k => k.box(1, 4, 6, '#fff', 15, 0, 0)),
  );
  put(1, 10, 0);
  put(2, 16, 0);
  m.view();
  go({ 1: { b: K.FIRE, yaw: -Math.PI / 2 } });
  go({}, 20);
  assert.ok(m.find(2)!.alive);
  const e = m.view().events.find(q => q.e === 'paint') as K.GameEvent & { e: 'paint' };
  assert.deepEqual(e.n, [-1, 0, 0]);
  assert.equal(e.at[0], 14.5);
  assert.equal(e.c, m.find(1)!.team);
});

test('hits are judged by where people were drawn, only in this life and never through walls', () => {
  const run = (w: World, x = 16) => {
    const s = setup(2, { mode: G.FREE_FOR_ALL }, w);
    const q = s.put(2, x, 0);
    const p = s.put(1, 10, 0);
    s.go({}, REWIND + 1);
    return { ...s, p, q };
  };
  // It arrives on the eighth tick, so what counts is where they were at the end of the second.
  for (const [moves, hit] of [
    [2, false],
    [3, true],
  ] as const) {
    const s = run(field(), 19);
    s.go({ 1: { b: K.FIRE, yaw: -Math.PI / 2 } });
    for (let t = 1; t < 14; t++) {
      if (t === moves) s.q.body.z = 3;
      s.go();
    }
    assert.equal(s.q.alive, !hit, `moved on tick ${moves}`);
  }
  const s = run(
    field(k => k.box(0.5, 4, 2, '#fff', 14, 0, 0)),
    16,
  );
  s.q.trail.forEach(t => {
    t.x = 16;
  });
  s.go({ 1: { b: K.FIRE, yaw: -Math.PI / 2 } });
  s.go({}, 14);
  assert.ok(s.q.alive);
  const r = run(field(), 13);
  r.q.trail = [];
  r.q.body.z = 5;
  r.go({ 1: { b: K.FIRE, yaw: -Math.PI / 2 } });
  r.go({}, 14);
  assert.ok(r.q.alive);
});

test('the team ahead when time runs out wins, with a moment to see the scores', () => {
  const { m, splat, end, go } = setup(3);
  const a = idsOf(m, 0)[0];
  const b = idsOf(m, 1)[0];
  m.tally = [9, 3];
  splat(a, b);
  m.phase.left = 1;
  m.tick();
  assert.equal(m.phase.name, 'over');
  const at = JSON.stringify(m.find(a)!.body);
  go({ [a]: { fwd: 1, b: K.FIRE } }, 30);
  assert.equal(JSON.stringify(m.find(a)!.body), at);
  assert.equal(m.balls.length, 0);
  assert.equal(m.result, null);
  assert.equal(end(), 'Red wins at Paintball!');
});

test('time runs out: the highest score wins at once', () => {
  const { m, end } = setup(3, { mode: G.FREE_FOR_ALL });
  m.players.forEach((p, i) => {
    p.splats = [3, 1, 2][i];
  });
  m.phase.left = 1;
  m.tick();
  assert.ok(m.phase.is('over') && !m.overtime);
  assert.equal(end(), 'p1 wins at Paintball!');
});

test('the shield lasts five seconds without teams, and two with them', () => {
  for (const [mode, seconds] of [
    [G.FREE_FOR_ALL, 5],
    [G.KING_HILL, 5],
    [G.TEAM_BATTLE, 2],
  ]) {
    const { m, go } = setup(2, { mode, fill: 0 });
    const p = m.players[0];
    assert.ok(p.shield > 0);
    go({}, G.ticks(seconds) - 2);
    assert.ok(p.shield > 0, `${mode}`);
    go({}, 3);
    assert.equal(p.shield, 0);
  }
});

test('holding fire through a respawn spends the shield on the first ball', () => {
  const { m, go, splat } = setup(2);
  splat(1, 2);
  const p = m.find(2)!;
  const life = p.life;
  for (let i = 0; i < 400 && p.life === life; i++) go({ 2: { b: K.FIRE } });
  assert.equal(p.shield, G.ticks(G.SHIELD) - 1);
  go({ 2: { b: K.FIRE } });
  assert.equal(p.shield, 0);
});

test('the paint and feed that are kept have limits', () => {
  const { m, put, go } = setup(2);
  // Spread out, so none is hidden under newer paint.
  for (let i = 0; i < G.PAINT_KEPT + 100; i++) {
    put(1, -30 + (i % 75) * 0.8, -25 + Math.floor(i / 75) * 0.75);
    go({ 1: { b: K.FIRE, yaw: 0, pitch: -1 } }, 2);
  }
  m.view();
  m.watch();
  const f = m.view().full!;
  assert.equal(f.paint.length, G.PAINT_KEPT);
  assert.ok(JSON.stringify(f).length < G.PAINT_KEPT * 100);
});

test('every setting starts, on every map', () => {
  for (const mode of [0, 1, 2, 3, 4, 5, 6]) {
    for (const map of [-1, 0, 1, 2, 3]) {
      // The third is in the room, but their connection is down.
      const t = testMatch(
        {
          ...paintball,
          start: ctx => {
            ctx.players()[2].connected = false;
            return paintball.start(ctx);
          },
        },
        3,
        { mode, map, fill: 0 },
      );
      const { m } = t;
      t.tick(240);
      const v = m.view();
      assert.equal(v.players.length, 2);
      assert.equal(!!v.teams, G.isTeams(mode));
      assert.equal(!!v.hill, G.isHill(mode));
      assert.equal(!!v.flags, G.isFlag(mode));
      t.join(3);
      assert.equal(m.view().players.length, 3);
    }
  }
});

test('bots: three meet soon, eight fight without trouble, and views stay small', () => {
  const w = testYard();
  const nav = buildNav(w);
  for (const [n, mode, seconds] of [
    [3, G.FREE_FOR_ALL, 30],
    [8, G.TEAM_BATTLE, 20],
    [4, G.CAPTURE_HILL, 20],
  ]) {
    const { m } = setup(n, { mode }, w);
    const rnd = seeded(n);
    const bots = m.players.map(p => new Bot(m, p.id, nav, rnd));
    let met = 0;
    let size = 0;
    let views = 0;
    for (let t = 0; t < seconds * 60 && m.phase.is('play'); t++) {
      for (const b of bots) b.tick();
      m.tick();
      if (!met && bots.some(b => b.sightings)) met = t;
      if (t % 2 === 0) {
        size += JSON.stringify(m.view()).length;
        views++;
      }
      for (const p of m.players) assert.ok(P.fits(w, p.body.x, p.body.y, p.body.z, P.heightOf(p.body)));
    }
    if (n === 3) assert.ok(met && met < 600, `met after ${met / 60} s`);
    if (n > 3) assert.ok(size / views < 2200, `${size / views} bytes`);
    if (mode !== G.CAPTURE_HILL)
      assert.ok(
        m.players.some(p => p.outs),
        'nobody was splatted',
      );
  }
});

test('Canyon Coaster takes waiting players in separate cars, carries them a full lap and lets them jump off', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Adventure Island'));
  const { m, go, put } = setup(3, { mode: G.FREE_FOR_ALL }, w);
  const a = put(1, -44, -19).body;
  const b = put(2, -43, -19).body;
  const c = put(3, -45, -19).body;
  go({ 1: { b: K.CROUCH }, 2: { b: K.CROUCH }, 3: { b: K.CROUCH } });
  assert.ok(a.waiting && b.waiting && c.waiting);
  go({ 3: { fwd: -1, yaw: 0 } }, 60);
  assert.ok(!c.waiting);
  for (let n = 0; n < 1400 && !b.ride; n++) go();
  assert.ok(a.ride && b.ride && !c.ride);
  assert.notEqual(a.ride.car, b.ride.car);
  assert.equal(m.viewFor(1).me?.ride?.car, a.ride.car);
  let high = 0;
  for (let n = 0; n < 1300; n++) {
    const prediction = { ...a };
    P.step(w, prediction, K.IDLE);
    go();
    assert.deepEqual(a, prediction);
    assert.ok(P.fits(w, a.x, a.y, a.z, P.heightOf(a)));
    high = Math.max(high, a.y);
  }
  assert.ok(high > 42);
  go({ 1: { b: K.JUMP } });
  assert.ok(!a.ride && !a.ground && a.vy > 0);
  assert.ok(b.ride);
});
