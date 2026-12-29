import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { paintball } from './match.ts';
import { SKILLS, easeOn } from './robot.ts';
import { plain } from './sight.ts';
import { daring, Mood, skillOf, STYLES, temperOf, type Style, type Temper } from '../../engine/robots/temper.ts';
import { guideOf } from '../../engine/nav.ts';
import { newBody } from './physics.ts';
import { fieldFor } from './ring.ts';
import { worldOf } from './maps/index.ts';
import { type Kind } from './plan.ts';
import { crewOf, learn, open, setup, yard, yawOf } from './testing/robots.ts';
import { seeded } from './testing/match.ts';

/**
 * A robot facing someone standing in the open a few metres off, who is back on their feet at once when splatted. Each
 * control it gives, and the hits.
 */
function duel(skill: number, seed: number, ticks = 360) {
  const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1, skill }, yard, seed);
  const { m } = t;
  const me = m.find(1)!;
  const r = t.robots()[0];
  const crew = crewOf(m);
  const steps = crew.steps.bind(crew);
  const ks: K.Control[] = [];
  crew.steps = p => {
    const s = steps(p);
    ks.push(s[0].k);
    return s;
  };
  const d = 8 + (seed % 7);
  const a = r.yaw + ((seed % 5) - 2) * 0.2;
  Object.assign(r.body, { x: 12, y: 0, z: -24, vx: 0, vz: 0 });
  Object.assign(me.body, { x: 12 - Math.sin(a) * d, y: 0, z: -24 - Math.cos(a) * d, vx: 0, vz: 0 });
  let hits = 0;
  for (let i = 0; i < ticks; i++) {
    me.shield = r.shield = 0;
    Object.assign(me.body, { vx: 0, vz: 0 });
    t.go(1);
    hits += m.view().events.filter(e => e.e === 'hit' && e.on === 1).length;
    if (!me.alive) {
      me.alive = true;
      me.back = 0;
    }
  }
  return { ks, hits, me, r };
}

test('how many robots play', () => {
  const s = G.defaults();
  assert.equal(paintball.info.players[0], 1);
  for (const [fill, n, want] of [
    [1, 1, 1],
    [2, 1, 5],
    [2, 2, 4],
    [2, 5, 1],
    [0, 1, 0],
    [3, 1, 7],
    [3, 5, 3],
    [3, 8, 0],
  ]) {
    assert.equal(G.robotsFor({ ...s, fill }, n, G.CROWDS, G.MOST), want);
    const t = setup(n, { fill });
    assert.equal(t.robots().length, want);
    const v = t.m.view();
    assert.equal(new Set(v.players.map(p => p.id)).size, n + want);
    for (const p of v.players) {
      assert.equal(p.id < 0, !!p.bot);
      assert.ok(p.id > -100);
    }
    assert.equal(new Set(v.players.map(p => p.color)).size, n + want, 'colours');
    const red = v.players.filter(p => p.team === 0).length;
    assert.ok(Math.abs(red * 2 - n - want) <= 1, 'balance');
  }
  // Each map says how full it wants to be, but no more than it seats.
  const large = { few: 6, normal: 12, lots: 24 };
  assert.equal(G.robotsFor({ ...s, fill: 2 }, 1, large, G.MOST_LARGE), 11);
  assert.equal(G.robotsFor({ ...s, fill: 3 }, 1, large, G.MOST_LARGE), 23);
  assert.equal(
    G.robotsFor({ ...s, fill: 3, mode: G.FREE_FOR_ALL }, 1, large, G.mostFor(G.MOST_LARGE, G.FREE_FOR_ALL)),
    7,
  );
  assert.equal(G.robotsFor({ ...s, fill: 3 }, 1, large, 16), 15);
  assert.equal(G.robotsFor({ ...s, fill: 3 }, 1, large, G.MOST), 7);
});

test('waiting to start, the room has the robots learn the map chosen, as the mode plays it', () => {
  const w = fieldFor(worldOf(0), G.LAST_STANDING);
  paintball.prepare!({ ...G.defaults(), map: 0, mode: G.LAST_STANDING });
  assert.ok(guideOf(w, -1));
});

