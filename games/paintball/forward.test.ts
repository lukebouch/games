import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { PaintballMatch, paintball } from './match.ts';
import { Kit } from './kit.ts';
import { clear, pickSpawn, type Around } from './spawns.ts';
import { centerPull, weigh } from './plan.ts';
import { Mood, temperOf } from './temper.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { judge } from './judge.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { isLarge, type World } from './world.ts';

/** A large field: the hill in the middle, each side's spawns 100 m off, and two forward spawns a side 40 m off behind a wall. */
const field = (w = 220, d = 200): World => {
  const k = new Kit({ name: 't', w, d });
  k.zone(0, 0, 0, 6, 6);
  for (let i = 0; i < 8; i++) { k.spawn(0, -100, -14 + i * 4); k.spawn(1, 100, -14 + i * 4); }
  for (const s of [0, 1] as const) { const x = s ? 40 : -40; k.box(1, 4, 60, '#fff', x * 0.75, 0, 0); k.forward(s, x, -10); k.forward(s, x, 10); k.stand(s, x * 2, 0); }
  return k.done();
};
const seeded = (s: number) => () => (s = s * 16807 % 2147483647) / 2147483647;
function setup(change: Partial<G.Settings> = {}, w = field(), n = 4) {
  const t = testMatch({ ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, w, seeded(5)) }, n, { map: 0, fill: 0, ...change }), { m } = t;
  while (m.phase.is('ready')) t.tick();
  const seq = new Map<number, number>();
  const go = (ks: Record<number, Partial<K.Control>> = {}, ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      for (const p of m.players) { const s = (seq.get(p.id) ?? 0) + 1; seq.set(p.id, s); m.input(p.id, { a: 'run', k: [K.pack(s, K.tidy({ ...K.IDLE, yaw: p.yaw, ...ks[p.id] }))] }); }
      t.tick();
    }
  };
  const put = (id: number, x: number, z: number, y = 0) => { const p = m.find(id)!; p.body = P.newBody(x, y, z, p.team); p.body.ground = true; p.trail = []; p.shield = 0; return p; };
  /** Out, and back in on the next tick. */
  const back = (id: number) => { const p = m.find(id)!; p.alive = false; p.back = 1; go(); return p; };
  const [reds, blues] = [0, 1].map(team => m.players.filter(p => p.team === team).map(p => p.id));
  return { m, go, put, back, reds, blues };
}
const TAKE = G.CENTER_TAKE;

test('a side alone in the center for eight seconds takes it, and keeps it until the other side does the same', () => {
  const { m, go, put, reds, blues } = setup();
  assert.deepEqual(m.center, { by: null });
  put(reds[0], G.CENTER - 1, 0);
  go({}, TAKE - 1);
  assert.equal(m.center!.by, null); assert.equal(m.view().center!.taker, 0);
  go();
  assert.equal(m.center!.by, 0);
  assert.deepEqual(m.view().events.filter(e => e.e === 'center').map(e => e.e === 'center' && e.by), [0]);
  // Nobody there, and it is still theirs.
  put(reds[0], -90, 0); go({}, TAKE * 2);
  assert.equal(m.center!.by, 0);
  put(blues[0], 0, G.CENTER - 1); go({}, TAKE - 1);
  assert.deepEqual(m.view().center, { by: 0, hot: 1, taker: 1 });
  go();
  assert.deepEqual(m.center, { by: 1 });
});

test('with both sides in it nobody takes it, and a moment of company starts the count again', () => {
  const { m, go, put, reds, blues } = setup();
  put(reds[0], 3, 0); put(blues[0], -3, 0); go({}, TAKE * 2);
  assert.equal(m.center!.by, null);
  put(blues[0], 90, 0); go({}, TAKE - 5);
  put(blues[0], -3, 0); go(); put(blues[0], 90, 0); go({}, TAKE - 5);
  assert.equal(m.center!.by, null);
  go({}, 5);
  assert.equal(m.center!.by, 0);
  // Outside its ring, or too far above or below it, is not in it.
  const other = setup();
  other.put(other.reds[0], G.CENTER + 1, 0); other.put(other.reds[1], 0, 0, G.CENTER_TALL + 1); other.m.find(other.reds[1])!.body.ground = false;
  other.go();
  assert.equal(other.m.view().center!.taker, undefined);
});

test('the side that holds the center comes in forward, and the other side in its base', () => {
  const { go, put, back, reds, blues } = setup();
  put(reds[0], 3, 0); go({}, TAKE);
  for (let i = 0; i < 6; i++) { const p = back(reds[1]); assert.equal(p.body.x, -40); assert.ok(p.came); }
  assert.equal(back(blues[1]).body.x, 100);
  // Before anyone holds it, and at the start, everyone is in their base.
  const fresh = setup();
  assert.ok(fresh.m.players.every(p => Math.abs(p.body.x) === 100));
  assert.equal(Math.abs(fresh.back(fresh.reds[0]).body.x), 100);
});

