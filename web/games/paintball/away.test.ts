import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { Kit } from '../../engine/kit.ts';
import { guideOf } from '../../engine/nav.ts';
import { MOST_REWIND, PaintballMatch, paintball } from './match.ts';
import { Predictor } from './predict.ts';
import { testMatch } from '../../kit/testing/match.ts';

mock.method(performance, 'now', () => 0);
const E = -Math.PI / 2;
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const yard = () => {
  const k = new Kit({ name: 't', w: 100, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  k.base(0, -40, 0, 'e');
  k.base(1, 40, 0, 'w');
  k.stand(0, -10, -15);
  k.stand(1, 10, 15);
  for (let i = 0; i < 4; i++) k.spawn((i % 2) as 0 | 1, 0, -22 + i, 0);
  return k.done();
};
/** `p` is the one who goes, and `q` is on the other side. */
function setup(change: Partial<G.Settings> = {}, n = 2, rnd = () => 0.4) {
  const t = testMatch(
    { ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, yard(), rnd) },
    n,
    { map: 0, mode: G.TEAM_BATTLE, fill: 0, ...change },
  );
  const { m } = t;
  t.tick(G.ticks(G.COUNTDOWN));
  const p = m.players[0];
  const q = m.players.find(o => o !== p && (!m.teams || o.team !== p.team))!;
  const seq = new Map<number, number>();
  const go = (ks: Record<number, Partial<K.Control>> = {}, ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      for (const o of m.players) {
        if (!o.away && o.id > 0) {
          const s = (seq.get(o.id) ?? 0) + 1;
          seq.set(o.id, s);
          t.input(o.id, { a: 'run', k: [K.pack(s, K.tidy({ ...K.IDLE, yaw: o.yaw, ...ks[o.id] }))] });
        }
      }
      t.tick();
    }
  };
  const put = (o: typeof p, x: number, z: number, y = 0) => {
    o.body = P.newBody(x, y, z, o.team);
    o.body.ground = !y;
    o.trail = [];
    o.shield = 0;
    return o;
  };
  const join = () => {
    seq.set(p.id, 0);
    t.join(p.id);
  };
  const gone = () => {
    t.leave(p.id);
    go();
  };
  const wait = G.ticks(G.RESPAWN);
  const of = (id: number) => m.view().players.find(o => o.id === id)!;
  return { t, m, p, q, go, put, join, gone, wait, of, seq };
}
const blast = (s: ReturnType<typeof setup>) =>
  s.m.nades.push({ id: 900, by: s.q.id, x: s.p.body.x, y: 0.5, z: s.p.body.z + 1, vx: 0, vy: 0, vz: 0, t: 1 });
const sentry = (s: ReturnType<typeof setup>) =>
  s.m.sentries.push({
    id: 901,
    by: s.q.id,
    x: s.p.body.x - 5,
    y: 0,
    z: s.p.body.z,
    yaw: E,
    aim: E,
    pitch: 0,
    cool: 0,
    hp: G.SENTRY_HP,
  });
const shoot = (s: ReturnType<typeof setup>) => {
  s.put(s.q, s.p.body.x - 5, s.p.body.z);
  s.go({ [s.q.id]: { b: K.FIRE, yaw: E } });
};

test('for five seconds a body stays where it is, for everyone to see, and then it goes, with nobody to thank for it', () => {
  const s = setup();
  s.put(s.p, 0, 10);
  s.put(s.q, 0, -10);
  s.p.streak = 2;
  s.p.grenades = 1;
  s.go({ [s.p.id]: { b: K.CROUCH | K.FIRE, fwd: 1, yaw: E } }, 5);
  s.t.leave(s.p.id);
  s.go({}, 10);
  const { ammo } = s.p.weapon;
  const at = s.of(s.p.id);
  assert.ok(at.f & K.ALIVE && at.f & K.AWAY && !(at.f & K.CROUCHED));
  s.go({}, G.GRACE - 10);
  assert.deepEqual([s.of(s.p.id).p, s.p.weapon.ammo, s.p.alive], [at.p, ammo, true]);
  s.m.view();
  s.go();
  const v = s.m.view();
  assert.deepEqual([s.p.alive, s.p.outs, s.q.splats, s.m.tally, s.p.streak, s.p.grenades], [false, 0, 0, [0, 0], 0, 1]);
  assert.ok(!v.events.some(e => e.e === 'out') && !v.players[0].p);
});

