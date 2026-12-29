import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { Kit } from '../../engine/kit.ts';
import { judge } from './judge.ts';
import { guideOf } from '../../engine/nav.ts';
import { PaintballMatch } from './match.ts';
import { MAPS, worldOf } from './maps/index.ts';
import type { World } from '../../engine/world.ts';
import { begin, matchOn, place, seeded } from './testing/match.ts';

mock.method(performance, 'now', () => 0);
const yard = () => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  k.base(0, -20, 0, 'e');
  k.base(1, 20, 0, 'w');
  k.stand(0, -10, -15);
  k.stand(1, 10, 15);
  k.box(4, 3, 4, '#fff', 0, 0, -20);
  return k.done();
};
function setup(n = 2, change: Partial<G.Settings> = {}, w: World = yard(), seed = 5) {
  const t = matchOn(w, n, { mode: G.CAPTURE_FLAG, fill: 0, ...change }, seeded(seed));
  const { m } = t;
  begin(t);
  const go = (n = 1) => {
    for (let i = 0; i < n; i++) t.tick();
  };
  const put = (p: { id: number }, x: number, z: number, y = 0) => {
    const q = place(m.find(p.id)!, x, z, y);
    go();
    return q;
  };
  const side = (s: number, i = 0) => m.players.filter(p => p.team === s)[i];
  const did = () => m.view().events.flatMap(e => (e.e === 'flag' ? [`${e.did} ${e.of} ${e.by}`] : []));
  const [red, blue] = [side(0), side(1)];
  const [rf, bf] = m.flags!.list;
  m.view();
  return {
    ...t,
    m,
    go,
    put,
    side,
    did,
    red,
    blue,
    rf,
    bf,
    splat: (a: { id: number }, b: { id: number }) => {
      const p = m.find(a.id)!;
      const q = m.find(b.id)!;
      put(p, q.body.x - 3, q.body.z);
      t.input(p.id, { a: 'run', k: [K.pack(p.inbox.ack + 1, K.tidy({ ...K.IDLE, b: K.FIRE, yaw: -Math.PI / 2 }))] });
      go(14);
      assert.ok(!q.alive);
    },
  };
}

test('bringing their flag home earns match points', () => {
  const { put, red } = setup();
  put(red, 10, 15);
  put(red, -10, -15);
  assert.equal(red.points, G.POINTS.cap);
});

test('a flag taken to your own stand scores, and goes back to its own', () => {
  const { m, go, put, did, red, bf } = setup();
  put(red, 10, 15);
  assert.deepEqual([bf.state, bf.by, m.tally], ['carried', red.id, [0, 0]]);
  assert.deepEqual(did(), [`take 1 ${red.id}`]);
  put(red, 0, 0);
  assert.deepEqual([bf.x, bf.z], [0, 0]);
  put(red, -10, -15);
  assert.deepEqual([bf.state, bf.x, bf.z, m.tally, red.caps], ['home', 10, 15, [1, 0], 1]);
  assert.deepEqual(did(), [`score 1 ${red.id}`]);
  go(60);
  assert.deepEqual(m.tally, [1, 0]);
  const v = m.view();
  assert.deepEqual(
    [v.teams, v.flags![1], v.players.find(p => p.id === red.id)!.score],
    [[1, 0], { state: 'home', p: [10, 0, 15] }, 1],
  );
});

test('it does not count while your own flag is away', () => {
  const { m, go, put, red, blue } = setup();
  put(red, 10, 15);
  put(blue, -10, -15);
  put(red, -10, -15);
  put(blue, 10, 15);
  assert.deepEqual(m.tally, [0, 0]);
  put(blue, 0, 10);
  m.flags!.drop(blue);
  put(blue, 0, 0);
  // Touching it doesn't send it home: only time does.
  put(red, 0, 10);
  assert.equal(m.flags!.list[0].state, 'dropped');
  put(red, -10, -15);
  assert.deepEqual(m.tally, [0, 0]);
  put(red, -10, -5);
  go(G.FLAG_HOME);
  assert.equal(m.flags!.list[0].state, 'home');
  put(red, -10, -15);
  assert.deepEqual(m.tally, [1, 0]);
});

test('a splatted carrier drops it, the other side may take it up again, and its own side can only wait', () => {
  const { go, put, did, side, red, blue, bf, splat, m } = setup(4);
  const mate = side(0, 1);
  put(red, 10, 15);
  put(red, 0, 5);
  did();
  splat(blue, red);
  // Whoever splatted them is out of reach of it.
  assert.deepEqual([bf.state, bf.x, bf.z, did()], ['dropped', 0, 5, [`drop 1 ${red.id}`]]);
  assert.ok(m.view().flags![1].left! < 20 && m.tally[1] === 0);
  put(mate, 0, 5.5);
  assert.equal(bf.by, mate.id);
  m.flags!.drop(mate);
  put(mate, -20, 0);
  put(blue, 0, 5);
  assert.deepEqual([bf.state, bf.x], ['dropped', 0]);
  go();
  assert.equal(blue.caps, 0);
});