test('an enemy in the center, or near or in sight of every forward spawn, sends them back to base', () => {
  const { m, go, put, back, reds, blues } = setup();
  put(reds[0], 3, 0); go({}, TAKE);
  put(blues[0], 0, 5); go();
  assert.equal(m.view().center!.hot, 1);
  assert.equal(back(reds[1]).body.x, -100);
  put(blues[0], 90, 0); go();
  assert.equal(back(reds[1]).body.x, -40);
  // An enemy is close to one forward spawn, so the other is used. Both, and it is the base.
  put(blues[0], -27, -10); go();
  for (let i = 0; i < 6; i++) { const p = back(reds[1]); assert.deepEqual([p.body.x, p.body.z], [-40, 10]); }
  put(blues[1], -27, 10); go();
  assert.equal(back(reds[1]).body.x, -100);
  assert.equal(m.center!.by, 0);
});

test('forward spawns are chosen only when asked for, only a side\'s own, and only clear ones', () => {
  const w = field(), none: Around = { enemies: [], friends: [], outs: [], used: [] }, at = (x: number, z: number) => ({ x, y: 0, z, crouch: false });
  const tries = (side: number, a: Around, forward: boolean) => Array.from({ length: 40 }, () => pickSpawn(w, side, a, Math.random, forward));
  assert.ok(tries(0, none, false).every(s => s.x === -100));
  assert.ok(tries(0, none, true).every(s => s.x === -40) && tries(1, none, true).every(s => s.x === 40));
  assert.equal(new Set(tries(0, none, true).map(s => s.z)).size, 2);
  const [a, b] = w.forward.filter(s => s.side === 0);
  // Behind a wall but close, and far off but in sight.
  assert.ok(!clear(w, a, { ...none, enemies: [at(-27, a.z)] }) && !clear(w, a, { ...none, enemies: [at(-40, a.z - 40)] }) && clear(w, a, { ...none, enemies: [at(0, 0)] }));
  assert.ok(tries(0, { ...none, enemies: [at(-27, a.z)] }, true).every(s => s === b));
  assert.ok(tries(0, { ...none, enemies: [at(-40, 0)] }, true).every(s => s.x === -100));
});

test('from a forward spawn a gun can be changed for five seconds, or until six metres off, or the first shot', () => {
  const start = () => { const s = setup(); s.put(s.reds[0], 3, 0); s.go({}, TAKE); const p = s.back(s.reds[1]); return { ...s, p, picks: () => !!s.m.viewFor(p.id).pick }; };
  const still = start();
  still.go({ [still.p.id]: { b: K.holding(G.SNIPER) } }, G.FORWARD_PICK - 2);
  assert.ok(still.picks()); assert.equal(still.p.marker.gun, G.SNIPER);
  still.go({ [still.p.id]: { b: K.holding(G.PISTOL) } }, 3);
  assert.ok(!still.picks()); assert.equal(still.p.marker.gun, G.PISTOL);
  still.go({ [still.p.id]: { b: K.holding(G.RIFLE) } }, 3);
  assert.equal(still.p.marker.gun, G.PISTOL);
  const moved = start(), id = moved.p.id;
  let n = 0;
  while (moved.picks()) { moved.go({ [id]: { fwd: 1 } }); n++; }
  const gone = Math.hypot(moved.p.body.x + 40, moved.p.body.z - moved.p.came!.z);
  assert.ok(n < G.FORWARD_PICK && gone > G.FORWARD_STRAY && gone < G.FORWARD_STRAY + 0.5, `${n} ${gone}`);
  const fired = start();
  fired.go({ [fired.p.id]: { b: K.FIRE } });
  assert.ok(!fired.picks());
  // In a base nothing has changed: out of the door and it is over.
  const home = setup(), q = home.back(home.reds[0]);
  assert.equal(q.came, null); home.go(); assert.ok(!home.m.viewFor(q.id).pick);
});

test('on the hill, coming in forward costs a longer wait, and only for those who went out while they could', () => {
  const out = (mode: number) => {
    const { m, go, put, reds, blues } = setup({ mode, respawn: 5 });
    put(reds[0], 8, 8); go({}, TAKE);
    // Blue splats red well away from everything, then goes home.
    put(blues[0], -60, 80); const p = put(reds[1], -57, 80);
    go({ [blues[0]]: { b: K.FIRE, yaw: -Math.PI / 2 } }); go({}, 12);
    assert.ok(!p.alive);
    put(blues[0], 90, 80);
    let n = 12; while (!p.alive) { go(); n++; }
    return { m, go, put, reds, blues, p, secs: Math.round(n / 60) };
  };
  const battle = out(G.TEAM_BATTLE), hill = out(G.CAPTURE_HILL);
  assert.deepEqual([battle.secs, battle.p.body.x], [5, -40]);
  assert.deepEqual([hill.secs, hill.p.body.x], [5 + G.FORWARD_WAIT / 60, -40]);
  // Out while the other side was in the center: the usual wait, and the base, even if the way is clear by then.
  const { m, go, put, reds, blues, p } = hill;
  put(blues[1], 0, 5); put(blues[0], -60, 80); put(reds[1], -57, 80);
  go({ [blues[0]]: { b: K.FIRE, yaw: -Math.PI / 2 } }); go({}, 12);
  assert.ok(!p.alive && !p.late && m.center!.by === 0);
  put(blues[1], 90, 0); put(blues[0], 90, 80);
  let n = 12; while (!p.alive) { go(); n++; }
  assert.deepEqual([Math.round(n / 60), p.body.x], [5, -100]);
});