test('paint, blasts and sentries splat it, and all of it counts', () => {
  for (const by of [shoot, blast, sentry]) {
    const s = setup();
    s.put(s.p, 0, 10);
    s.put(s.q, 0, -10);
    s.gone();
    by(s);
    s.go({}, 30);
    assert.ok(!s.p.alive, by.name);
    assert.deepEqual([s.p.outs, s.q.splats, s.m.tally[s.q.team]], [1, 1, 1], by.name);
    assert.ok(s.m.view().events.some(e => e.e === 'out' && e.on === s.p.id && e.by === s.q.id));
    // Back, they wait for what is left of it.
    s.join();
    const { back, by: who } = s.m.viewFor(s.p.id);
    assert.ok(back! > 0 && who === s.q.id && !s.p.alive);
    s.go({}, back! - 1);
    assert.ok(!s.p.alive);
    s.go();
    assert.deepEqual([s.p.alive, s.p.life], [true, 2]);
  }
});

test('robots go after it', async () => {
  // Their aim wanders at random, so a random that never changes sends it all one way.
  const s = setup({ mode: G.FREE_FOR_ALL, fill: 1, skill: 2 }, 1, seeded(1));
  const r = s.m.seats.robots[0];
  while (!guideOf(s.m.world, 200)) await new Promise(f => setTimeout(f, 11));
  s.go({}, 2);
  s.put(s.p, 0, 10);
  s.put(r, 0, 4);
  (s.m as any).crew.robot(r).hand.reset(Math.PI);
  s.gone();
  for (let i = 0; i < G.GRACE - 10 && s.p.alive; i++) s.go();
  assert.deepEqual([s.p.alive, s.p.outs, r.splats], [false, 1, 1]);
});

test('paint from the past finds it, on either side of the drop and of coming back', () => {
  for (const when of ['before', 'between', 'after']) {
    const s = setup();
    s.put(s.p, 5, 10);
    s.put(s.q, 0, 10);
    s.go({}, MOST_REWIND + 1);
    if (when !== 'before') s.gone();
    if (when === 'after') s.join();
    s.q.rewind = MOST_REWIND;
    s.go({ [s.q.id]: { b: K.FIRE, yaw: E } });
    if (when === 'before') s.gone();
    s.p.body.z = 0;
    s.go({}, 10);
    assert.deepEqual([s.p.alive, s.p.trail.length], [false, MOST_REWIND + 1], when);
  }
});

test('back in time they carry on, and the browser agrees at once', () => {
  const s = setup();
  s.put(s.p, 0, 10);
  s.put(s.q, 0, -10);
  s.go({ [s.p.id]: { fwd: 1 } }, 20);
  s.gone();
  s.go({}, 100);
  s.join();
  const ahead = new Predictor();
  assert.ok(ahead.snap(s.m.world, s.m.viewFor(s.p.id), true));
  assert.deepEqual([ahead.me!.x, ahead.me!.z, s.p.life], [s.p.body.x, s.p.body.z, 1]);
  for (let i = 0; i < 30; i++) {
    const k = K.tidy({ ...K.IDLE, fwd: 1, yaw: i / 10 });
    ahead.tick(s.m.world, k, true, s.p.id);
    s.go({ [s.p.id]: k });
    const x = ahead.me!.x;
    ahead.snap(s.m.world, s.m.viewFor(s.p.id), true);
    assert.equal(ahead.me!.x, x);
  }
});