test('alone with robots: splat one, be splatted, win, lose and go again', async () => {
  await learn(yard);
  const { m, go } = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 });
  const me = m.find(1)!;
  const r = m.find(-1)!;
  const duel = () => {
    me.body = { ...me.body, x: 10, y: 0, z: -20 };
  };
  let seq = 0;
  // They are put face to face until each has splatted the other.
  for (let i = 0; i < 6000 && !me.outs; i++) {
    if (!r.alive || !me.alive) {
      go(1);
      continue;
    }
    me.shield = r.shield = 0;
    duel();
    go(1);
    if (i % 400 === 0) {
      r.body.x = 10;
      r.body.z = -26;
      r.body.y = 0;
    }
  }
  assert.ok(me.outs && r.splats, 'never splatted by the robot');
  while (!me.alive) go(1);
  for (let i = 0; i < 600 && !me.splats; i++) {
    if (!me.alive || !r.alive) {
      go(1);
      continue;
    }
    me.shield = 100;
    r.shield = 0;
    Object.assign(me.body, { x: 10, y: 0, z: -20, vx: 0, vz: 0 });
    Object.assign(r.body, { x: 10, y: 0, z: -24, vx: 0, vz: 0 });
    r.trail = [];
    m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, b: K.FIRE, yaw: 0, pitch: -0.1 }))] });
    go(1);
  }
  assert.ok(me.splats, 'never splatted the robot');
  me.splats = 10;
  m.phase.left = 1;
  go(1);
  assert.equal(m.phase.name, 'over');
  assert.deepEqual(m.view().won, ['p1']);
  const again = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 });
  again.m.find(-1)!.splats = 10;
  again.m.phase.left = 1;
  again.go(1);
  assert.deepEqual(again.m.view().won, [again.robots()[0].bot]);
  for (let i = 0; i < 400 && !again.m.result; i++) again.m.tick();
  assert.match(again.m.result!, new RegExp(again.robots()[0].bot));
  assert.equal(setup(1).m.phase.name, 'play');
});

test('alone with no robots there is nothing to forfeit, and it ends when time is up', () => {
  for (const mode of [0, 1, 2, 3, 4]) {
    const { m } = setup(1, { mode, fill: 0, minutes: 3 });
    for (let i = 0; i < 180 * 60 - 1; i++) m.tick();
    assert.equal(m.phase.name, 'play');
    m.tick();
    assert.equal(m.phase.name, 'over');
    assert.equal(m.view().won!.length, 1);
    while (!m.result) m.tick();
  }
});

test('people leaving: on while someone has an opponent, over when nobody is left', () => {
  const a = setup(2, { fill: 2 });
  a.gone(1);
  assert.equal(a.m.phase.name, 'play');
  a.gone(2);
  assert.equal(a.m.phase.name, 'over');
  a.m.view();
  const b = setup(2, { fill: 0 });
  b.gone(1);
  assert.equal(b.m.phase.name, 'over');
  const c = setup(1, { fill: 0 });
  c.come(2);
  c.gone(2);
  assert.equal(c.m.phase.name, 'play');
  c.gone(1);
  assert.equal(c.m.phase.name, 'over');
});

test('a late joiner takes a robot’s place when the field is full or the teams would be uneven', () => {
  const a = setup(1, { fill: 3 });
  a.m.tally = [4, 2];
  a.come(2);
  assert.equal(a.m.players.length, 8);
  assert.equal(a.robots().length, 6);
  assert.deepEqual(a.m.tally, [4, 2]);
  assert.equal(a.m.players.filter(p => p.team === 0).length, 4);
  assert.ok(a.m.find(2)!.alive);
  assert.notEqual(a.m.find(1)!.team, a.m.find(2)!.team);
  const b = setup(1, { fill: 2 });
  b.come(2);
  assert.equal(b.m.players.length, 6);
  const d = setup(1, { fill: 2, mode: G.FREE_FOR_ALL });
  d.come(2);
  assert.equal(d.robots().length, 5);
  for (let i = 2; i <= 8; i++) {
    if (!a.m.find(i)) a.come(i);
  }
  assert.equal(a.robots().length, 0);
  assert.equal(new Set(a.m.players.map(p => p.color)).size, 8);
  a.go(60);
});