test('only large maps on teams have a center, and not Elimination', () => {
  assert.equal(setup({}, field(64, 56)).m.center, null);
  for (const [mode, has] of [[G.TEAM_BATTLE, true], [G.CAPTURE_HILL, true], [G.CAPTURE_FLAG, true], [G.ELIMINATION, false], [G.FREE_FOR_ALL, false], [G.KING_HILL, false]] as const) {
    const { m } = setup({ mode });
    assert.equal(!!m.center, has, `${mode}`); assert.equal(!!m.view().center, has);
  }
});

test('every large map has forward spawns for both sides, well short of the hill, and the others have none', () => {
  MAPS.forEach((map, i) => {
    const w = worldOf(i), z = w.zone;
    if (!isLarge(w)) { assert.equal(w.forward.length, 0, w.name); return; }
    for (const side of [0, 1]) assert.ok(w.forward.filter(s => s.side === side).length >= 4, w.name);
    for (const s of w.forward) {
      assert.ok(Math.hypot(s.x - z.x, s.z - z.z) > G.CENTER + 5, `${w.name}: ${s.x}, ${s.z}`);
      // They face the hill, give or take.
      const to = Math.atan2(s.x - z.x, s.z - z.z), off = Math.abs(Math.atan2(Math.sin(s.yaw - to), Math.cos(s.yaw - to)));
      assert.ok(off < 0.1, `${w.name}: ${s.x}, ${s.z} faces ${s.yaw}`);
    }
    assert.ok(map.level.pieces.some(p => p.piece === 'forward-spawn'));
  });
});

test('forward spawns that play badly are judged so', () => {
  const small = judge({ name: 't', w: 40, d: 40, pieces: [{ piece: 'hill-zone', x: 15, z: 15 }, { piece: 'forward-spawn', x: 0, z: 0 }] }).filter(p => p.check === 'forward');
  assert.deepEqual(small.map(p => p.text), ['Only a large map has forward spawns. Take them out, or make the map larger.']);
  const large = (...pieces: { piece: string; x: number; z: number; set?: Record<string, unknown> }[]) => judge({ name: 't', w: 220, d: 200, pieces: [{ piece: 'hill-zone', x: 0, z: 0 }, { piece: 'spawn-base', x: -90, z: 0, turn: 3 }, { piece: 'spawn-base', x: 90, z: 0, turn: 1, set: { team: 'blue' } }, ...pieces] }).filter(p => p.check === 'forward').map(p => p.text).join('\n');
  const said = large({ piece: 'forward-spawn', x: -20, z: 0 }, { piece: 'forward-spawn', x: -50, z: 0, set: { team: 'blue' } }, { piece: 'forward-spawn', x: 90, z: 0, set: { team: 'blue' } });
  assert.match(said, /red side has 1 forward spawn and needs at least 4/);
  assert.match(said, /red forward spawn at -20, 0 can see the hill/);
  assert.match(said, /red forward spawn at -20, 0 is only 20 m from the hill/);
  assert.match(said, /blue forward spawn at -50, 0 is nearer the other side's base than its own/);
  assert.match(said, /blue forward spawn at 90, 0 is inside a base/);
  assert.match(said, /can see each other/);
});

test('robots want the center where it is played, more while it is not theirs', () => {
  assert.deepEqual([centerPull(null, 0), centerPull({ by: null }, 0), centerPull({ by: 1 }, 0), centerPull({ by: 0 }, 0)], [0, 0.5, 0.5, 0.15]);
  const t = temperOf(seeded(3)), now = { teams: true, hill: false, sniper: false, sentry: false, dare: 0.5, mate: true, burnt: null, taken: {} };
  assert.equal(weigh(t, new Mood(), now).hill, 0);
  assert.ok(weigh(t, new Mood(), { ...now, center: 0.5 }).hill > 0);
  const hill = weigh(t, new Mood(), { ...now, hill: true }).hill;
  assert.equal(weigh(t, new Mood(), { ...now, hill: true, center: 0.5 }).hill, hill);
});