test('a dropped flag goes home by itself', () => {
  const { go, put, did, m, red, bf } = setup();
  put(red, 10, 15);
  put(red, 0, 5);
  m.flags!.drop(red);
  put(red, 0, -10);
  did();
  go(G.FLAG_HOME - 2);
  assert.equal(bf.state, 'dropped');
  go();
  assert.equal(bf.state, 'home');
  assert.deepEqual(did(), ['home 1 0']);
});

test('it falls to whatever is below', () => {
  const { put, m, red, bf } = setup();
  put(red, 10, 15);
  put(red, 0, -20, 4);
  m.flags!.drop(red);
  assert.ok(Math.abs(bf.y - 3) < 1e-6, String(bf.y));
});

test('a base is no place for one, taking one ends a shield, and those who leave let go', () => {
  const { put, m, leave, remove, join, red, side, bf, blue, rf, did } = setup(4);
  red.shield = 100;
  red.body = P.newBody(10, 0, 15, 0);
  m.tick();
  assert.deepEqual([bf.by, red.shield], [red.id, 0]);
  put(red, -14, 2);
  did();
  put(red, -18, 2);
  assert.deepEqual([bf.state, bf.by, bf.x, bf.z, m.tally, did()], ['home', 0, 10, 15, [0, 0], [`home 1 ${red.id}`]]);
  const mate = side(0, 1);
  put(mate, 10, 15);
  put(mate, -14, 2);
  assert.equal(bf.by, mate.id);
  leave(mate.id);
  assert.equal(bf.state, 'dropped');
  join(mate.id);
  m.tick();
  assert.equal(bf.by, mate.id);
  remove(mate.id);
  assert.equal(bf.state, 'dropped');
  put(blue, -10, -15);
  assert.equal(rf.by, blue.id);
  remove(blue.id);
  assert.equal(rf.state, 'dropped');
});

test('overtime: a flag that is out when time is up plays on until it is home, one way or the other', () => {
  const timeUp = (m: PaintballMatch) => {
    m.phase.left = 1;
    m.tick();
  };
  // Carried home: the capture counts, and that is the end.
  let s = setup();
  s.put(s.red, 10, 15);
  timeUp(s.m);
  s.go(120);
  assert.ok(s.m.phase.is('play') && s.m.overtime && s.m.view().overtime === 1);
  s.put(s.red, -10, -15);
  assert.ok(s.m.phase.is('over'));
  assert.deepEqual(s.m.tally, [1, 0]);
  s.tick(400);
  assert.equal(s.m.result, 'Red wins at Paintball!');
  // Dropped: its carrier is out for good, and it ends when the flag goes home.
  s = setup();
  s.put(s.red, 10, 15);
  timeUp(s.m);
  s.splat(s.blue, s.red);
  assert.deepEqual([s.bf.state, s.m.viewFor(s.red.id).out, s.m.phase.name], ['dropped', 'splat', 'play']);
  s.go(G.FLAG_HOME);
  assert.deepEqual([s.bf.state, s.m.phase.name], ['home', 'over']);
  // Both at home: no overtime, though the score is level.
  s = setup();
  timeUp(s.m);
  assert.ok(s.m.phase.is('over') && !s.m.overtime);
});

test('a level needs a fair stand for each side', () => {
  const { level } = MAPS[0];
  const of = (pieces: typeof level.pieces) => {
    // Nothing else of a level matters here, and a walker all over it is slow.
    return judge({ ...level, pieces: [...pieces, { piece: 'room', x: 0, z: -30, y: -9 }] })
      .filter(p => p.check === 'flags')
      .map(p => p.text)
      .join();
  };
  const rest = level.pieces.filter(p => p.piece !== 'flag-stand');
  const [r, b] = level.pieces.filter(p => p.piece === 'flag-stand');
  assert.match(of([...rest, r]), /blue side has 0 flag stands/);
  assert.match(of([...rest, r, { ...b, x: 0, z: 14 }]), /must be within/);
  assert.match(of([...rest, r, { ...b, x: 46, z: 44 }]), /6 m of a base/);
});

