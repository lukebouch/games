import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { PaintballMatch, REWIND, paintball } from './match.ts';
import { Predictor } from './predict.ts';
import { Kit } from '../../engine/kit.ts';
import { testMatch } from '../../kit/testing/match.ts';
import type { World } from '../../engine/world.ts';

const E = -Math.PI / 2;
const yard = (f: (k: Kit) => void = () => {}): World => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  for (let i = 0; i < 8; i++) {
    k.spawn(0, -28, -14 + i * 4);
    k.spawn(1, 28, -14 + i * 4);
  }
  f(k);
  return k.done();
};
function setup(change: Partial<G.Settings> = {}, n = 2) {
  const t = testMatch(
    {
      ...paintball,
      start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, yard(), () => 0.4),
    },
    n,
    { map: 0, mode: G.TEAM_BATTLE, teams: 0, fill: 0, ...change },
  );
  const { m } = t;
  while (m.phase.is('ready')) t.tick();
  let seq = 0;
  const go = (ks: Record<number, Partial<K.Control>> = {}, ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      seq++;
      for (const p of m.players) {
        if (p.id > 0) m.input(p.id, { a: 'run', k: [K.pack(seq, K.tidy({ ...K.IDLE, yaw: p.yaw, ...ks[p.id] }))] });
      }
      t.tick();
    }
  };
  const put = (id: number, x: number, z: number) => {
    const p = m.find(id)!;
    p.body = P.newBody(x, 0, z);
    p.body.ground = true;
    p.trail = [];
    p.shield = 0;
    p.alive = true;
    p.back = 0;
    return p;
  };
  /** `a` splats `b`, with a full gun. */
  const splat = (a: number, b: number) => {
    const p = put(a, 10, 0);
    p.weapon.ammo = p.weapon.hopper;
    p.weapon.reload = p.weapon.cool = 0;
    put(b, 13, 0);
    go({ [a]: { b: K.FIRE, yaw: E } });
    go({}, 12);
  };
  return { m, go, put, splat, t };
}

const has = (p: { rank: number; grenades: number; sentries: number }) => [p.rank, p.grenades, p.sentries];

test('every 30 points earn a grenade, and every 120 the next rank and a sentry instead, on and on', () => {
  const { m, splat } = setup();
  const p = m.find(1)!;
  const seen: number[][] = [];
  assert.deepEqual(has(p), [1, 1, 0]);
  for (let i = 1; i <= 60; i++) {
    splat(1, 2);
    assert.equal(p.points, i * G.POINTS.splat);
    if (i % 3 === 0) seen.push(has(p));
  }
  assert.deepEqual(seen.slice(0, 5), [
    [1, 2, 0],
    [1, 3, 0],
    [1, 4, 0],
    [2, 4, 1],
    [2, 5, 1],
  ]);
  // Past the last costume it goes on at the same rate.
  assert.deepEqual(seen.at(-1), [6, 1 + 15, 5]);
  assert.deepEqual(m.viewFor(1).rank, { n: 6, points: 600 });
  // Everyone sees the rank, and nothing is sent at the first.
  const v = K.wire.unpack(JSON.parse(JSON.stringify(K.wire.pack(m.view()))));
  assert.deepEqual(
    v.players.map(p => p.rank),
    [6, undefined],
  );
});

test('points that pass several rewards at once earn each of them, and only once', () => {
  assert.deepEqual(G.rewards(0, 29.5), { grenades: 0, sentries: 0 });
  assert.deepEqual(G.rewards(25, 100), { grenades: 3, sentries: 0 });
  assert.deepEqual(G.rewards(85, 245), { grenades: 4, sentries: 2 });
  // However the points come, in sixtieths or in halves, they earn the same.
  for (const step of [1 / 60, 1.5 / 60, 7.5, 15, 90]) {
    let points = 0;
    let grenades = 0;
    let sentries = 0;
    for (let i = 0; i < Math.round(720 / step); i++) {
      const got = G.rewards(points, (points += step));
      grenades += got.grenades;
      sentries += got.sentries;
    }
    assert.deepEqual([grenades, sentries, G.rankOf(points)], [18, 6, 7], String(step));
  }
});

