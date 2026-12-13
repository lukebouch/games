import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { PaintballMatch, REWIND, paintball } from './match.ts';
import { Kit } from './kit.ts';
import { testMatch } from '../../kit/testing/match.ts';
import type { World } from './world.ts';

const E = -Math.PI / 2;
const yard = (f: (k: Kit) => void = () => {}): World => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  for (let i = 0; i < 8; i++) { k.spawn(0, -28, -14 + i * 4); k.spawn(1, 28, -14 + i * 4); }
  f(k);
  return k.done();
};
function setup(change: Partial<G.Settings> = {}, n = 2) {
  const t = testMatch({ ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, yard(), () => 0.4) }, n, { map: 0, mode: G.TEAM_BATTLE, teams: 0, fill: 0, ...change }), { m } = t;
  while (m.phase.is('ready')) t.tick();
  let seq = 0;
  const go = (ks: Record<number, Partial<K.Control>> = {}, ticks = 1) => { for (let i = 0; i < ticks; i++) { seq++; for (const p of m.players) if (p.id > 0) m.input(p.id, { a: 'run', k: [K.pack(seq, K.tidy({ ...K.IDLE, yaw: p.yaw, ...ks[p.id] }))] }); t.tick(); } };
  const put = (id: number, x: number, z: number) => { const p = m.find(id)!; p.body = P.newBody(x, 0, z); p.body.ground = true; p.trail = []; p.shield = 0; p.alive = true; p.back = 0; return p; };
  /** `a` splats `b`, with whatever marker their rank gives them, full. */
  const splat = (a: number, b: number) => { const p = put(a, 10, 0); p.marker.ammo = p.marker.hopper; p.marker.reload = p.marker.cool = 0; put(b, 13, 0); go({ [a]: { b: K.FIRE, yaw: E } }); go({}, 12); };
  return { m, go, put, splat, t };
}

test('splats earn match points and ranks that being splatted keeps, and each rank costs more than the last', () => {
  for (let r = 2; r < G.RANKS.length; r++) assert.ok(G.RANKS[r] - G.RANKS[r - 1] > G.RANKS[r - 1] - G.RANKS[r - 2]);
  const { m, splat } = setup();
  splat(1, 2);
  assert.deepEqual(m.viewFor(1).rank, { n: 1, points: G.POINTS.splat });
  splat(1, 2);
  assert.deepEqual(m.viewFor(1).rank, { n: 2, points: 2 * G.POINTS.splat });
  splat(2, 1);
  assert.deepEqual([m.viewFor(1).rank, m.viewFor(1).kit!.streak], [{ n: 2, points: 2 * G.POINTS.splat }, 0]);
});

test('rank 2 reloads quicker, rank 3 comes back with a grenade, rank 4 holds more, on any gun and through being splatted', () => {
  const { m, go, splat } = setup();
  const p = m.find(1)!;
  assert.deepEqual([p.marker.refill, p.marker.hopper], [G.GUNS[G.RIFLE].reload, G.GUNS[G.RIFLE].hopper]);
  splat(1, 2); splat(1, 2);
  // At once, on the marker they have.
  assert.deepEqual([p.rank, p.marker.refill, p.marker.hopper], [2, Math.round(G.GUNS[G.RIFLE].reload * G.QUICK), G.GUNS[G.RIFLE].hopper]);
  // Not three in a row, which would earn one of its own.
  p.points = G.RANKS[G.NADE_RANK - 1] - G.POINTS.splat; p.streak = 0;
  splat(1, 2);
  assert.deepEqual([p.rank, p.grenades], [3, 1]);
  p.points = G.RANKS[G.HOPPER_RANK - 1] - G.POINTS.splat;
  splat(1, 2);
  assert.equal(p.rank, 4);
  // Splatted, they come back with all of it, and a grenade though they had none left.
  p.grenades = 0;
  splat(2, 1);
  go({ 1: { b: K.holding(G.SNIPER) } }, G.ticks(G.RESPAWN) + 1);
  assert.ok(p.alive);
  assert.deepEqual([p.grenades, p.marker.gun, p.marker.hopper, p.marker.ammo, p.marker.refill], [1, G.SNIPER, Math.round(G.GUNS[G.SNIPER].hopper * G.BIG), Math.round(G.GUNS[G.SNIPER].hopper * G.BIG), Math.round(G.GUNS[G.SNIPER].reload * G.QUICK)]);
  // The browser predicts the same reload from what it is sent.
  const me = { ...m.viewFor(1).me! }, k = { ...K.IDLE, b: K.RELOAD | K.holding(G.SNIPER) };
  me.ammo = 0; let n = 0;
  while (P.trigger(me, k, me) || me.ammo === 0) n++;
  assert.equal(n, Math.round(G.GUNS[G.SNIPER].reload * G.QUICK));
});

test('paint that went close by someone just before another splats them is an assist', () => {
  const { m, put, go, splat } = setup({}, 3);
  // 3 misses 2 by a metre. Being well behind, they earn faster.
  const miss = () => { put(3, 12, 6); put(2, 13, 0); go({ 3: { b: K.FIRE, yaw: 0 } }); go({}, 20); assert.ok(m.find(2)!.alive); };
  miss();
  splat(1, 2);
  assert.deepEqual([m.find(1)!.points, m.find(3)!.points], [G.POINTS.splat, G.POINTS.assist * G.CATCH_UP]);
  // Too long ago is no assist.
  miss(); go({}, G.ticks(G.ASSIST));
  splat(1, 2);
  assert.equal(m.find(3)!.points, G.POINTS.assist * G.CATCH_UP);
});

test('without teams, anyone with less than half the leader’s points earns faster', () => {
  const { m, splat } = setup({}, 3);
  splat(1, 3); splat(1, 3); splat(1, 3);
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
  put(1, 0, 20); go({}, 60 * 5);
  assert.equal(m.viewFor(1).rank!.points, 5 * G.POINTS.held);
});

test('in Last One Standing a rank still comes within the one life', () => {
  const { m, splat } = setup({ mode: G.ELIMINATION }, 4);
  const p = m.find(1)!;
  splat(1, 2); splat(1, 3);
  assert.deepEqual([p.alive, p.rank, p.marker.refill], [true, 2, Math.round(G.GUNS[G.RIFLE].reload * G.QUICK)]);
});

test('robots rank up the same way', () => {
  const { m, put, go } = setup({ fill: 1, teams: 1 }, 1);
  const r = m.players.find(p => p.bot)!, me = m.find(1)!;
  for (let i = 0; i < 2; i++) {
    put(1, 13, 0);
    const b = P.shot(10, 1.65, 0, E, 0, r.id, 1, G.RIFLE);
    m.balls.push({ ...b, view: { b: 9000 + i, by: r.id, seq: 0, tick: m.ticks, at: [10, 1.65, 0], v: [0, 0, 0], gun: G.RIFLE }, team: r.team, c: r.team, rewind: REWIND });
    go({}, 12);
    assert.ok(!me.alive);
    go({}, G.ticks(G.RESPAWN) + 1);
  }
  assert.deepEqual([r.rank, r.marker.refill], [2, Math.round(G.GUNS[r.marker.gun].reload * G.QUICK)]);
});