test('skill makes them quicker and steadier', () => {
  for (const k of ['notice', 'wild'] as const) assert.ok(SKILLS[0][k] > SKILLS[1][k] && SKILLS[1][k] > SKILLS[2][k]);
});

test('each robot is its own: a temper of its own that lasts the match, and the same again from the same seed', async () => {
  await learn(yard);
  const tempers = (seed: number) => {
    const t = setup(1, { fill: 3 }, yard, seed);
    t.go(30);
    return t.robots().map(p => crewOf(t.m).robot(p));
  };
  const a = tempers(3);
  const b = tempers(3);
  const c = tempers(4);
  assert.deepEqual(
    a.map(r => r.temper),
    b.map(r => r.temper),
  );
  assert.notDeepEqual(
    a.map(r => r.temper),
    c.map(r => r.temper),
  );
  for (const k of ['bold', 'patient', 'steady', 'quick', 'jumpy', 'restless', 'spray', 'range'] as const) {
    const v = a.map(r => r.temper[k]);
    assert.ok(Math.max(...v) - Math.min(...v) > 0.3, k);
  }
  const notice = a.map(r => r.skill.notice);
  assert.ok(Math.max(...notice) / Math.min(...notice) > 1.3, 'some notice sooner than others');
  // Splatted and back, still the same robot.
  const t = setup(1, { fill: 1 });
  const r = t.robots()[0];
  const was = crewOf(t.m).robot(r).temper;
  r.alive = false;
  r.back = 1;
  t.go(3);
  assert.ok(r.life > 1);
  assert.equal(crewOf(t.m).robot(r).temper, was);
  assert.ok(crewOf(t.m).robot(r).mood.sore > 0.9, 'sore after a splat');
});

test('in a match between sides, neither side’s robots are much better than the other’s', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const t = setup(1, { mode: G.TEAM_BATTLE, fill: 3 }, yard, seed);
    const knack = [0, 0];
    t.go(2);
    for (const p of t.robots()) knack[p.team] += crewOf(t.m).robot(p).temper.knack;
    assert.ok(Math.abs(knack[0] - knack[1]) <= 1, `${knack}`);
  }
});

test('on the whole Easy, Normal and Hard keep their order, though one robot may beat another a level up', () => {
  const rnd = seeded(11);
  const tempers = Array.from({ length: 300 }, () => temperOf(rnd));
  const mean = (level: number, k: 'notice' | 'wild' | 'turn') =>
    Math.exp(tempers.reduce((a, t) => a + Math.log(skillOf(SKILLS[level], t)[k]), 0) / tempers.length);
  for (const k of ['notice', 'wild'] as const) assert.ok(mean(0, k) > mean(1, k) && mean(1, k) > mean(2, k), k);
  assert.ok(mean(0, 'turn') < mean(1, 'turn') && mean(1, 'turn') < mean(2, 'turn'));
  const easy = tempers.map(t => skillOf(SKILLS[0], t).wild);
  const normal = tempers.map(t => skillOf(SKILLS[1], t).wild);
  assert.ok(
    Math.min(...easy) < Math.max(...normal),
    'the steadiest easy robot is steadier than the shakiest normal one',
  );
});

test('their aim settles: the first balls are further off than later ones, and Hard hits more than Normal, Normal more than Easy', async () => {
  await learn(yard);
  const hits = [0, 0, 0];
  let early = 0;
  let late = 0;
  let ne = 0;
  let nl = 0;
  for (let seed = 1; seed <= 16; seed++) {
    for (const skill of [0, 1, 2]) {
      const { ks, hits: h, me, r } = duel(skill, seed);
      hits[skill] += h;
      let shots = 0;
      for (const [i, k] of ks.entries()) {
        if (k.b & K.FIRE) {
          const off = yawOf(k, r.body, me.body);
          if (shots++ < 3) {
            early += off;
            ne++;
          } else if (i > 120) {
            late += off;
            nl++;
          }
        }
      }
    }
  }
  assert.ok(ne && nl && early / ne > (late / nl) * 1.25, `first shots ${early / ne}, later ${late / nl}`);
  assert.ok(hits[0] < hits[1] && hits[1] < hits[2], `hits ${hits}`);
});

