import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { seatsFor } from '../../shared/protocol.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { BURST, Inbox, SLACK } from '../../engine/inbox.ts';
import { HELD, PaintballMatch, REWIND, paintball } from './match.ts';
import { Bot } from './bot.ts';
import { Kit } from '../../engine/kit.ts';
import { buildNav } from '../../engine/nav.ts';
import { testYard } from './maps/test-yard.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { testMatch } from '../../kit/testing/match.ts';
import type { World } from '../../engine/world.ts';
import { decoNear } from '../../engine/bake.ts';
import { Cover } from '../../engine/cover.ts';
import { splash } from '../../engine/splat.ts';

const field = (f: (k: Kit) => void = () => {}): World => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  for (let i = 0; i < 8; i++) {
    k.spawn(0, -28, -14 + i * 4);
    k.spawn(1, 28, -14 + i * 4);
  }
  f(k);
  return k.done();
};
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
function setup(n: number, change: Partial<G.Settings> = {}, w = field(), skip = true) {
  const t = testMatch(
    { ...paintball, start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, w, seeded(5)) },
    n,
    { map: 0, fill: 0, ...change },
  );
  const { m, people } = t;
  while (skip && m.phase.is('ready')) t.tick();
  const seq = new Map<number, number>();
  /** One tick with these controls for some, and nothing pressed for the rest. */
  const go = (ks: Record<number, Partial<K.Control>> = {}, ticks = 1) => {
    for (let i = 0; i < ticks; i++) {
      for (const p of m.players) {
        if (!p.away) {
          const s = (seq.get(p.id) ?? 0) + 1;
          seq.set(p.id, s);
          m.input(p.id, { a: 'run', k: [K.pack(s, K.tidy({ ...K.IDLE, yaw: p.yaw, ...ks[p.id] }))] });
        }
      }
      t.tick();
    }
  };
  const put = (id: number, x: number, z: number, y = 0) => {
    const p = m.find(id)!;
    p.body = P.newBody(x, y, z);
    p.body.ground = true;
    p.trail = [];
    p.shield = 0;
    p.weapon = P.newWeapon();
    return p;
  };
  const splat = (a: number, b: number) => {
    const p = m.find(a)!;
    const q = m.find(b)!;
    if (!q.alive) {
      for (let i = 0; i < 400 && !q.alive; i++) go();
    }
    if (!p.alive) {
      for (let i = 0; i < 400 && !p.alive; i++) go();
    }
    put(a, 10, 0);
    put(b, 13, 0);
    go({ [a]: { b: K.FIRE, yaw: -Math.PI / 2 } });
    for (let i = 0; i < 12; i++) go();
  };
  const join = (id: number) => {
    seq.set(id, 0);
    t.join(id, id - 1);
  };
  const end = () => {
    t.tick(400);
    return m.result;
  };
  return { m, people, go, put, splat, leave: t.leave, join, remove: t.remove, end, seq, input: t.input };
}
const ids = (m: PaintballMatch, t: number) => m.players.filter(p => p.team === t).map(p => p.id);

// ---- Pacing and untrusted input

const packed = (seq: number, k: Partial<K.Control> = {}) => K.pack(seq, K.tidy({ ...K.IDLE, ...k }));

test('what someone wears goes by their rank: Rookie, then Pro, then Trooper from rank 3 on', () => {
  assert.deepEqual(
    [1, 2, 3, 4].map(r => G.OUTFIT_NAMES[G.outfitOf(r)]),
    ['Rookie', 'Pro', 'Trooper', 'Trooper'],
  );
});

test('a steady player gets one step a tick, and jitter neither starves nor speeds them up', () => {
  const rnd = seeded(9);
  for (const jitter of [0, 2, 6, 10]) {
    const box = new Inbox(HELD);
    const due: number[][] = Array.from({ length: 4000 }, () => []);
    let last = 0;
    let run = 0;
    let made = 0;
    let lost = 0;
    let ack = 0;
    let late = 0;
    for (let t = 0; t < 3600; t++) {
      last = Math.max(last, t + Math.floor(rnd() * (jitter + 1)));
      due[last].push(t + 1);
    }
    for (let t = 0; t < 3600; t++) {
      for (const s of due[t]) box.push([packed(s)]);
      const out = box.next();
      assert.ok(out.length <= BURST);
      for (const s of out) {
        if (!s.seq) {
          made++;
        } else {
          lost += s.seq - ack - 1;
          ack = s.seq;
          run++;
        }
      }
      assert.ok(run + made <= t + 1 + SLACK / 2);
      late = Math.max(late, t + 1 - ack);
    }
    assert.deepEqual([made, lost], [0, 0], `jitter ${jitter}`);
    assert.ok(late <= jitter + 5 && run > 3600 - jitter - 5, `${jitter}: ${late} behind, ${run} run`);
  }
});

test('a fast clock, extra ticks and floods give no extra speed', () => {
  for (const per of [1.002, 1.2, 2, 100]) {
    const box = new Inbox(HELD);
    let seq = 0;
    let owed = 0;
    let run = 0;
    for (let t = 0; t < 1200; t++) {
      for (owed += per; owed >= 1; owed--) box.push([packed(++seq)]);
      run += box.next().length;
    }
    assert.ok(run <= 1200 + SLACK && run >= 1190, `${per}: ${run}`);
    assert.ok(seq - box.ack <= 2 * SLACK, `${per}: ${seq - box.ack} waiting`);
  }
});

test('a lag spike: a little is made up for, the rest is dropped, and nothing is held on to', () => {
  const box = new Inbox(HELD);
  for (let s = 1; s <= 60; s++) {
    box.push([packed(s, { b: K.FIRE | K.JUMP | K.CROUCH, fwd: 1 })]);
    box.next();
  }
  let made = 0;
  for (let t = 0; t < 60; t++) {
    for (const s of box.next()) {
      made++;
      assert.equal(s.seq, 0);
      assert.deepEqual([s.k.b, s.k.fwd], [K.CROUCH, 0]);
    }
  }
  assert.ok(made >= 60 - SLACK - 1 && made <= 60 - SLACK, String(made));
  for (let s = 61; s <= 120; s += 12) box.push(Array.from({ length: 12 }, (_, i) => packed(s + i)));
  let run = 0;
  for (let t = 0; t < 10; t++) run += box.next().length;
  assert.ok(run >= SLACK && run <= SLACK + 10, String(run));
  assert.equal(box.ack, 120);
});

