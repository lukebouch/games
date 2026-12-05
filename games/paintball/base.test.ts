import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import * as Gear from './gear.ts';
import { Kit } from './kit.ts';
import * as N from './nav.ts';
import { PaintballMatch, paintball } from './match.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { baseAt } from './world.ts';
import { testMatch } from '../../kit/testing/match.ts';

const E = -Math.PI / 2;
const yard = () => { const k = new Kit({ name: 't', w: 64, d: 56 }); k.zone(0, 0, 20, 6, 6); k.base(0, -20, 0, 'e'); k.base(1, 20, 0, 'w'); return k.done(); };
function setup(change: Partial<G.Settings> = {}, n = 2) {
  const w = yard(), t = testMatch({ ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, w, () => 0.4) }, n, { map: 0, fill: 0, mode: G.TEAM_BATTLE, ...change }), { m } = t, seq = new Map<number, number>();
  const go = (ks: Record<number, Partial<K.Control>> = {}, ticks = 1) => { for (let i = 0; i < ticks; i++) { for (const p of m.players) { const s = (seq.get(p.id) ?? 0) + 1; seq.set(p.id, s); m.input(p.id, { a: 'run', k: [K.pack(s, K.tidy({ ...K.IDLE, yaw: p.yaw, b: K.holding(p.marker.gun), ...ks[p.id] }))] }); } t.tick(); } };
  const put = (p: (typeof m.players)[number], x: number, z: number) => { p.body = P.newBody(x, 0, z, p.team); p.body.ground = true; p.trail = []; p.shield = 0; return p; };
  return { w, m, go, put, t };
}
const play = (s: ReturnType<typeof setup>) => { while (s.m.phase.is('ready')) s.go(); };
/** As `play`, with everyone having moved already, so bases count them from the start. */
const begun = (s: ReturnType<typeof setup>) => { play(s); for (const p of s.m.players) p.moved = true; };

test('every map has a base for each side, all spawns are in it, and its own can walk out without the other getting in', () => {
  MAPS.forEach((_, i) => {
    const w = worldOf(i), nav = N.buildNav(w), hill = N.nodeAt(nav, w.zone.x, w.zone.y, w.zone.z);
    assert.deepEqual([...new Set(w.bases.map(b => b.side))].sort(), [0, 1]);
    for (const s of w.spawns) {
      assert.equal(baseAt(w, s.x, s.y, s.z)?.side, s.side, w.name);
      const go = (side: number) => { const it = N.pathSteps(nav, N.nodeAt(nav, s.x, s.y, s.z), hill, undefined, side); for (;;) { const r = it.next(); if (r.done) return r.value; } };
      assert.ok(go(s.side), w.name);
      // However hard they run at it, from every side.
      for (let a = 0; a < 12; a++) {
        const q = baseAt(w, s.x, s.y, s.z)!, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, b = P.newBody(cx + Math.sin(a * 0.52) * 9, q.y0, cz + Math.cos(a * 0.52) * 9, 1 - s.side);
        if (Math.abs(b.x) > w.w / 2 - G.EDGE || Math.abs(b.z) > w.d / 2 - G.EDGE || !P.fits(w, b.x, b.y, b.z) || baseAt(w, b.x, b.y, b.z)) continue;
        for (let t = 0; t < 200; t++) { P.step(w, b, K.tidy({ ...K.IDLE, fwd: 1, b: t % 40 < 5 ? K.JUMP : 0, yaw: Math.atan2(b.x - cx, b.z - cz) })); assert.ok(!baseAt(w, b.x, b.y, b.z), `${w.name}: got in at ${b.x}, ${b.z}`); }
      }
    }
  });
});

test('a doorway lets its own side through, and without teams everyone', () => {
  const w = yard(), q = w.bases[1];
  for (const [side, through] of [[1, true], [0, false], [G.SOLO, true]] as const) {
    const b = P.newBody(q.x0 - 3, 0, -2.6, side);
    for (let t = 0; t < 60; t++) P.step(w, b, K.tidy({ ...K.IDLE, fwd: 1, yaw: E }));
    assert.equal(!!baseAt(w, b.x, b.y, b.z), through);
  }
});