test('robots in one match play differently, and between fights look about rather than straight ahead', async () => {
  await learn(yard);
  type Tally = { fight: number; fire: number; low: number; strafe: number; walk: number; away: number };
  const tally = new Map<string, Tally>();
  // Two matches, as one alone is chancy.
  for (const seed of [8, 9]) {
    const { m } = setup(1, { mode: G.FREE_FOR_ALL, fill: 3, minutes: 3 }, yard, seed);
    const crew = crewOf(m);
    const steps = crew.steps.bind(crew);
    crew.steps = p => {
      const s = steps(p);
      const k = s[0].k;
      const r = crew.robot(p);
      const b = p.body;
      // Breaking a sentry is neither a fight nor a walk.
      if (!m.phase.is('play') || !p.alive || r.doing === 'wreck') return s;
      const n = tally.get(`${seed} ${p.id}`) ?? { fight: 0, fire: 0, low: 0, strafe: 0, walk: 0, away: 0 };
      tally.set(`${seed} ${p.id}`, n);
      // Fighting someone in sight, rather than someone just gone behind something.
      if (r.foe) {
        const o = m.find(r.foe);
        if (!o || !plain(m, p, o)) return s;
        n.fight++;
        if (k.b & K.FIRE) n.fire++;
        if (k.b & K.CROUCH) n.low++;
        n.strafe += Math.abs(k.side);
      } else if (Math.hypot(b.vx, b.vz) > 3 && b.ground) {
        n.walk++;
        if (
          Math.abs(Math.atan2(Math.sin(k.yaw - Math.atan2(-b.vx, -b.vz)), Math.cos(k.yaw - Math.atan2(-b.vx, -b.vz)))) >
          0.7
        )
          n.away++;
      }
      return s;
    };
    while (m.phase.is('play')) {
      m.tick();
      m.view();
    }
  }
  const all = [...tally.values()];
  const spread = (f: (n: Tally) => number) => {
    const v = all.map(f);
    return Math.max(...v) - Math.min(...v);
  };
  assert.equal(all.length, 14);
  assert.ok(spread(n => n.fire / n.fight) > 0.15, 'how much they fire');
  assert.ok(spread(n => n.low / n.fight) > 0.1, 'how much they crouch');
  assert.ok(spread(n => n.strafe / n.fight) > 0.1, 'how much they strafe');
  for (const n of all) assert.ok(n.away > n.walk * 0.03 && n.away < n.walk * 0.6, `looked away ${n.away} of ${n.walk}`);
});

test('over a match each has a way of playing of its own, which changes, and teammates don’t all do one thing', async () => {
  const w = worldOf(1);
  await learn(w);
  const { m } = setup(1, { mode: G.TEAM_BATTLE, fill: 3, minutes: 3 }, w, 9);
  const crew = crewOf(m);
  const time = new Map<number, Partial<Record<Kind, number>>>();
  let same = 0;
  let looks = 0;
  for (let t = 0; m.phase.is('play'); t++) {
    m.tick();
    if (t % 2) m.view();
    if (t % 10) continue;
    for (const team of [0, 1]) {
      const kinds = m.players.filter(p => p.bot && p.alive && p.team === team).map(p => crew.robot(p).plan?.kind);
      if (kinds.length >= 3) {
        looks++;
        if (kinds.every(k => k === kinds[0])) same++;
      }
    }
    for (const p of m.players) {
      if (p.bot && p.alive) {
        const k = crew.robot(p).plan?.kind;
        const n = time.get(p.id) ?? {};
        if (k) n[k] = (n[k] ?? 0) + 1;
        time.set(p.id, n);
      }
    }
  }
  const top = [...time.values()].map(n => Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]);
  assert.ok(new Set(top).size >= 3, `what each did most: ${top}`);
  for (const n of time.values()) assert.ok(Object.keys(n).length >= 2, `only ever ${Object.keys(n)}`);
  assert.ok(same < looks * 0.2, `a whole team doing one thing ${same} of ${looks}`);
});