test('after that they wait as the splatted do, however they come and go, and come in at their base', () => {
  for (const flap of [false, true]) {
    const s = setup();
    s.put(s.p, 0, 10);
    s.put(s.q, 0, -10);
    s.t.leave(s.p.id);
    s.go({}, G.GRACE + 1);
    assert.ok(!s.p.alive);
    for (let i = 0; i < s.wait; i++) {
      assert.ok(!s.p.alive && s.p.shield === 0, `${i}`);
      if (!i || flap) {
        s.join();
        assert.equal(s.m.viewFor(s.p.id).back, s.wait - i);
        assert.equal(s.m.viewFor(s.p.id).by, 0);
        if (flap && i < s.wait - 1) s.t.leave(s.p.id);
      }
      s.go();
    }
    assert.deepEqual([s.p.alive, s.p.life, s.p.grace], [true, 2, G.GRACE]);
    assert.ok(Math.abs(s.p.body.x) > 30 && s.p.shield > 0);
  }
  // Nobody comes in while they are away.
  const s = setup();
  s.t.leave(s.p.id);
  s.go({}, G.GRACE + s.wait + 100);
  assert.ok(!s.p.alive);
  s.join();
  assert.ok(s.p.alive && s.p.life === 2);
});

test('coming and going makes a life last no longer than five seconds without them', () => {
  const s = setup();
  s.put(s.p, 0, 10);
  s.put(s.q, 0, -10);
  let away = 0;
  for (; away < 1000 && s.p.alive; away++) {
    s.gone();
    s.join();
    s.go();
  }
  assert.equal(away, G.GRACE + 1);
});

test('nobody hangs in the air by dropping', () => {
  const s = setup();
  s.put(s.p, 0, 10, 8);
  s.gone();
  s.go({}, 60);
  assert.ok(s.p.body.ground && s.p.body.y < 0.1);
});

test('a shield runs down all the same', () => {
  const s = setup({ mode: G.FREE_FOR_ALL });
  s.put(s.p, 0, 10);
  s.put(s.q, 0, -10);
  s.p.shield = 60;
  for (let i = 60; i > 0; i--) {
    assert.equal(s.p.shield, i);
    if (i % 2) s.t.leave(s.p.id);
    else s.join();
    s.go();
  }
  s.gone();
  assert.equal(s.p.shield, 0);
  blast(s);
  s.go();
  assert.ok(!s.p.alive);
});

test('it takes and returns no flags, holds no hill, and earns no streak', () => {
  const s = setup({ mode: G.CAPTURE_FLAG });
  const [own, theirs] = s.m.flags!.list.map((_, i) => s.m.flags!.list[i ? 1 - s.p.team : s.p.team]);
  s.put(s.p, theirs.x, theirs.z);
  s.put(s.q, 0, -5);
  s.go();
  assert.equal(theirs.by, s.p.id);
  s.t.leave(s.p.id);
  s.go({}, 5);
  assert.equal(theirs.state, 'dropped');
  own.state = 'dropped';
  own.left = 100;
  own.x = s.p.body.x;
  own.z = s.p.body.z;
  s.go();
  assert.equal(own.state, 'dropped');
  s.join();
  s.go();
  assert.equal(theirs.by, s.p.id);
  const h = setup({ mode: G.CAPTURE_HILL });
  h.put(h.p, 0, 20);
  h.put(h.q, 0, -10);
  h.go();
  assert.equal(h.m.hill.state, 'held');
  h.t.leave(h.p.id);
  assert.equal(h.m.hill.state, 'empty');
  const { held } = h.p;
  h.go({}, 10);
  assert.equal(h.p.held, held);
  h.put(h.q, 0, 21);
  h.go();
  assert.equal(h.m.hill.state, 'held');
  h.put(h.q, 0, -10);
  h.go();
  assert.equal(h.m.hill.state, 'empty');
  h.join();
  assert.equal(h.m.hill.state, 'held');
  const r = setup();
  r.put(r.p, 0, 10);
  r.put(r.q, 5, 10);
  r.go({ [r.p.id]: { b: K.FIRE, yaw: E } });
  r.t.leave(r.p.id);
  r.go({}, 20);
  assert.deepEqual([r.q.alive, r.p.splats, r.p.streak], [false, 1, 0]);
});