test('paint and grenades go neither in nor out, and walls still take paint', () => {
  const w = yard(), q = w.bases[1], fly = (x: number, z: number, yaw: number) => { const b = P.shot(x, 1.6, z, yaw, 0, 1, 1, G.SNIPER); for (;;) { const r = P.stepBall(w, b); if (r) return { r, x: b.x }; } };
  const into = fly(q.x0 - 4, -2.6, E), out = fly(q.x0 + 2, -2.6, -E);
  for (const s of [into, out]) { assert.equal(s.r, 'gone'); assert.ok(Math.abs(s.x - q.x0) < 1e-6); }
  assert.ok(fly(q.x0 - 4, -4.1, E).r !== 'gone');
  for (const [x, yaw, inside] of [[q.x0 - 3, E, false], [q.x0 + 2, -E, true]] as const) {
    const n = Gear.toss(P.newBody(x, 0, -2.6), K.tidy({ ...K.IDLE, yaw, pitch: -0.2 }), 1, 1);
    while (!Gear.stepNade(w, n)) assert.equal(!!baseAt(w, n.x, 0, n.z), inside);
  }
  assert.equal(Gear.placeFor(w, { ...P.newBody(q.x0 - 0.8, 0, -2.6), ground: true }, E), null);
});

test('nobody is hurt in a base, with or without teams, and what is left of the shield waits for them to leave', () => {
  for (const mode of [G.TEAM_BATTLE, G.FREE_FOR_ALL]) {
    const s = setup({ mode }); play(s);
    const [a, b] = s.m.players, q = s.w.bases[(b.team as number) === 0 ? 0 : 1];
    s.put(a, 0, 0); s.put(b, (q.x0 + q.x1) / 2, 0);
    s.m.nades.push({ id: 900, by: a.id, x: q.x0 - 0.3, y: 0.5, z: -2.6, vx: 0, vy: 0, vz: 0, t: 1 });
    b.body.z = -2.6; b.body.x = q.x0 + 0.5; s.go({}, 3);
    assert.ok(b.alive);
    b.shield = 50; s.go({}, 30); assert.equal(b.shield, 50);
    s.go({ [b.id]: { b: K.FIRE } }); assert.equal(b.shield, 50);
    b.body = P.newBody(0, 0, 10, b.team); s.go({}, 10); assert.ok(b.shield < 50);
  }
});

test('a gun is chosen in the countdown, in the base until leaving it, and while out, and not otherwise', () => {
  const s = setup(), [a, b] = s.m.players, pick = (g: G.Gun, n = 1) => s.go({ [a.id]: { b: K.holding(g) } }, n);
  pick(G.SNIPER); assert.deepEqual([a.marker.gun, s.m.viewFor(a.id).pick], [G.SNIPER, 1]);
  play(s);
  pick(G.RIFLE); assert.equal(a.marker.gun, G.RIFLE);
  s.put(a, 0, 0); s.go(); assert.equal(s.m.viewFor(a.id).pick, undefined);
  pick(G.SNIPER, 3); assert.equal(a.marker.gun, G.RIFLE);
  s.put(b, -3, 0); s.go({}, 2); s.put(b, -3, 0); s.go({ [b.id]: { b: K.FIRE, yaw: E } }); s.go({}, 12);
  assert.ok(!a.alive);
  pick(G.SNIPER); assert.equal(s.m.viewFor(a.id).gun, G.SNIPER);
  for (let i = 0; i < 400 && !a.alive; i++) pick(G.SNIPER);
  assert.ok(a.alive && (a.marker.gun as number) === G.SNIPER && a.marker.ammo === G.GUNS[G.SNIPER].hopper);
  pick(G.PISTOL); assert.equal(a.marker.gun, G.PISTOL);
  pick(G.SNIPER); assert.equal(a.marker.gun, G.SNIPER);
  // Firing doesn't stop it while they are still in their base.
  s.go({ [a.id]: { b: K.FIRE | K.holding(G.SNIPER) } }); pick(G.RIFLE); assert.equal(a.marker.gun, G.RIFLE);
});

test('with teams, coming back into their own base lets them change gun again', () => {
  const s = setup(), [a] = s.m.players, pick = (g: G.Gun, n = 1) => s.go({ [a.id]: { b: K.holding(g) } }, n), q = s.w.bases.find(b => b.side === a.team)!;
  play(s);
  s.put(a, 0, 0); s.go(); pick(G.SNIPER, 3); assert.equal(a.marker.gun, G.RIFLE);
  s.put(a, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2); s.go(); assert.equal(s.m.viewFor(a.id).pick, 1);
  pick(G.SNIPER); assert.equal(a.marker.gun, G.SNIPER);
  s.put(a, 0, 0); s.go(); assert.equal(s.m.viewFor(a.id).pick, undefined);
  pick(G.PISTOL, 3); assert.equal(a.marker.gun, G.SNIPER);
});