test('being splatted costs nothing but the streak, brings nothing on coming back, and lasts as long at any rank', () => {
  const { m, go, splat } = setup();
  const p = m.find(1)!;
  m.sentries.push({ id: 900, by: 1, x: -20, y: 0, z: 20, yaw: 0, aim: 0, pitch: 0, cool: 0, hp: G.SENTRY_HP });
  for (const [rank, points, grenades, sentries] of [
    [1, 45, 0, 0],
    [5, 500, 3, 2],
  ]) {
    Object.assign(p, { rank, points, grenades, sentries, streak: 4 });
    splat(2, 1);
    assert.ok(!p.alive && p.back > G.ticks(G.RESPAWN) - 20);
    go({}, p.back);
    assert.deepEqual(
      [p.alive, p.points, ...has(p), p.streak, m.sentries.length],
      [true, points, rank, grenades, sentries, 0, 1],
    );
  }
});

test('a sentry’s splats score but earn nothing, for its owner or as an assist', () => {
  const { m, put, go } = setup({}, 3);
  const p = put(1, -20, 20);
  const points = () => m.players.map(q => q.points);
  const sentry = (x: number, z: number, on: number) => {
    const b = P.shot(x, 1.65, z, E, 0, 1, 1, G.RIFLE);
    m.balls.push({
      ...b,
      view: { b: 9000 + on, by: 1, seq: 0, tick: m.ticks, at: [x, 1.65, z], v: [0, 0, 0], gun: G.RIFLE, sentry: 1 },
      team: p.team,
      c: p.color,
      rewind: REWIND,
    });
    go({}, 12);
  };
  put(2, 13, 0);
  sentry(10, 0, 2);
  assert.deepEqual([m.find(2)!.alive, p.splats, p.streak, points()], [false, 1, 0, [0, 0, 0]]);
  // A near miss of a sentry's, and then someone else splats them.
  put(2, 13, 0);
  sentry(10, 1, 2);
  assert.ok(m.find(2)!.alive);
  const q = put(3, 10, 0);
  q.weapon = P.newWeapon();
  go({ 3: { b: K.FIRE, yaw: E } });
  go({}, 12);
  assert.ok(!m.find(2)!.alive);
  assert.deepEqual(points(), [0, 0, G.POINTS.splat]);
});

test('coming back after losing the connection neither loses nor repeats what was earned', () => {
  const { m, t, go, splat } = setup();
  const p = m.find(1)!;
  for (let i = 0; i < 13; i++) splat(1, 2);
  const had = [p.points, ...has(p)];
  assert.deepEqual(had, [130, 2, 4, 1]);
  t.leave(1);
  go({}, G.GRACE + G.ticks(G.RESPAWN) + 10);
  t.join(1);
  go({}, 10);
  assert.ok(p.alive && m.find(1) === p);
  assert.deepEqual([p.points, ...has(p)], had);
});

test('a new match starts everyone from nothing but their grenade', () => {
  const { m, t, splat } = setup();
  for (let i = 0; i < 13; i++) splat(1, 2);
  assert.equal(m.find(1)!.rank, 2);
  const again = testMatch(paintball, 2, { map: 0, fill: 0 }, { music: t.music }).m as PaintballMatch;
  assert.deepEqual(
    again.players.map(p => [p.points, ...has(p)]),
    [
      [0, 1, 1, 0],
      [0, 1, 1, 0],
    ],
  );
});