test('leaving for good takes them out at once', () => {
  const s = setup({}, 3);
  s.put(s.p, 0, 10);
  s.t.remove(s.p.id);
  assert.ok(!s.m.find(s.p.id) && !s.m.view().players.some(o => o.id === s.p.id));
  const r = setup({}, 3);
  r.gone();
  r.t.remove(r.p.id);
  assert.ok(!r.m.find(r.p.id));
});

test('the countdown costs nobody their five seconds, and a new match owes nothing to the last', () => {
  const t = testMatch(paintball, 2, { map: 0, fill: 0 });
  t.leave(1);
  t.tick(G.ticks(G.COUNTDOWN));
  assert.ok(t.m.phase.is('play'));
  const p = (t.m as PaintballMatch).find(1)!;
  assert.deepEqual([p.alive, p.grace], [true, G.GRACE]);
  t.tick(G.GRACE);
  assert.ok(p.alive);
  t.tick();
  assert.ok(!p.alive);
  const again = testMatch(paintball, 2, { map: 0, fill: 0 }, { music: t.music });
  assert.equal((again.m as PaintballMatch).find(1)!.grace, G.GRACE);
});

test("Explore keeps both bases open and robots moving, and paint, blasts and sentries hit like a teammate's", () => {
  const { t, m, p, q, go, put } = setup({ mode: G.EXPLORE, fill: 2, time: 1 }, 1, seeded(3));
  assert.ok(q.bot);
  assert.equal(m.world.bases.length, 0);
  assert.equal(m.viewFor(p.id).pick, undefined);
  put(p, 0, 0);
  put(q, 5, 0);
  p.grenades = p.sentries = 1;
  go({ [p.id]: { b: K.USE | K.holding(G.GRENADE) } });
  go({}, G.USE_TICKS);
  go({ [p.id]: { b: K.USE | K.holding(G.SENTRY), yaw: -E } });
  m.view();
  put(q, 5, 0);
  go({ [p.id]: { b: K.FIRE | K.LIGHT, yaw: E } }, 30);
  assert.ok(p.shot && p.shine);
  assert.ok(m.view().events.some(e => e.e === 'hit' && e.by === p.id && e.on === q.id && e.safe));
  assert.deepEqual([p.grenades, p.sentries], [0, 0]);
  q.shield = 0;
  put(q, 5, 0);
  m.nades.push({ id: 900, by: p.id, x: 5, y: 0.5, z: 1, vx: 0, vy: 0, vz: 0, t: 1 });
  t.run(12);
  assert.ok(Math.hypot(q.body.x - 3, q.body.z) > 1);
  assert.ok(m.players.every(o => o.alive && !o.splats && !o.outs && !o.points));
  t.remove(p.id);
  assert.equal(m.phase.name, 'over');
  assert.deepEqual(m.view().won, []);
  t.run(G.OVER);
  assert.ok(t.over);
});

test('Explore ignores match length and keeps going with one person, including late arrivals', () => {
  const { t, m, p, q } = setup({ mode: G.EXPLORE, minutes: 3 });
  t.remove(q.id);
  t.run(3 * 60 + G.OVERTIME + G.OVER);
  assert.equal(m.phase.name, 'play');
  assert.equal(m.overtime, false);
  const late = t.join();
  assert.ok(m.find(late.id)?.alive);
  t.remove(p.id);
  assert.equal(m.phase.name, 'play');
  t.remove(late.id);
  assert.equal(m.phase.name, 'over');
});