test('in Elimination, which has no bases, a gun can be changed for the first seconds of play, until they fire', () => {
  for (const mode of [G.ELIMINATION, G.LAST_STANDING]) {
    const s = setup({ mode }), [a] = s.m.players, pick = (g: G.Gun, n = 1) => s.go({ [a.id]: { b: K.holding(g) } }, n);
    // Out in the open, with no shield.
    play(s); s.put(a, 0, 0); s.go();
    pick(G.SNIPER); assert.deepEqual([a.marker.gun, s.m.viewFor(a.id).pick], [G.SNIPER, 1]);
    s.go({ [a.id]: { b: K.FIRE | K.holding(G.SNIPER) } }); assert.equal(s.m.viewFor(a.id).pick, undefined);
    pick(G.RIFLE, 3); assert.equal(a.marker.gun, G.SNIPER);
  }
  const s = setup({ mode: G.ELIMINATION }), [a] = s.m.players, pick = (g: G.Gun, n = 1) => s.go({ [a.id]: { b: K.holding(g) } }, n);
  play(s); s.put(a, 0, 0);
  s.go({}, G.ticks(G.OPENING_CHOICE) - 3); pick(G.PISTOL); assert.equal(a.marker.gun, G.PISTOL);
  s.go({}, 3); assert.equal(s.m.viewFor(a.id).pick, undefined);
  pick(G.SNIPER, 3); assert.equal(a.marker.gun, G.PISTOL);
});