test('with the elytra on, anyone flies where they look from a double tap of jump until they land, shots only kick while flying, and only downward shots give lift, including on prediction replay', () => {
  const { m, put, go } = setup({ elytra: 1 });
  const p = put(1, 10, 0);
  const down = { ...K.IDLE, b: K.FIRE | K.JUMP, pitch: -K.MAX_PITCH };
  assert.equal(p.rank, 1);
  go({ 1: { ...down, b: K.FIRE } });
  assert.ok(p.body.ground);
  p.body.y = 14;
  p.body.ground = false;
  // Firing down in the air does nothing to them until they fly.
  go({ 1: down });
  assert.ok(!p.body.glide && Math.abs(p.body.vy - -G.GRAVITY / 60) < 1e-9, JSON.stringify(p.body));
  go({ 1: {} }, G.DOUBLE_TAP);
  // A second press after more than half a second doesn't fly either.
  go({ 1: { b: K.JUMP } });
  assert.ok(!p.body.glide);
  p.body.y = 14;
  p.body.vy = 0;
  go({ 1: {} });
  go({ 1: { b: K.JUMP, pitch: -0.3 } }, 60);
  // Diving a little turns the fall into speed toward where they look, and falls slower than a second without the
  // elytra.
  assert.ok(p.body.z < -1.5 && p.body.vy > -G.GRAVITY && p.body.vy < 0 && p.body.y > 5, JSON.stringify(p.body));
  // Pulling up trades speed for height.
  p.body.vz = -15;
  go({ 1: { b: K.JUMP, pitch: 0.8 } }, 12);
  assert.ok(-p.body.vz < 15 && p.body.vy > 0, JSON.stringify(p.body));
  // Letting go of jump keeps them flying until they land, and then they walk.
  const vy = p.body.vy;
  go({ 1: {} });
  assert.ok(p.body.glide && Math.abs(p.body.vy - (vy - G.GRAVITY / 60)) > 1e-3);
  go({ 1: {} }, 600);
  assert.ok(p.body.ground && !p.body.glide, JSON.stringify(p.body));
  // Holding jump from the ground only jumps: it takes a second press in the air, within half a second, to fly.
  go({ 1: { b: K.JUMP } }, 10);
  assert.ok(!p.body.ground && !p.body.glide);
  go({ 1: {} });
  go({ 1: { b: K.JUMP } });
  assert.ok(p.body.glide);
  go({ 1: {} }, 600);
  p.body.y = 14;
  p.body.ground = false;
  go({ 1: {} });
  assert.ok(!p.body.glide && Math.abs(p.body.vy - -G.GRAVITY / 60) < 1e-9);
  go({ 1: { b: K.JUMP } });
  go({ 1: {} });
  go({ 1: { b: K.JUMP } }, G.FIRE_TICKS);
  // Facing down while going fast would dive, so come to a stop first.
  p.body.vx = p.body.vz = 0;

  const ahead = new Predictor(true);
  const own = { ...m.viewFor(1), ack: 0 };
  ahead.snap(m.world, own, true);
  const ammo = p.weapon.ammo;
  const before = p.body.vy;
  for (let i = 0; i <= G.FIRE_TICKS; i++) {
    go({ 1: down });
    ahead.tick(m.world, down, true, 1);
    assert.equal(ahead.me!.vy, p.body.vy);
    if (!i) assert.ok(p.body.vy > before + G.SHOT_KICK / 2);
  }
  assert.equal(p.weapon.ammo, ammo - 2);
  ahead.snap(m.world, own, true);
  assert.deepEqual([ahead.me!.y, ahead.me!.vy], [p.body.y, p.body.vy]);
});

/** A body flown from high in an open sky, and how it goes for `secs` seconds of `k` with `gun`. */
function flight(gun: G.Gun = G.RIFLE, wings = true) {
  const k = new Kit({ name: 't', w: 1000, d: 1000 });
  k.zone(0, 0, 20, 6, 6);
  const w = { ...k.done(), ceiling: 1000 };
  const b = P.newBody(0, 0, 400);
  const mk = P.newWeapon(gun);
  b.y = 200;
  b.ground = false;
  b.glide = true;
  return {
    b,
    go: (k: Partial<K.Control>, secs: number) => {
      for (let i = 0; i < secs * 60; i++) P.stepAndTrigger(w, b, mk, { ...K.IDLE, ...k }, wings);
    },
  };
}
const deg = Math.PI / 180;