test('a match with robots goes exactly the same way again from the same seed', async () => {
  const w = worldOf(1);
  await learn(w);
  const run = () => {
    const { m, go } = setup(1, { mode: G.TEAM_BATTLE, fill: 3 }, w, 9);
    for (const p of m.players) {
      if (p.bot) p.grenades = 1;
    }
    go(G.ticks(60));
    return m.players.map(p => [
      p.body.x,
      p.body.y,
      p.body.z,
      p.splats,
      p.outs,
      p.grenades,
      p.weapon.gun,
      p.bot ? crewOf(m).robot(p).plan?.kind : '',
    ]);
  };
  assert.deepEqual(run(), run());
});

test('robots come in styles that show: a match deals out a mix, a Rusher is bolder than an Anchor, and everyone is told which is which', () => {
  const rnd = seeded(7);
  const mean = (style: Style, k: keyof Omit<Temper, 'style'>) => {
    let n = 0;
    for (let i = 0; i < 200; i++) n += temperOf(rnd, style)[k];
    return n / 200;
  };
  assert.ok(mean('Rusher', 'bold') > mean('Anchor', 'bold') + 0.3);
  assert.ok(mean('Anchor', 'patient') > mean('Rusher', 'patient') + 0.4);
  assert.ok(mean('Marksman', 'range') > mean('Rusher', 'range') + 0.4);
  assert.ok(mean('Lurker', 'sly') > 0.75 && mean('Support', 'company') > 0.75);
  const t = setup(1, { fill: 3 }, yard, 4);
  t.go(2);
  assert.equal(new Set(t.robots().map(p => crewOf(t.m).robot(p).temper.style)).size, 6);
  for (const p of t.m.view().players)
    assert.equal(!!p.style && (STYLES as readonly string[]).includes(p.style), !!p.bot);
});

test('splatted again and again without splatting anyone, they get reckless, and a splat of their own mends it', () => {
  const t = temperOf(seeded(2), 'Anchor');
  const m = new Mood();
  const calm = daring(t, m);
  m.out(t, 0);
  m.out(t, 0);
  assert.ok(m.tilt > 0.3 && daring(t, m) > calm + 0.1);
  for (let i = 0; i < 60 * 60; i++) m.tick();
  assert.ok(m.tilt < 0.3, 'fades');
  m.out(t, 0);
  m.out(t, 0);
  m.out(t, 1);
  assert.ok(m.tilt < 0.3, 'mended');
});

test('robots go easier on a person well down on splats, never on a robot', () => {
  const as = (id: number, splats: number, outs: number) => ({ id, splats, outs }) as Parameters<typeof easeOn>[0];
  assert.equal(easeOn(as(1, 10, 13)), 0);
  assert.ok(easeOn(as(1, 5, 14)) > 0 && easeOn(as(1, 5, 14)) < 1);
  assert.equal(easeOn(as(1, 0, 40)), 1);
  assert.equal(easeOn(as(-1, 0, 40)), 0);
});

test('orders dispatch living allies after a delay, travel to the mark and expire', async () => {
  await learn(open);
  const { m, go, robots } = setup(1, { fill: 3 }, open);
  const me = m.find(1)!;
  const crew = crewOf(m);
  for (const q of robots()) {
    if (q.team !== me.team) q.alive = false;
    else q.body = newBody(0, 0, 15);
  }
  me.body = newBody(0, 0, 10);
  me.yaw = 0;
  me.pitch = -0.1;
  const issue = (order: K.Order) => m.input(1, { a: 'order', order });
  issue('Defend here');
  const reply = m.viewFor(1).reply!;
  assert.equal(reply.bots.length, 2);
  issue('Regroup');
  assert.equal(m.viewFor(1).reply, reply);
  const q = m.find(reply.bots[0])!;
  const r = crew.robot(q);
  const job = crew.orders.current(crew, q)!;
  assert.equal(q.team, me.team);
  assert.ok(job.target.z < 0 && job.target.z > -10);
  me.yaw = Math.PI;
  go(10);
  assert.notEqual(r.plan?.to, job.target);
  go(50);
  assert.equal(r.plan?.to, job.target);
  assert.equal(r.plan?.face, 0, 'turning away after the order does not rotate the defensive post');
  go(G.ticks(5));
  assert.ok(Math.abs(q.body.z - job.target.z) < 3);
  assert.equal(m.viewFor(1).reply, undefined);
  for (const order of ['Follow me', 'Help me', 'Attack here', 'Regroup'] as const) {
    issue(order);
    const bots = m.viewFor(1).reply!.bots;
    assert.equal(bots.length, order === 'Follow me' ? 1 : order === 'Regroup' ? Math.min(4, crew.mates(me).length) : 2);
    go(75);
    const plan = crew.robot(m.find(bots[0])!).plan!;
    assert.equal(plan.kind, order === 'Attack here' ? 'push' : order === 'Regroup' ? 'hold' : 'mate');
    if (plan.kind === 'mate') assert.equal(plan.mate, me.id);
  }
  go(G.ticks(12));
  assert.ok(robots().every(p => !crew.orders.current(crew, p)));
});