test('nonsense is ignored', () => {
  const { m, go, input } = setup(2);
  const bad: unknown[] = [
    null,
    1,
    'x',
    [],
    {},
    { a: 'run' },
    { a: 'run', k: 5 },
    { a: 'run', k: 'abc' },
    { a: 'run', k: [null] },
    { a: 'run', k: [[1, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[NaN, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[1e9, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[Number.MAX_SAFE_INTEGER, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[-1, 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, K.BUTTONS + 1, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 101, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 0, 0, NaN, 0]] },
    { a: 'run', k: [[1, 0, 0, 0, 0, 99999]] },
    { a: 'run', k: [['1', 0, 0, 0, 0, 0]] },
    { a: 'run', k: [[1, 0, 0.5, 0, 0, 0]] },
    { a: 'run', k: Array(13).fill([1, 0, 0, 0, 0, 0]) },
    { a: 'run', k: { length: 1, 0: [1, 0, 0, 0, 0, 0] } },
  ];
  const was = JSON.stringify(m.players[0].body);
  for (const b of bad) {
    for (const id of [1, 77, SPECTATOR]) input(id, b);
  }
  assert.ok(m.players[0].inbox.next().every(s => s.seq === 0));
  m.tick();
  assert.equal(JSON.stringify(m.players[0].body), was);
  go({ 1: { fwd: 1 } }, 5);
  assert.equal(m.viewFor(1).ack, m.players[0].inbox.ack);
  const ack = m.viewFor(1).ack;
  m.input(1, { a: 'run', k: [packed(ack, { fwd: 1 }), packed(ack - 1, { fwd: 1 })] });
  m.tick();
  assert.equal(m.viewFor(1).ack, ack);
});

test('speed is the same however the controls are sent', () => {
  const { m, put } = setup(2, { mode: G.FREE_FOR_ALL });
  const p = put(1, -20, 0);
  let seq = 0;
  for (let t = 0; t < 120; t++) {
    for (let i = 0; i < 4; i++)
      m.input(1, { a: 'run', k: Array.from({ length: 12 }, () => packed(++seq, { fwd: 1, yaw: -Math.PI / 2 })) });
    m.tick();
  }
  assert.ok(p.body.x < -20 + 6 * (2 + SLACK / 60) + 0.1, String(p.body.x));
  assert.ok(m.viewFor(1).ack <= seq && seq - m.viewFor(1).ack <= 24);
});

test('what the browser predicts is exactly what the server does, through jitter', () => {
  const w = testYard();
  const { m } = setup(2, { mode: G.FREE_FOR_ALL }, w);
  const rnd = seeded(4);
  const own = m.viewFor(1).me!;
  const body: P.Body & P.Weapon = { ...own };
  const at: string[] = [];
  const shots: number[] = [];
  let out: K.Packed[] = [];
  let checked = 0;
  const strip = (o: P.Body & P.Weapon) => JSON.stringify(o, Object.keys(o).sort());
  m.view();
  for (let t = 1; t <= 600; t++) {
    const k = K.tidy({
      b: (t % 90 < 5 ? K.JUMP : 0) | (t % 100 < 50 ? K.FIRE : 0) | (t % 130 > 100 ? K.CROUCH : 0),
      side: rnd() - 0.5,
      fwd: 1,
      yaw: t / 40,
      pitch: 0,
    });
    P.step(w, body, k);
    if (P.trigger(body, k, body)) shots.push(t);
    at[t] = strip(body);
    out.push(K.pack(t, k));
    if (rnd() < 0.4 || out.length >= 8) {
      m.input(1, { a: 'run', k: out });
      out = [];
    }
    m.players[1].inbox.reset();
    m.tick();
    const { ack, me } = m.viewFor(1);
    if (ack) {
      assert.equal(strip(me!), at[ack], `control ${ack}`);
      checked = ack;
    }
    for (const e of m.view().events) {
      if (e.e === 'shot') assert.equal(e.seq, shots.shift());
    }
  }
  assert.ok(checked > 590 - 8);
});

// ---- Play

test('teams are balanced and shuffled, everyone starts on their own side out of the way', () => {
  for (let n = 2; n <= 8; n++) {
    const { m } = setup(n);
    assert.ok(Math.abs(ids(m, 0).length - ids(m, 1).length) <= 1);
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
  const [a, b] = ids(m, 0);
  const [c] = ids(m, 1);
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
  const a = ids(m, 0)[0];
  const b = ids(m, 1)[0];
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

// ---- Overtime

/** Runs the clock out. */
const timeUp = (m: PaintballMatch) => {
  m.phase.left = 1;
  m.tick();
};

test('overtime: a shared lead plays on until a splat breaks it, nobody splatted in it comes back, and newcomers watch', () => {
  const { m, splat, go, join, end } = setup(3, { mode: G.FREE_FOR_ALL });
  m.players.forEach((p, i) => {
    p.splats = [2, 2, 1][i];
  });
  timeUp(m);
  assert.ok(m.phase.is('play') && m.overtime);
  let v = m.view();
  assert.deepEqual([v.overtime, v.left], [1, G.OVERTIME]);
  // The third draws level, so it is still anyone's.
  splat(3, 1);
  assert.ok(m.phase.is('play'));
  assert.deepEqual([m.viewFor(1).out, m.viewFor(1).back], ['splat', undefined]);
  assert.equal(m.view().players.find(q => q.id === 1)!.f & K.RESPAWNING, 0);
  go({}, G.ticks(G.RESPAWN) + 60);
  assert.ok(!m.find(1)!.alive);
  join(4);
  assert.equal(m.viewFor(4).out, 'late');
  assert.ok(!m.find(4)!.alive);
  splat(2, 3);
  v = m.view();
  assert.deepEqual([v.phase, v.overtime, v.won], ['over', undefined, ['p2']]);
  assert.equal(end(), 'p2 wins at Paintball!');
});

test('overtime: teams level at the end play on, and the next splat wins', () => {
  const { m, splat, go, end } = setup(4, { mode: G.TEAM_BATTLE });
  const [r] = ids(m, 0);
  const [b] = ids(m, 1);
  m.tally = [3, 3];
  timeUp(m);
  go({}, 200);
  assert.ok(m.phase.is('play') && m.overtime);
  splat(b, r);
  assert.ok(m.phase.is('over'));
  assert.equal(end(), 'Blue wins at Paintball!');
});

test('overtime: at its limit a tie stands, and with nobody to play against there is none', () => {
  for (const [n, scores, text] of [
    [3, [2, 2, 1], 'p1 and p2 share the win at Paintball!'],
    [3, [0, 0, 0], '3-way tie!'],
  ] as const) {
    const { m, go, end } = setup(n, { mode: G.FREE_FOR_ALL });
    m.players.forEach((p, i) => {
      p.splats = scores[i];
    });
    timeUp(m);
    go({}, G.ticks(G.OVERTIME) - 1);
    assert.ok(m.phase.is('play') && m.overtime);
    go();
    assert.ok(m.phase.is('over'));
    assert.equal(end(), text);
  }
  const { m } = setup(1, { mode: G.TEAM_BATTLE });
  timeUp(m);
  assert.ok(m.phase.is('over') && !m.overtime);
});

test("overtime: a contested hill plays on until it is somebody's, and those splatted on it stay out", () => {
  const { m, put, go, end } = setup(2, { mode: G.KING_HILL });
  m.find(1)!.held = 600;
  m.find(2)!.held = 300;
  put(1, 0, 20);
  put(2, 1, 20);
  go();
  timeUp(m);
  go({}, 120);
  assert.ok(m.phase.is('play') && m.overtime && m.hill.state === 'contested');
  assert.deepEqual(
    m.view().players.map(p => p.score),
    [10, 5],
  );
  // The one behind is left alone on it, 5 seconds short with most of a minute to go: still in play.
  put(1, 20, 0);
  go({}, 60);
  assert.ok(m.phase.is('play'));
  // The leader comes back and splats them off it, for good, and that settles it.
  put(1, -2, 20);
  go({ 1: { b: K.FIRE, yaw: -Math.PI / 2 } });
  go({}, 12);
  assert.deepEqual([m.viewFor(2).out, m.phase.name], ['splat', 'over']);
  assert.equal(end(), 'p1 wins at Paintball!');
});

test('overtime: a side behind that holds the hill has until it is ahead, if there is time for that', () => {
  const { m, put, go, end } = setup(2, { mode: G.KING_HILL });
  m.find(1)!.held = 600;
  m.find(2)!.held = 480;
  put(2, 0, 20);
  go();
  timeUp(m);
  assert.ok(m.phase.is('play') && m.overtime);
  // Level is not ahead.
  go({}, 150);
  assert.ok(m.phase.is('play'));
  assert.deepEqual(
    m.view().players.map(p => p.score),
    [10, 10],
  );
  go({}, 40);
  assert.ok(m.phase.is('over'));
  assert.equal(end(), 'p2 wins at Paintball!');

  // Too far behind for the time there is, already ahead, or nobody on it: it ends on the clock.
  for (const [held, on] of [
    [[6000, 60], 2],
    [[600, 480], 1],
    [[600, 600], 0],
  ] as const) {
    const s = setup(2, { mode: G.KING_HILL });
    s.m.players.forEach((p, i) => {
      p.held = held[i];
    });
    if (on) s.put(on, 0, 20);
    s.go();
    timeUp(s.m);
    assert.ok(s.m.phase.is('over') && !s.m.overtime, `${held} with ${on} on it`);
  }
});

test('overtime: a team behind on the hill can win it there, and one contested to the limit goes to whoever led', () => {
  for (const [both, text] of [
    [false, 'Blue wins at Paintball!'],
    [true, 'Red wins at Paintball!'],
  ] as const) {
    const { m, put, go, end } = setup(2, { mode: G.CAPTURE_HILL });
    m.tally = [600, 480];
    put(ids(m, 1)[0], 0, 20);
    if (both) put(ids(m, 0)[0], 1, 20);
    go();
    timeUp(m);
    assert.ok(m.phase.is('play') && m.overtime);
    go({}, 600);
    assert.equal(m.phase.is('over'), !both);
    go({}, G.ticks(G.OVERTIME) - 602);
    assert.equal(m.phase.is('over'), !both);
    go({}, 2);
    assert.ok(m.phase.is('over'));
    assert.equal(end(), text);
  }
});

// ---- The hill

test('the hill pays a second a second to whoever holds it alone', () => {
  const { m, put, go } = setup(2, { mode: G.KING_HILL });
  put(1, 0, 20);
  m.view();
  go({}, 60);
  let v = m.view();
  assert.deepEqual(v.hill, { by: 1, state: 'held', holders: [1] });
  assert.deepEqual(
    v.players.map(p => p.score),
    [1, 0],
  );
  assert.equal(v.events.filter(e => e.e === 'hill').length, 1);
  put(2, 1, 20);
  go({}, 60);
  v = m.view();
  assert.deepEqual(v.hill, { by: 1, state: 'contested', holders: [1, 2] });
  assert.deepEqual(
    v.players.map(p => p.score),
    [1, 0],
  );
  put(1, 20, 0);
  go({}, 1);
  v = m.view();
  assert.deepEqual(v.hill!.by, 2);
  assert.ok(v.events.some(e => e.e === 'hill'));
  put(2, 20, 5);
  go();
  assert.deepEqual(m.view().hill, { by: 2, state: 'empty', holders: [] });
});

test('teams hold the hill together, and leaving or falling out lets go', () => {
  const { m, put, go, leave, remove } = setup(4, { mode: G.CAPTURE_HILL });
  const [a, b] = ids(m, 0);
  const [c, d] = ids(m, 1);
  put(a, 0, 20);
  put(b, 1, 20);
  go({}, 60);
  assert.deepEqual(m.teamScores, [1, 0]);
  const { facts, players } = m.monitor();
  assert.deepEqual([facts.Mode, facts['Time left'], facts.Red], ['Capture the Hill', '4:59', 1]);
  assert.equal(players!.find(p => p.id === a)!.stats['Hill seconds'], 1);
  put(c, 0, 21);
  go();
  assert.equal(m.hill.state, 'contested');
  leave(c);
  assert.equal(m.hill.state, 'held');
  go({}, 60);
  assert.deepEqual(m.teamScores, [2, 0]);
  put(d, 0, 21);
  go();
  assert.equal(m.hill.state, 'contested');
  remove(d);
  assert.equal(m.hill.state, 'held');
  assert.equal(m.phase.name, 'play');
  remove(a);
  remove(b);
  assert.equal(m.phase.name, 'over');
});

test('a king who is gone for good no longer holds anything', () => {
  const { m, put, go, remove } = setup(3, { mode: G.KING_HILL });
  put(2, 0, 20);
  go();
  assert.equal(m.hill.by, 2);
  remove(2);
  assert.deepEqual(m.hill, { by: null, state: 'empty', holders: [] });
});

// ---- Coming and going

test('a disconnected player is away but still there, and comes back with controls numbered from 1', () => {
  const { m, go, leave, join } = setup(3);
  go({}, 30);
  leave(2);
  go({}, 5);
  let v = m.view().players[1];
  assert.ok(v.f & K.AWAY && v.f & K.ALIVE && v.p);
  m.input(2, { a: 'run', k: [packed(50)] });
  go();
  assert.equal(m.viewFor(2).ack, 0);
  const life = v.life;
  join(2);
  go({ 2: { fwd: 1 } });
  v = m.view().players[1];
  assert.ok(v.f & K.ALIVE && !(v.f & K.AWAY) && v.life === life);
  assert.equal(m.viewFor(2).ack, 1);
});

test('taking over in another tab restarts the numbering and nothing else', () => {
  const { m, go, join } = setup(2);
  go({ 1: { fwd: 1 } }, 20);
  const at = { ...m.find(1)!.body };
  join(1);
  assert.deepEqual([m.find(1)!.body, m.find(1)!.life, m.viewFor(1).ack], [at, 1, 0]);
  go();
  assert.equal(m.viewFor(1).ack, 1);
});

test('leaving and coming back in time changes nothing, so a refresh is no use', () => {
  const { m, go, put, leave, join } = setup(2);
  const p = put(2, 5, 5);
  go();
  Object.assign(p, { shield: 30 });
  p.weapon = { ...P.newWeapon(), ammo: 3 };
  const { x, y, z } = p.body;
  leave(2);
  go({}, 20);
  m.view();
  join(2);
  assert.deepEqual([p.body.x, p.body.y, p.body.z, p.weapon.ammo], [x, y, z, 3]);
  assert.deepEqual([p.alive, p.shield, p.life], [true, 10, 1]);
  assert.ok(!m.view().events.some(e => e.e === 'back'));
  leave(2);
  leave(2);
  join(2);
  join(2);
  assert.equal(p.life, 1);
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

test('leaving while out does not bring anyone back sooner', () => {
  const { m, splat, go, leave, join } = setup(2);
  splat(1, 2);
  const back = m.viewFor(2).back!;
  leave(2);
  join(2);
  assert.ok(!m.find(2)!.alive);
  assert.equal(m.viewFor(2).back, back);
  leave(2);
  go({}, 300);
  assert.ok(!m.find(2)!.alive);
  join(2);
  assert.ok(m.find(2)!.alive);
});

test('late joiners play at once on the smaller team, and know everything', () => {
  const { m, put, go, join } = setup(3);
  m.view();
  const small = ids(m, 0).length < ids(m, 1).length ? 0 : 1;
  put(1, 0, 0);
  go({ 1: { b: K.FIRE, yaw: 0, pitch: -0.5 } }, 60);
  go({ 1: { pitch: 1.2 } }, 30);
  for (let i = 0; i < 40; i++) {
    go({ 1: { b: K.FIRE, yaw: 0, pitch: 1 } });
    if (i === 20) assert.equal(m.view().full, undefined);
  }
  const last = m.view().events.at(-1)!.id;
  go({ 1: { b: K.FIRE, yaw: 0, pitch: 1 } }, 20);
  join(4);
  const v = m.view();
  assert.equal(m.find(4)!.team, small);
  assert.ok(m.find(4)!.alive);
  assert.equal(v.full!.last, last);
  assert.equal(v.events[0].id, last + 1);
  assert.equal(v.full!.paint.length, 6);
  const balls = new Set([
    ...v.full!.balls.map(b => b.b),
    ...v.events.filter(e => e.e === 'shot').map(e => (e as { b: number }).b),
  ]);
  for (const b of m.balls) assert.ok(balls.has(b.view.b));
  assert.equal(m.view().full, undefined);
  m.watch();
  assert.equal(m.view().full!.paint.length, 6);
  assert.deepEqual(m.viewFor(SPECTATOR), { ack: 0 });
});

test('joiners are not sent paint wholly hidden under newer paint', () => {
  const { m, put, go } = setup(2);
  m.view();
  put(1, 0, 0);
  let hits = 0;
  for (let i = 0; i < 80; i++) {
    m.find(1)!.weapon = P.newWeapon();
    go({ 1: { b: K.FIRE, yaw: 0, pitch: -1 } }, 2);
    hits += m.view().events.filter(e => e.e === 'paint').length;
  }
  go({}, 20);
  hits += m.view().events.filter(e => e.e === 'paint').length;
  m.watch();
  const kept = m.view().full!.paint;
  assert.equal(hits, 80);
  assert.ok(kept.length > 3 && kept.length < 60, `${kept.length} kept`);
  // Laid again in order, every one still shows.
  const w = m.world;
  const deco = decoNear(w);
  const c = new Cover<number>(false);
  for (const p of kept) {
    const { tiles, drips } = splash(w, deco, p.b, p.at, p.n);
    assert.deepEqual(c.add(p.b, { tiles, drips, at: p.at, n: p.n, seed: p.b }).buried, []);
  }
});

test('a water hit reaches everyone live and only dry paint is kept for late joiners', () => {
  const w = field(k => {
    k.dig(-5, -5, 5, 5, -1.3);
    k.water(-5, -5, 5, 5, -0.6);
  });
  const { m, put, go } = setup(2, {}, w);
  m.view();
  for (const x of [0, 10]) {
    put(1, x, 0, x ? 0 : -1.3);
    go({ 1: { b: K.FIRE, yaw: 0, pitch: -1 } });
    go({}, 8);
    const hits = m.view().events.filter(e => e.e === 'paint');
    assert.equal(hits.length, 1);
    assert.equal(hits[0].at[1], x ? 0 : -1.3);
  }
  m.watch();
  const saved = m.view().full!.paint;
  assert.equal(saved.length, 1);
  assert.equal(saved[0].at[1], 0);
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

test('a shooter gone for good: their paint still flies, and counts for their team', () => {
  const { m, put, go, remove } = setup(4);
  const [a] = ids(m, 0);
  const [b] = ids(m, 1);
  put(a, 0, 0);
  put(b, 10, 0);
  go({ [a]: { b: K.FIRE, yaw: -Math.PI / 2 } });
  remove(a);
  go({}, 20);
  assert.ok(!m.find(b)!.alive);
  assert.deepEqual(m.tally, [1, 0]);
  go({}, 320);
  assert.ok(m.find(b)!.alive);
});

test('a team that is gone ends the match for those still here, one only disconnected does not', () => {
  const { m, go, leave, remove, join, end } = setup(4);
  const red = ids(m, 0);
  m.tally = [5, 0];
  for (const id of red) leave(id);
  go({}, G.GRACE + G.ticks(G.RESPAWN) + 1);
  assert.equal(m.phase.name, 'play');
  join(red[0]);
  go();
  assert.ok(m.find(red[0])!.alive);
  remove(red[1]);
  assert.equal(m.phase.name, 'play');
  remove(red[0]);
  assert.equal(m.phase.name, 'over');
  assert.equal(end(), 'Blue wins at Paintball!');
});

test('the last one left alone wins, even during the countdown, and an empty field still ends', () => {
  const s = setup(3, { mode: G.FREE_FOR_ALL });
  s.remove(1);
  assert.equal(s.m.phase.name, 'play');
  s.remove(3);
  assert.equal(s.m.phase.name, 'over');
  s.remove(2);
  assert.equal(s.end(), 'p2 wins at Paintball!');
  const t = setup(2, {}, field(), false);
  t.remove(1);
  assert.equal(t.m.phase.name, 'over');
  t.join(5);
  t.m.view();
  t.m.viewFor(5);
  assert.ok(t.end());
});

test('the winner leaving over the final scores still won', () => {
  const s = setup(2, { mode: G.FREE_FOR_ALL });
  s.m.players[0].splats = 2;
  s.m.phase.left = 1;
  s.m.tick();
  s.remove(1);
  assert.equal(s.end(), 'p1 wins at Paintball!');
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

test('whispering one control every dozen ticks does not slow the world down', () => {
  for (const every of [12, 13]) {
    const box = new Inbox(HELD);
    let seq = 0;
    let ran = 0;
    for (let t = 0; t < 1200; t++) {
      if (t % every === 0) box.push([packed(++seq, { b: K.JUMP | K.FIRE })]);
      const s = box.next();
      ran += s.length;
      assert.ok(s.every(q => q.seq || !(q.k.b & (K.JUMP | K.FIRE))));
    }
    assert.ok(ran >= 1150 && ran <= 1210, `${every}: ${ran}`);
  }
  const { m } = setup(2);
  const b = m.find(1)!.body;
  let air = 0;
  for (let t = 1, seq = 0; t <= 240; t++) {
    if (t % 12 === 0) m.input(1, { a: 'run', k: [packed(++seq, { b: seq === 2 ? K.JUMP : 0 })] });
    m.tick();
    if (!b.ground) air++;
  }
  assert.ok(air < 60, `in the air for ${air}`);
});

test('the winner stays decided when people leave afterwards', () => {
  const { m, splat, remove, go } = setup(2);
  const p = m.find(1)!;
  p.splats = 9;
  m.tally[p.team as 0 | 1] = 9;
  splat(1, 2);
  m.phase.left = 1;
  for (let i = 0; i < 60 && !m.phase.is('over'); i++) go();
  const won = m.view().won;
  assert.deepEqual(won, [G.TEAM_NAMES[p.team]]);
  remove(1);
  assert.deepEqual(m.view().won, won);
});

test('the last two leaving at once leaves no nameless winner', () => {
  const { m, people, leave, end } = setup(2, { mode: G.FREE_FOR_ALL });
  leave(1);
  leave(2);
  people.length = 0;
  m.remove(1);
  m.remove(2);
  assert.deepEqual(m.view().won, []);
  assert.equal(end(), 'Nobody is left.');
});

test('someone else arriving does not start a browser over, but missing anything does', () => {
  const { m, go, put, join } = setup(2);
  put(1, 0, 0);
  go({ 1: { b: K.FIRE, pitch: -1 } }, 30);
  const was = m.view();
  const seen = was.events.at(-1)!.id;
  go();
  join(3);
  const v = m.view();
  assert.ok(v.full && K.keptUp(was, seen, v));
  assert.ok(!K.keptUp(was, v.full!.last - 1, v));
  assert.ok(!K.keptUp(null, seen, v));
  assert.ok(!K.keptUp({ ...was, tick: v.tick + 1 }, seen, v), 'a new match');
});

for (const large of G.LARGE)
  test(`${G.MAP_NAMES[large]} seats two teams of twelve, evenly, and gives robots’ places up to people`, () => {
    const t = testMatch(paintball, 1, { map: large, fill: 3, mode: G.TEAM_BATTLE });
    const { m } = t;
    const sides = () => [0, 1].map(s => m.players.filter(p => p.team === s).length);
    assert.deepEqual(sides(), [12, 12]);
    assert.equal(new Set(m.players.map(p => p.bot)).size, 24);
    t.join();
    assert.deepEqual(sides(), [12, 12]);
    assert.equal(m.seats.people.length, 2);
    // Without teams there are only so many colours, and the other maps have only so much room.
    assert.equal(testMatch(paintball, 1, { map: large, fill: 3, mode: G.FREE_FOR_ALL }).m.players.length, 8);
    assert.equal(testMatch(paintball, 1, { map: 0, fill: 3, mode: G.TEAM_BATTLE }).m.players.length, 8);
  });
test('a surprise is any map when robots fill it, and a large one without them only for a crowd', () => {
  const on = (n: number, fill: number) =>
    new Set(
      Array.from({ length: 80 }, (_, seed) => testMatch(paintball, n, { map: -1, fill }, { seed: seed + 1 }).m.map),
    );
  assert.equal(on(1, 1).size, MAPS.length);
  assert.ok(G.LARGE.every(l => !on(2, 0).has(l)));
});
test('more people than the other maps fit play on a map with room for them, and only those let them start', () => {
  const m = testMatch(paintball, 9, { map: -1 }).m;
  assert.ok(G.SEATS[m.map] >= 9);
  assert.equal(m.seats.people.length, 9);
  assert.ok(G.LARGE.includes(testMatch(paintball, 17, { map: -1 }).m.map));
  const fits = (s: Partial<G.Settings>) => seatsFor(G.INFO, { ...G.defaults(), ...s });
  for (const map of G.LARGE) assert.equal(fits({ map }), 24);
  assert.equal(fits({ map: -1 }), 24);
  assert.equal(fits({ map: 0 }), 16);
  assert.equal(fits({ map: 0, teams: 0 }), 8);
  assert.equal(fits({ map: G.LARGE[1], teams: 0 }), 8);
});

// ---- Elimination

test('elimination: splatted is out for the match, and the last team in wins', () => {
  const { m, splat, go, end } = setup(4, { mode: G.ELIMINATION });
  const [r1, r2] = ids(m, 0);
  const [b1] = ids(m, 1);
  splat(b1, r1);
  const p = m.find(r1)!;
  const own = m.viewFor(r1);
  assert.deepEqual([own.out, own.by, own.back], ['splat', b1, undefined]);
  go({}, G.ticks(10));
  assert.ok(!p.alive, 'never back');
  assert.deepEqual(m.view().teams![0], 1, 'red has one left');
  splat(b1, r2);
  assert.equal(m.phase.name, 'over');
  assert.equal(end(), 'Blue wins at Paintball!');
});

test('elimination: bases are ordinary ground', () => {
  const k = new Kit({ name: 't', w: 64, d: 56 });
  k.zone(0, 0, 20, 6, 6);
  for (let i = 0; i < 4; i++) {
    k.spawn(0, -28, -6 + i * 4);
    k.spawn(1, 28, -6 + i * 4);
  }
  const w = k.done();
  w.bases.push({ side: 0, x0: -32, z0: -10, x1: -20, z1: 10, y0: 0, y1: 4 });
  assert.equal(setup(2, { mode: G.TEAM_BATTLE }, w).m.world.bases.length, 1);
  const a = setup(2, { mode: G.ELIMINATION }, w).m.world;
  const b = setup(2, { mode: G.ELIMINATION }, w).m.world;
  assert.deepEqual(a.bases, []);
  assert.equal(a, b, 'the same field each match, so what is worked out from it is kept');
});

test('elimination: outside the ring counts down, back inside starts again, and running out is out', () => {
  const { m, put, go } = setup(3, { mode: G.LAST_STANDING });
  const q = m.ring!;
  m.phase.left = G.ticks(q.s / 2);
  // Half closed: inside near the middle, outside near where it began.
  const far = (k: number) => [q.x + q.r * k, q.z] as const;
  put(1, ...far(0.1));
  put(2, ...far(0.9));
  put(3, q.x - q.r * 0.1, q.z);
  go({}, 60);
  assert.ok(!m.viewFor(1).outside);
  assert.ok(m.viewFor(2).outside! < G.RING_OUT && m.viewFor(2).outside! > G.RING_OUT - 70);
  put(2, ...far(0.1));
  go();
  assert.equal(m.viewFor(2).outside, undefined, 'back in, it starts again');
  put(2, ...far(0.9));
  go({}, G.RING_OUT + 1);
  assert.equal(m.viewFor(2).out, 'ring');
  assert.ok(m.view().events.some(e => e.e === 'out' && e.on === 2 && e.ring));
  assert.equal(m.phase.name, 'play', 'two are still in');
});

test('elimination: when the ring is gone, whoever lasted longest wins, and together is a tie', () => {
  const s = setup(2, { mode: G.LAST_STANDING });
  const q = s.m.ring!;
  s.put(1, q.x, q.z);
  s.put(2, q.x, q.z);
  s.m.phase.left = 0;
  s.go({}, G.RING_OUT - 1);
  s.put(1, q.x, q.z);
  s.m.find(1)!.outside = 0;
  s.go({}, 2);
  assert.equal(s.m.viewFor(2).out, 'ring');
  assert.equal(s.m.phase.name, 'over', 'the one still in wins, though the ring would soon have had them too');
  assert.equal(s.end(), 'p1 wins at Paintball!');
  const t = setup(2, { mode: G.LAST_STANDING });
  const r = t.m.ring!;
  t.put(1, r.x, r.z);
  t.put(2, r.x, r.z);
  t.m.phase.left = 0;
  t.go({}, G.RING_OUT + 1);
  assert.deepEqual([t.m.viewFor(1).out, t.m.viewFor(2).out], ['ring', 'ring']);
  assert.equal(t.end(), 'p1 and p2 share the win at Paintball!');
});

test("elimination: late joiners watch until the next match, and take no robot's place", () => {
  const { m, join, go } = setup(1, { mode: G.ELIMINATION, fill: 2 });
  const robots = m.seats.robots.length;
  join(7);
  go();
  const p = m.find(7)!;
  assert.deepEqual([p.alive, m.viewFor(7).out, m.seats.robots.length], [false, 'late', robots]);
  const t = setup(1, { mode: G.ELIMINATION, fill: 2 }, field(), false);
  t.join(7);
  t.go();
  assert.ok(t.m.find(7)!.alive, 'in the countdown they play');
});

test('elimination: time to reconnect comes back while they are here, but coming and going still uses it up', () => {
  const { m, leave, join, go } = setup(3, { mode: G.LAST_STANDING });
  const p = m.find(2)!;
  leave(2);
  go({}, 400);
  assert.equal(p.grace, G.ONE_LIFE_GRACE - 400);
  join(2);
  go({}, 400);
  assert.equal(p.grace, G.ONE_LIFE_GRACE - 300);
  go({}, 1300);
  assert.equal(p.grace, G.ONE_LIFE_GRACE);
  for (let i = 0; i < 2 * G.ONE_LIFE_GRACE && p.alive; i++) {
    leave(2);
    go();
    join(2);
    go();
  }
  assert.equal(p.fate, 'away');
});

test('elimination: away too long is out for good', () => {
  const { m, leave, join, go } = setup(3, { mode: G.LAST_STANDING });
  leave(2);
  go({}, G.ONE_LIFE_GRACE - 10);
  assert.ok(m.find(2)!.alive, 'a short drop costs nobody the match');
  join(2);
  go();
  assert.ok(m.find(2)!.alive);
  leave(2);
  go({}, 14);
  assert.equal(m.viewFor(2).out, 'away');
  join(2);
  go({}, 400);
  assert.ok(!m.find(2)!.alive);
});
test('people can all play on one team, against robots, and newcomers join them', () => {
  const t = testMatch(paintball, 3, { map: 0, fill: 1, mode: G.TEAM_BATTLE, together: 1 }, { seed: 3 });
  const { m } = t;
  const sides = () => [0, 1].map(s => m.players.filter(p => p.team === s).length);
  const ours = m.seats.people[0].team;
  assert.ok(m.seats.people.every(p => p.team === ours));
  assert.ok(m.seats.robots.every(p => p.team === 1 - ours));
  assert.deepEqual(sides(), [3, 3], 'as many robots as people, though few would be fewer');
  t.join();
  assert.equal(m.seats.people.length, 4);
  assert.ok(m.seats.people.every(p => p.team === ours));
  // Without teams it means nothing.
  assert.ok(
    new Set(testMatch(paintball, 3, { map: 0, fill: 0, mode: G.FREE_FOR_ALL, together: 1 }).m.players.map(p => p.team))
      .size === 1,
  );
  // With the sides even, a newcomer takes over one of the people's robots, so the robots' side keeps its number.
  const full = testMatch(paintball, 1, { map: 0, fill: 3, mode: G.TEAM_BATTLE, together: 1 });
  const f = full.m;
  const mine = f.seats.people[0].team;
  const count = () => [mine, 1 - mine].map(s => f.players.filter(p => p.team === s).length);
  assert.deepEqual(count(), [4, 4]);
  full.join();
  assert.deepEqual(count(), [4, 4]);
  assert.ok(f.seats.people.every(p => p.team === mine));
});
test('too many people for one team, over half of what the map seats, are split between both', () => {
  const small = 0;
  const large = G.LARGE[0];
  const together = { mode: G.TEAM_BATTLE, together: 1 };
  const start = (map: number, n: number, change = {}) => {
    const t = testMatch(paintball, n, { ...together, map, ...change }, { seed: 3 });
    const { m } = t;
    const count = (of: { team: number }[]) => [G.RED, G.BLUE].map(s => of.filter(p => p.team === s).length);
    return { t, m, people: () => count(m.seats.people).sort((a, b) => b - a), sizes: () => count(m.players) };
  };
  for (const [map, seats] of [
    [small, G.MOST_TEAMS],
    [large, G.MOST_LARGE],
  ]) {
    const half = start(map, seats / 2);
    assert.deepEqual(half.people(), [seats / 2, 0]);
    assert.deepEqual(half.sizes(), [seats / 2, seats / 2]);
    const over = start(map, seats / 2 + 1);
    assert.deepEqual(over.people(), [seats / 4 + 1, seats / 4]);
    for (const mode of [G.TEAM_BATTLE, G.CAPTURE_HILL, G.CAPTURE_FLAG, G.ELIMINATION, G.ATTACK_DEFEND]) {
      const full = start(map, seats, { mode });
      assert.deepEqual(full.people(), [seats / 2, seats / 2]);
      full.t.run(G.COUNTDOWN + 5);
      assert.equal(full.m.phase.name, 'play');
    }
  }
  // Someone new or coming back keeps the teams even, however few are left.
  const { t, m, people, sizes } = start(small, 9, { fill: 3 });
  const team = m.find(2)!.team;
  t.run(G.COUNTDOWN + 1);
  t.leave(2);
  t.join(2);
  assert.equal(m.find(2)!.team, team);
  while (m.seats.people.length < 16) t.join();
  assert.deepEqual(people(), [8, 8]);
  assert.deepEqual(sizes(), [8, 8]);
  for (const p of m.seats.people.filter(p => p.team === team).slice(0, 7)) t.remove(p.id);
  for (const p of m.seats.people.filter(p => p.team !== team).slice(0, 3)) t.remove(p.id);
  assert.equal(m.find(t.join().id)!.team, team);
  // With no robots they stay together.
  assert.deepEqual(start(small, 16, { fill: 0 }).people(), [16, 0]);
});
test('Quick Play fills the seats people leave with robots, on even teams', () => {
  const settings = paintball.playlist(() => 0.5).next().settings;
  for (const n of [1, 5, 8]) {
    const t = testMatch({ ...paintball, start: ctx => paintball.start({ ...ctx, capacity: 8 }) }, n, settings, {
      seed: 3,
    });
    const { m } = t;
    const sizes = () => [G.RED, G.BLUE].map(s => m.players.filter(p => p.team === s).length);
    assert.equal(m.seats.robots.length, 8 - n);
    assert.deepEqual(sizes(), [4, 4]);
    t.run(G.COUNTDOWN + 1);
    if (n > 1) {
      t.remove(1);
      assert.equal(m.seats.robots.length, 9 - n);
      assert.deepEqual(sizes(), [4, 4]);
      t.join();
    }
    assert.deepEqual(sizes(), [4, 4]);
    assert.equal(m.phase.name, 'play');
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

test('Attack & Defend needs an unbroken hold and switches roles after capture', () => {
  const { m, put, go } = setup(2, { mode: G.ATTACK_DEFEND, teams: 0 });
  const [a] = ids(m, G.RED);
  const [d] = ids(m, G.BLUE);
  assert.equal(m.view().left, G.ROUND_SECONDS);
  put(a, 0, 20);
  go({}, G.ticks(G.CAPTURE_SECONDS) - 1);
  assert.deepEqual(m.teamScores, [0, 0]);
  put(d, 1, 20);
  go();
  assert.equal(m.view().round?.capture, 0);
  put(d, 12, 0);
  go({}, G.ticks(G.CAPTURE_SECONDS) - 1);
  assert.equal(m.phase.name, 'play');
  go();
  assert.deepEqual(m.teamScores, [1, 0]);
  assert.equal(m.phase.name, 'switch');
  assert.deepEqual(m.view().round?.result, { winner: G.RED, reason: 'capture' });
  const life = m.find(a)!.life;
  go({ [a]: { fwd: 1, b: K.FIRE } }, G.ticks(G.ROUND_BREAK) - 1);
  assert.equal(m.find(a)!.life, life);
  assert.equal(m.find(a)!.body.z, 20);
  assert.equal(m.balls.length, 0);
  go();
  assert.equal(m.find(a)!.life, life + 1);
  assert.deepEqual(m.view().round, { number: 2, attack: G.BLUE, capture: 0 });
  assert.equal(m.view().left, G.COUNTDOWN);
  assert.equal(m.phase.name, 'ready');
});

test('Defenders come back without shields after fifteen seconds, and splatting them all wins nothing', () => {
  const { m, splat, go } = setup(4, { mode: G.ATTACK_DEFEND });
  const [a] = ids(m, G.RED);
  const [d, other] = ids(m, G.BLUE);
  splat(d, a);
  assert.ok(m.find(a)!.back > G.ticks(G.RESPAWN) - 20 && m.find(a)!.back <= G.ticks(G.RESPAWN));
  go({}, m.find(a)!.back);
  assert.ok(m.find(a)!.alive);
  splat(a, d);
  splat(a, other);
  assert.ok(m.find(other)!.back > G.ticks(G.DEFENSE_RESPAWN) - 20);
  assert.deepEqual(m.teamScores, [0, 0]);
  assert.equal(m.phase.name, 'play');
  go({}, m.find(other)!.back);
  assert.ok(m.find(d)!.alive && m.find(other)!.alive);
  assert.equal(m.find(other)!.shield, 0);
});

test('Switching sides packs up sentries and keeps everything earned', () => {
  const { m, go } = setup(2, { mode: G.ATTACK_DEFEND });
  const p = m.players[0];
  const had = { points: 250, rank: 3, grenades: 4, sentries: 1 };
  Object.assign(p, had);
  m.sentries.push({ id: 900, by: p.id, x: -20, y: 0, z: 20, yaw: 0, aim: 0, pitch: 0, cool: 0, hp: G.SENTRY_HP });
  m.phase.enter('play', 1);
  go();
  assert.deepEqual(m.view().round?.result, { winner: G.BLUE, reason: 'time' });
  // Someone who joins between rounds comes in at their side's rank, as at any other time.
  for (const id of [7, 8]) m.join(id, id);
  const q = m.players.find(q => q !== p && q.team === p.team)!;
  assert.deepEqual([q.rank, q.points, q.grenades, q.sentries], [3, G.rankStart(3), G.START_NADES, 0]);
  assert.ok(!q.alive);
  go({}, G.ticks(G.ROUND_BREAK + G.COUNTDOWN) + 5);
  assert.equal(m.round!.number, 2);
  assert.ok(m.phase.is('play') && p.alive && q.alive);
  assert.deepEqual(
    [p.points, p.rank, p.grenades, p.sentries, m.sentries.length],
    [had.points, had.rank, had.grenades, had.sentries + 1, 0],
  );
});

test('Defenders win on time, and the first to three wins, after five rounds at most', () => {
  const { m, go } = setup(2, { mode: G.ATTACK_DEFEND });
  for (let i = 0; i < 5; i++) {
    if (i) go({}, G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
    assert.ok(m.phase.is('play'));
    m.phase.enter('play', 1);
    go();
    assert.equal(m.overtime, false);
  }
  assert.deepEqual(m.teamScores, [2, 3]);
  assert.deepEqual(m.view().won, ['Blue']);
});

test('A late defender plays at once, and reconnecting does not bring a splatted one back sooner', () => {
  const { m, join, leave, splat } = setup(4, { mode: G.ATTACK_DEFEND });
  const [a] = ids(m, G.RED);
  const [d] = ids(m, G.BLUE);
  splat(a, d);
  leave(d);
  join(d);
  assert.ok(!m.find(d)!.alive && m.find(d)!.back > G.ticks(G.DEFENSE_RESPAWN) - 60);
  join(5);
  join(6);
  assert.ok(m.find(ids(m, G.BLUE).find(id => id > 4)!)!.alive);
});