test('with the elytra off, which it is unless the match turns it on, no one flies', () => {
  assert.equal(G.defaults().elytra, 0);
  const { b, go } = flight(G.RIFLE, false);
  go({}, 1 / 60);
  assert.ok(!b.glide);
});

test('flying level keeps most of the speed a dive built', () => {
  const { b, go } = flight();
  go({ pitch: -30 * deg }, 3);
  const fast = -b.vz;
  go({ pitch: 0 }, 2);
  assert.ok(-b.vz > 0.9 * fast && b.vy > -3, JSON.stringify(b));
});

test('firing ahead and down at 45° against a dive soon leaves them sinking almost straight down', () => {
  const { b, go } = flight();
  go({ pitch: -30 * deg }, 3);
  go({ pitch: -45 * deg, b: K.FIRE }, 3);
  go({ pitch: -45 * deg, b: K.FIRE }, 1);
  assert.ok(Math.abs(b.vz) < 3 && b.vy < -4, JSON.stringify(b));
});

test('a single shot straight down sends them five times as high with the Sniper as with the Machine Gun', () => {
  const high = (g: G.Gun) => {
    const { b, go } = flight(g);
    const y = b.y;
    let top = y;
    go({ pitch: -K.MAX_PITCH, b: K.FIRE }, 1 / 60);
    for (let i = 0; i < 120; i++) {
      go({ pitch: -K.MAX_PITCH }, 1 / 60);
      top = Math.max(top, b.y);
    }
    return top - y;
  };
  const ratio = high(G.SNIPER) / high(G.MACHINE);
  assert.ok(ratio > 4.8 && ratio < 5.3, String(ratio));
});

test('a downward shot while flying lifts most with the Sniper', () => {
  const { m } = setup();
  const k = { ...K.IDLE, b: K.FIRE | K.JUMP, pitch: -K.MAX_PITCH };
  const rise = (g: G.Gun) => {
    const b: P.Body = { ...P.newBody(0, 5, 0), glide: true };
    P.stepAndTrigger(m.world, b, P.newWeapon(g), k, true);
    return b.vy;
  };
  const sniper = rise(G.SNIPER);
  for (const g of [G.RIFLE, G.PISTOL, G.MACHINE] as const) assert.ok(sniper > rise(g) && rise(g) > 0);
});

test('paint that went close by someone just before another splats them is an assist', () => {
  const { m, put, go, splat } = setup({}, 3);
  // 3 misses 2 by a metre. Being well behind, they earn faster.
  const miss = () => {
    put(3, 12, 6);
    put(2, 13, 0);
    go({ 3: { b: K.FIRE, yaw: 0 } });
    go({}, 20);
    assert.ok(m.find(2)!.alive);
  };
  miss();
  splat(1, 2);
  assert.deepEqual([m.find(1)!.points, m.find(3)!.points], [G.POINTS.splat, G.POINTS.assist * G.CATCH_UP]);
  // Too long ago is no assist.
  miss();
  go({}, G.ticks(G.ASSIST));
  splat(1, 2);
  assert.equal(m.find(3)!.points, G.POINTS.assist * G.CATCH_UP);
});

test('without teams, anyone with less than half the leader’s points earns faster', () => {
  const { m, splat } = setup({}, 3);
  splat(1, 3);
  splat(1, 3);
  splat(1, 3);
  splat(2, 3);
  assert.equal(m.find(2)!.points, G.POINTS.splat * G.CATCH_UP);
  // Half of the leader's 30 is no longer well behind.
  splat(2, 3);
  assert.equal(m.find(2)!.points, G.POINTS.splat * G.CATCH_UP + G.POINTS.splat);
});