test('solo players cannot order opponents', () => {
  const { m } = setup(1, { mode: G.FREE_FOR_ALL, fill: 2 });
  m.input(1, { a: 'order', order: 'Help me' });
  assert.equal(m.viewFor(1).reply, undefined);
});

test('a defender stays on a contested point after resetting capture and releases it when clear', async () => {
  const map = G.MAP_NAMES.indexOf('Dragon’s Keep');
  const w = worldOf(map);
  await learn(w);
  const { m, robots } = setup(1, { map, mode: G.ATTACK_DEFEND, fill: 2 }, w);
  const guard = robots().find(p => p.team !== m.round!.attack)!;
  const robot = crewOf(m).robot(guard);
  m.round!.capture = 1;
  robot.tick(guard);
  assert.equal(robot.facts().mind.errand, 'contest');
  m.round!.capture = 0;
  m.hill.state = 'contested';
  robot.tick(guard);
  assert.equal(robot.facts().mind.errand, 'contest');
  m.hill.state = 'empty';
  robot.tick(guard);
  assert.equal(robot.facts().mind.errand, null);
});

test('a new life cancels orders, including orders the robot has yet to hear', () => {
  const { m } = setup(1, { fill: 3 }, open);
  const me = m.find(1)!;
  const c = crewOf(m);
  m.input(1, { a: 'order', order: 'Help me' });
  const [a, b] = m.viewFor(1).reply!.bots.map(id => m.find(id)!);
  assert.ok(c.orders.current(c, a));
  a.life++;
  assert.equal(c.orders.current(c, a), undefined);
  assert.ok(c.orders.current(c, b));
  me.life++;
  assert.equal(c.orders.current(c, b), undefined);
});

test('team plans cover the direct route, a flank and a defensive post while ahead', async () => {
  await learn(open);
  const { m, go } = setup(1, { mode: G.TEAM_BATTLE, fill: 3 }, open);
  const me = m.find(1)!;
  const crew = crewOf(m);
  m.tally[me.team] = 2;
  go(2);
  const plans = crew.mates(me).map(p => crew.robot(p).plan?.kind);
  for (const kind of ['push', 'flank', 'hold'] as const) assert.ok(plans.includes(kind), plans.join(', '));
});

test('one helper investigates an isolated sighting after the call travels, without tracking a hidden opponent', async () => {
  await learn(open);
  const { m } = setup(1, { mode: G.TEAM_BATTLE, fill: 3 }, open);
  const me = m.find(1)!;
  const crew = crewOf(m);
  const enemy = m.players.find(p => p.team !== me.team)!;
  const mates = crew.mates(me);
  const received: number[] = [];
  me.body = newBody(0, 0, 0);
  enemy.body = newBody(15, 0, 0);
  for (const [i, p] of mates.entries()) {
    p.body = newBody(10 - i * 5, 0, 0);
    p.weapon.gun = G.RIFLE;
    const robot = crew.robot(p);
    const told = robot.told.bind(robot);
    robot.told = (q, s, hunt) => {
      assert.equal(s.x, 15);
      if (hunt) received.push(q.id);
      told(q, s, hunt);
    };
  }
  crew.call(me, enemy, true);
  enemy.body.x = -25;
  m.ticks += G.ticks(0.3);
  crew.tick();
  assert.equal(received.length, 0);
  m.ticks += G.ticks(1);
  crew.tick();
  assert.deepEqual(received, [mates[0].id]);
  const helper = crew.robot(mates[0]);
  assert.deepEqual(helper.facts().feel.rumour, [15, 0, 0]);
  assert.equal(helper.foe, 0);
});