test('without teams, a base gives no second choice', () => {
  const s = setup({ mode: G.FREE_FOR_ALL }), [a] = s.m.players, pick = (g: G.Gun, n = 1) => s.go({ [a.id]: { b: K.holding(g) } }, n), q = s.w.bases[0];
  play(s);
  s.put(a, 0, 0); s.go(); s.put(a, (q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2); s.go();
  pick(G.SNIPER, 3); assert.equal(a.marker.gun, G.RIFLE);
});

// ---- How long anyone may stay

const middle = (q: { x0: number; x1: number; z0: number; z1: number }) => [(q.x0 + q.x1) / 2, (q.z0 + q.z1) / 2] as const;
const inBase = (s: ReturnType<typeof setup>, p: P.Body) => !!baseAt(s.w, p.x, p.y, p.z);

test('a base puts out whoever stays too long, counts the last of it down for them, and stays shut until some of it is back', () => {
  const s = setup(), [a] = s.m.players, q = s.w.bases.find(b => b.side === a.team)!, [cx, cz] = middle(q);
  begun(s);
  s.go({}, G.BASE_STAY - G.BASE_WARN - 1);
  assert.equal(s.m.viewFor(a.id).stay, undefined);
  s.go(); assert.equal(s.m.viewFor(a.id).stay, G.BASE_WARN);
  s.go({}, G.BASE_WARN - 1); assert.ok(inBase(s, a.body) && s.m.viewFor(a.id).stay === 1);
  s.go({}, 2);
  assert.ok(!inBase(s, a.body) && P.fits(s.w, a.body.x, a.body.y, a.body.z) && a.alive);
  assert.ok(Math.hypot(a.body.x - cx, a.body.z - cz) < 8, 'just outside its walls');
  const own = s.m.viewFor(a.id);
  assert.deepEqual([own.stay, own.me!.side], [undefined, G.NOBODY]);
  assert.ok(own.shut! > G.BASE_LEAST / G.BASE_BACK - 5);
  // The doorway is a wall to them now, as it is to the other side, until enough is back.
  const run = (n: number) => { for (let i = 0; i < n; i++) s.go({ [a.id]: { fwd: 1, yaw: a.team === G.RED ? -E : E } }); };
  const door = () => { a.body = P.newBody(a.team === G.RED ? q.x1 + 3 : q.x0 - 3, 0, -2.6, a.body.side); a.body.ground = true; };
  door(); run(120); assert.ok(!inBase(s, a.body));
  door(); s.go({}, G.BASE_LEAST / G.BASE_BACK - 125); assert.ok(a.barred && s.m.viewFor(a.id).shut! <= 5);
  s.go({}, 6); assert.deepEqual([a.barred, s.m.viewFor(a.id).shut, a.body.side], [false, undefined, a.team]);
  run(60); assert.ok(inBase(s, a.body));
  // Only what came back is theirs to spend.
  s.go({}, G.BASE_LEAST + 30); assert.ok(!inBase(s, a.body) && a.barred);
});

test('stepping out and straight back in gives next to nothing back, and a long time away gives all of it', () => {
  const s = setup(), [a] = s.m.players, [cx, cz] = middle(s.w.bases.find(b => b.side === a.team)!);
  begun(s);
  s.go({}, G.BASE_STAY - 120); assert.equal(a.stay, 120);
  s.put(a, 0, 0); s.go({}, 30); assert.equal(Math.round(a.stay), 130);
  s.put(a, cx, cz); s.go({}, 129); assert.ok(inBase(s, a.body) && !a.barred);
  s.go({}, 3); assert.ok(!inBase(s, a.body) && a.barred);
  s.put(a, 0, 0); s.go({}, G.BASE_STAY / G.BASE_BACK + 5); assert.equal(a.stay, G.BASE_STAY);
  s.put(a, cx, cz); s.go({}, G.BASE_STAY - 1); assert.ok(inBase(s, a.body));
});

test('a splat gives all of it back, being away stops the count, and a life lost to being away gives back only enough to walk out', () => {
  const s = setup(), [a, b] = s.m.players, back = () => { for (let i = 0; i < 400 && !a.alive; i++) s.go(); assert.ok(a.alive && inBase(s, a.body)); };
  begun(s);
  s.go({}, G.BASE_STAY - 60);
  s.t.leave(a.id); s.go({}, G.GRACE); assert.ok(a.alive && inBase(s, a.body)); assert.equal(a.stay, 60);
  s.go({}, 2); assert.ok(!a.alive);
  s.t.join(a.id, 0); back();
  assert.equal(a.stay, G.BASE_LEAST - 1);
  s.go({}, G.BASE_LEAST); assert.ok(!inBase(s, a.body) && a.barred);
  s.put(a, 0, 0); s.put(b, -3, 0); s.go({}, 2); s.put(b, -3, 0); s.go({ [b.id]: { b: K.FIRE, yaw: E } }); s.go({}, 12);
  assert.ok(!a.alive); back();
  assert.deepEqual([a.stay, a.barred, a.body.side], [G.BASE_STAY - 1, false, a.team]);
});

test('without teams a base is no place to hide either', () => {
  const s = setup({ mode: G.FREE_FOR_ALL }), [a, b] = s.m.players, [cx, cz] = middle(s.w.bases[0]);
  begun(s);
  s.put(a, cx, cz); s.put(b, 0, 0); s.go({}, G.BASE_STAY + 1);
  assert.ok(!inBase(s, a.body) && a.barred && !b.barred);
  assert.equal(b.body.side, G.SOLO);
});

test('what the browser predicts through being put out is what the server does', () => {
  const s = setup(), [a] = s.m.players;
  begun(s);
  s.go({}, G.BASE_STAY);
  const me = { ...s.m.viewFor(a.id).me! }, k = K.tidy({ ...K.IDLE, yaw: a.yaw, b: K.holding(a.marker.gun) });
  assert.ok(inBase(s, me) && me.side === G.NOBODY);
  for (let i = 0; i < 20; i++) {
    P.step(s.w, me, k, me.gun); s.go();
    assert.deepEqual([me.x, me.y, me.z], [a.body.x, a.body.y, a.body.z]);
  }
  assert.ok(!inBase(s, me));
});

test('on every map, whoever is put out of a base has room to stand and a way to the hill round it, and its own side is left alone', () => {
  MAPS.forEach((_, i) => {
    const w = worldOf(i), nav = N.buildNav(w), hill = N.nodeAt(nav, w.zone.x, w.zone.y, w.zone.z);
    for (const sp of w.spawns) {
      const b = P.newBody(sp.x, sp.y, sp.z, G.NOBODY), own = P.newBody(sp.x, sp.y, sp.z, sp.side);
      P.putOut(w, own); assert.deepEqual([own.x, own.y, own.z], [sp.x, sp.y, sp.z]);
      P.step(w, b, K.IDLE);
      assert.ok(!baseAt(w, b.x, b.y, b.z) && P.fits(w, b.x, b.y, b.z), `${w.name}: put at ${b.x}, ${b.y}, ${b.z}`);
      assert.ok(Math.hypot(b.x - sp.x, b.z - sp.z) < 14, `${w.name}: put ${Math.hypot(b.x - sp.x, b.z - sp.z)} m away`);
      for (let t = 0; t < 120; t++) P.step(w, b, K.IDLE);
      assert.ok(b.ground && !baseAt(w, b.x, b.y, b.z), w.name);
      const it = N.pathSteps(nav, N.nodeAt(nav, b.x, b.y, b.z), hill, undefined, G.NOBODY);
      let r = it.next(); while (!r.done) r = it.next();
      assert.ok(r.value, `${w.name}: no way to the hill from ${b.x}, ${b.z}`);
    }
  });
});

test('nobody is counted until they first move or fire, so loading or reading the menu costs nothing', () => {
  const s = setup(), [a] = s.m.players;
  play(s);
  s.go({}, G.BASE_STAY * 2);
  assert.ok(inBase(s, a.body) && !a.barred); assert.equal(a.stay, G.BASE_STAY);
  // Choosing a gun is neither.
  s.go({ [a.id]: { b: K.holding(G.SNIPER) } }, 5); assert.equal(a.stay, G.BASE_STAY);
  s.go({ [a.id]: { b: K.JUMP } }); s.go({}, G.BASE_STAY);
  assert.ok(!inBase(s, a.body) && a.barred);
});