test('robots whose flag is taken nearly all go after whoever has it', async () => {
  const w = yard();
  while (!guideOf(w, 200)) await new Promise(f => setTimeout(f, 11));
  const { m, go, put, red, bf } = setup(1, { fill: 3 }, w);
  const crew = (
    m as unknown as { crew: { about(p: unknown): { facts(): { mind: { errand: string | null } } } | undefined } }
  ).crew;
  go(G.ticks(2));
  put(red, 10, 15);
  red.shield = 1e6;
  assert.equal(bf.state, 'carried');
  const blue = () => m.players.filter(p => p.team === 1 && p.bot && p.alive);
  let most = 0;
  for (let i = 0; i < G.ticks(2); i++) {
    red.shield = 1e6;
    go();
    most = Math.max(most, blue().filter(p => crew.about(p)?.facts().mind.errand === 'chase').length);
  }
  // On a side this small, all but whoever leads their own raid. Bigger sides send most, nearest first, and keep the
  // raid going.
  assert.ok(most >= blue().length - 1, `${most} of ${blue().length} went after them`);
});
test('robots go for the flag on every map, and bring some home', async () => {
  let taken = 0;
  let caps = 0;
  for (let i = 0; i < MAPS.length; i++) {
    if (!G.canPlay(i, G.CAPTURE_FLAG)) continue;
    const w = worldOf(i);
    while (!guideOf(w, 200)) await new Promise(f => setTimeout(f, 11));
    let here = 0;
    for (const seed of [3, 4]) {
      const { m } = setup(1, { fill: 3, minutes: 3 }, w, seed);
      for (let t = 0; t < 180 * 60 && !m.phase.is('over'); t++) {
        m.tick();
        if (t % 2) here += m.view().events.filter(e => e.e === 'flag' && e.did === 'take').length;
      }
      caps += m.tally[0] + m.tally[1];
    }
    assert.ok(here, `${w.name}: nobody took one`);
    taken += here;
  }
  assert.ok(caps >= 2, `${caps} of ${taken} came home`);
});

test('a gun put down shows where it lies until its owner is splatted, and they come back with it', () => {
  const { m, input, go, put, red, blue, splat } = setup();
  const q = put(red, 0, 0);
  input(red.id, { a: 'run', k: [K.pack(q.inbox.ack + 1, K.tidy({ ...K.IDLE, b: K.DROP }))] });
  go();
  const v = m.view();
  const me = v.players.find(p => p.id === red.id)!;
  assert.deepEqual(
    v.guns?.map(g => g.by),
    [red.id],
  );
  assert.ok(me.f & K.UNARMED);
  splat(blue, red);
  assert.equal(m.view().guns, undefined);
  while (!red.alive) go();
  assert.equal(red.weapon.down, undefined);
});

test('their own base gives them a new gun, and takes away the one they put down', () => {
  const { m, input, go, put, red } = setup();
  const q = put(red, -10, 0);
  input(red.id, { a: 'run', k: [K.pack(q.inbox.ack + 1, K.tidy({ ...K.IDLE, b: K.DROP }))] });
  go();
  assert.ok(red.weapon.down);
  red.weapon.ammo = 3;
  put(red, -20, 0);
  assert.equal(red.weapon.down, undefined);
  assert.equal(red.weapon.ammo, red.weapon.hopper);
  assert.equal(m.view().guns, undefined);
});

test('whoever carries a flag is slowed for just as long as they have it', () => {
  const { m, go, put, red, blue, rf, bf, splat } = setup();
  const laden = () => [red, blue].map(p => !!m.find(p.id)!.weapon.laden);
  const take = () => {
    put(red, bf.x, bf.z);
    assert.equal(bf.by, red.id);
    assert.deepEqual(laden(), [true, false]);
    assert.equal(m.viewFor(red.id).me!.laden, true, 'their browser is told');
  };
  take();
  put(red, rf.x, rf.z);
  assert.equal(m.tally[0], 1);
  assert.deepEqual(laden(), [false, false], 'scored');
  take();
  put(red, -20, 0);
  assert.equal(bf.state, 'home');
  assert.deepEqual(laden(), [false, false], 'carried into a base');
  take();
  put(red, 0, 0);
  splat(blue, red);
  assert.equal(bf.state, 'dropped');
  while (!red.alive) go();
  assert.deepEqual(laden(), [false, false], 'splatted');
});

test('on Lakeside Camp neither base of a side is far from its flag', () => {
  const w = worldOf(MAPS.findIndex(l => l.name === 'Lakeside Camp'));
  for (const { side, x, z } of w.spawns) {
    const s = w.stands.find(q => q.side === side)!;
    assert.ok(Math.hypot(s.x - x, s.z - z) < 85, `${x}, ${z}`);
  }
});