test('a team behind on score earns faster', () => {
  const { m, splat } = setup({ teams: 1 }, 2);
  const [red, blue] = [G.RED, G.BLUE].map(t => m.players.find(p => p.team === t)!.id);
  splat(red, blue);
  splat(blue, red);
  assert.deepEqual([m.find(red)!.points, m.find(blue)!.points], [G.POINTS.splat, G.POINTS.splat * G.CATCH_UP]);
});

test('the hill pays points for each second held', () => {
  const { m, put, go } = setup({ mode: G.KING_HILL });
  put(1, 0, 20);
  go({}, 60 * 5);
  assert.equal(m.viewFor(1).rank!.points, 5 * G.POINTS.held);
});

test('in Last One Standing a rank still comes within the one life', () => {
  const { m, splat } = setup({ mode: G.ELIMINATION }, 4);
  const p = m.find(1)!;
  p.points = G.RANK_POINTS - 2 * G.POINTS.splat;
  splat(1, 2);
  splat(1, 3);
  assert.deepEqual([p.alive, p.rank, p.sentries], [true, 2, 1]);
});

test('robots rank up the same way', () => {
  const { m, put, go } = setup({ fill: 1, teams: 1 }, 1);
  const r = m.players.find(p => p.bot)!;
  const me = m.find(1)!;
  r.points = G.RANK_POINTS - 2 * G.POINTS.splat;
  for (let i = 0; i < 2; i++) {
    put(1, 13, 0);
    const b = P.shot(10, 1.65, 0, E, 0, r.id, 1, G.RIFLE);
    m.balls.push({
      ...b,
      view: { b: 9000 + i, by: r.id, seq: 0, tick: m.ticks, at: [10, 1.65, 0], v: [0, 0, 0], gun: G.RIFLE },
      team: r.team,
      c: r.team,
      rewind: REWIND,
    });
    go({}, 12);
    assert.ok(!me.alive);
    go({}, G.ticks(G.RESPAWN) + 1);
  }
  assert.deepEqual([r.rank, r.sentries], [2, 1]);
});

test('someone joining late starts at the lowest rank on their side, or without teams the lowest anyone has, with only the grenade everyone starts with', () => {
  for (const teams of [1, 0]) {
    const { m, t, go } = setup({ teams }, 3);
    go({}, 10);
    const [a, b, c] = m.players;
    Object.assign(a, { rank: 6, points: G.rankStart(6) + 50 });
    Object.assign(b, { rank: 3, points: G.rankStart(3) + 50 });
    Object.assign(c, { rank: 2, points: G.rankStart(2) + 50 });
    t.join(9, 8);
    const p = m.find(9)!;
    const want = Math.min(...m.players.filter(q => q !== p && (!teams || q.team === p.team)).map(q => q.rank));
    assert.deepEqual([p.points, ...has(p)], [G.rankStart(want), want, 1, 0]);
    if (!teams) assert.equal(p.rank, 2);
  }
});

test('an admin can put anyone at any rank, which earns them nothing, and nobody else can', () => {
  const t = testMatch(
    {
      ...paintball,
      start: ctx =>
        new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings, admin: id => id === 1 }, yard(), () => 0.4),
    },
    2,
    { map: 0, mode: G.TEAM_BATTLE, teams: 0, fill: 0 },
  );
  const { m } = t;
  while (m.phase.is('ready')) t.tick();
  const rank = (id: number) => m.viewFor(id).rank!;
  m.input(2, { a: 'rank', id: 2, n: 4 });
  assert.equal(rank(2).n, 1);
  m.input(1, { a: 'rank', id: 2, n: 4 });
  assert.deepEqual([rank(2).points, ...has(m.find(2)!)], [G.rankStart(4), 4, 1, 0]);
  m.input(1, { a: 'rank', id: 2, n: 2 });
  assert.deepEqual([rank(2).n, rank(2).points], [2, G.rankStart(2)]);
  // Read from what a browser sends, which only says ranks there are.
  for (const n of [0, 5, 1.5]) assert.equal(paintball.parse({ a: 'rank', id: 2, n }), null);
});
