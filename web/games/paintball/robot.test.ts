import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { PaintballMatch, paintball } from './match.ts';
import { HOLD, SKILLS, easeOn } from './robot.ts';
import { plain } from './sight.ts';
import type { Crew } from './crew.ts';
import { daring, Mood, skillOf, STYLES, temperOf, type Style, type Temper } from './temper.ts';
import { guideOf } from '../../engine/nav.ts';
import { fieldFor, radiusOf } from './ring.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { lieAt } from '../../engine/world.ts';
import { newBody } from './physics.ts';
import { testYard } from './maps/test-yard.ts';
import { Kit } from '../../engine/kit.ts';
import { camp, past, perch, type Kind } from './plan.ts';
import { testMatch } from '../../kit/testing/match.ts';

// They look for a way for a millisecond a tick, so by the real clock no two matches would go alike, even from one seed.
mock.method(performance, 'now', () => 0);
const yard = testYard();
const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;
/** Outside a real match nothing gives it time to learn the map. */
const learn = async (w: typeof yard) => {
  while (!guideOf(w, 200)) await new Promise(f => setTimeout(f, 11));
};
function setup(n: number, change: Partial<G.Settings> = {}, w = yard, seed = 3) {
  const t = testMatch(
    {
      ...paintball,
      start: ctx => new PaintballMatch({ ...ctx, settings: ctx.settings as G.Settings }, w, seeded(seed)),
    },
    n,
    { map: 0, ...change },
  );
  const { m } = t;
  while (m.phase.is('ready')) t.tick();
  const go = (n: number) => {
    for (let i = 0; i < n && !m.phase.is('over'); i++) {
      t.tick();
      if (i % 2) m.view();
    }
  };
  const come = (id: number) => t.join(id, id - 1);
  const robots = () => m.players.filter(p => p.bot);
  return { m, go, gone: t.remove, come, robots };
}

test('defenders walk back to their opening post after respawning outside', async () => {
  const w = worldOf(0);
  await learn(fieldFor(w, G.ATTACK_DEFEND));
  const { m, robots, go } = setup(1, { mode: G.ATTACK_DEFEND, fill: 2 }, w);
  const defender = robots().find(p => p.team !== m.round!.attack)!;
  const { x, y, z } = defender.body;
  for (const p of m.players) p.alive = false;
  defender.back = 1;
  go(1);
  const distance = () => Math.hypot(defender.body.x - x, defender.body.y - y, defender.body.z - z);
  assert.ok(distance() > 10);
  go(G.ticks(1));
  assert.deepEqual(crewOf(m).robot(defender).facts().mind.to, [x, y, z]);
  go(G.ticks(14));
  assert.ok(distance() < 2);
});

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

const crewOf = (m: PaintballMatch) => (m as unknown as { crew: Crew }).crew;
const yawOf = (k: { yaw: number }, from: { x: number; z: number }, to: { x: number; z: number }) =>
  Math.abs(
    Math.atan2(
      Math.sin(k.yaw - Math.atan2(from.x - to.x, from.z - to.z)),
      Math.cos(k.yaw - Math.atan2(from.x - to.x, from.z - to.z)),
    ),
  );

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

test('paint from behind startles them: no instant turn, then some spin round to face it and some run for it', async () => {
  await learn(yard);
  let spun = 0;
  let ran = 0;
  for (let seed = 1; seed <= 16; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const crew = crewOf(m);
    const steps = crew.steps.bind(crew);
    let last: K.Control = K.IDLE;
    crew.steps = p => {
      const s = steps(p);
      last = s[0].k;
      return s;
    };
    t.go(30);
    Object.assign(r.body, { x: 12, y: 0, z: -22, vx: 0, vz: 0 });
    // Behind them, and too low to be seen past.
    Object.assign(me.body, {
      x: 12 + Math.sin(last.yaw) * 7,
      y: 0,
      z: -22 + Math.cos(last.yaw) * 7,
      vx: 0,
      vz: 0,
      crouch: true,
    });
    me.shield = 100;
    // Paint landing on them, stopped by their shield, as if from nowhere.
    crew.paint([r.body.x, r.body.y + 1, r.body.z], me, me.body);
    const at = { ...r.body };
    for (let i = 0; i < 4; i++) {
      t.go(1);
      assert.ok(yawOf(last, r.body, me.body) > 1.2, 'turned at once');
    }
    let faced = false;
    for (let i = 0; i < 60; i++) {
      me.body.vx = me.body.vz = 0;
      t.go(1);
      faced ||= yawOf(last, r.body, me.body) < 0.8;
    }
    if (faced) spun++;
    else if (Math.hypot(r.body.x - at.x, r.body.z - at.z) > 1.5) ran++;
  }
  assert.ok(spun && ran, `spun ${spun}, ran ${ran}`);
});

test('paint going past their head from behind is felt though it lands far off; paint well wide isn’t', async () => {
  await learn(yard);
  const felt = (wide: number) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 1);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const crew = crewOf(m);
    const R = crew.robot(r) as unknown as { trace: { felt?: boolean } | null; hand: { yaw: number } };
    t.go(30);
    let seq = 0;
    // Facing away, along the open middle, with me well behind them and out of sight.
    const hold = () => {
      Object.assign(r.body, { x: 0, y: 0, z: -10, vx: 0, vz: 0 });
      R.hand.yaw = 0;
      Object.assign(me.body, { x: 0, y: 0, z: 14, vx: 0, vz: 0, crouch: false });
      me.shield = r.shield = 100;
    };
    hold();
    const yaw = Math.atan2(-wide, 24);
    m.input(1, { a: 'run', k: [K.pack(++seq, K.tidy({ ...K.IDLE, b: K.FIRE, yaw, pitch: 0 }))] });
    for (let i = 0; i < 40 && !R.trace?.felt; i++) {
      hold();
      t.go(1);
    }
    return !!R.trace?.felt;
  };
  assert.equal(felt(1), true, 'a near miss went unfelt');
  assert.equal(felt(6), false);
});

test('a gun going off out of sight 35 m away is heard, and they look that way rather than go', async () => {
  await learn(yard);
  const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 1);
  const { m } = t;
  const me = m.find(1)!;
  const r = t.robots()[0];
  const crew = crewOf(m);
  const R = crew.robot(r) as unknown as { intel: { x: number; z: number }[]; rumour: unknown; hand: { yaw: number } };
  t.go(30);
  // Facing away, with me far behind them, firing into the air.
  const hold = () => {
    Object.assign(r.body, { x: 0, y: 0, z: -14, vx: 0, vz: 0 });
    R.hand.yaw = 0;
    Object.assign(me.body, { x: 0, y: 0, z: 21, vx: 0, vz: 0 });
    me.shield = r.shield = 100;
  };
  hold();
  m.input(1, { a: 'run', k: [K.pack(1, K.tidy({ ...K.IDLE, b: K.FIRE, yaw: 0, pitch: 1.2 }))] });
  hold();
  t.go(1);
  assert.ok(
    R.intel.some(s => Math.hypot(s.x - me.body.x, s.z - me.body.z) < 5),
    'never heard',
  );
  assert.equal(R.rumour, null);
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

test('three minutes of robots on every map: never stuck, never firing at someone they can’t see, never turning at once, never holding a spot for ever', async () => {
  for (const [map] of MAPS.entries()) {
    const w = worldOf(map);
    await learn(w);
    const { m } = setup(1, { map, mode: map % 2 ? G.FREE_FOR_ALL : G.TEAM_BATTLE, fill: 3, minutes: 3 }, w, map + 3);
    const crew = (
      m as unknown as {
        crew: {
          steps(p: unknown): { k: K.Control }[];
          robots: Map<number, { foe: number; waiting: boolean; doing: string; skill: { turn: number } }>;
        };
      }
    ).crew;
    const steps = crew.steps.bind(crew);
    const yaws = new Map<number, [number, number]>();
    crew.steps = p0 => {
      const p = p0 as PaintballMatch['players'][number];
      const s = steps(p);
      const k = s[0].k;
      const was = yaws.get(p.id);
      if (m.phase.is('play') && p.alive) {
        // Paint kept going for a moment where someone was just seen going out of sight is fine; firing at nobody at all
        // isn't.
        const tr = (crew.robots.get(p.id) as unknown as { trace: { at: number; felt?: boolean } | null }).trace;
        const fresh = !!tr && !tr.felt && m.ticks - tr.at < G.ticks(2);
        // So is paint on a sentry of the other side, and paint fired down to climb in flight.
        if (k.b & K.FIRE && !fresh && !['wreck', 'fly'].includes(crew.robots.get(p.id)!.doing))
          assert.ok(
            m.players.some(o => o !== p && o.alive && (!m.teams || o.team !== p.team) && plain(m, p, o)),
            `${p.bot} fired blind`,
          );
        if (was && was[1] === p.life)
          assert.ok(
            Math.abs(Math.atan2(Math.sin(k.yaw - was[0]), Math.cos(k.yaw - was[0]))) <
              crew.robots.get(p.id)!.skill.turn / 60 + 1e-3,
          );
        yaws.set(p.id, [k.yaw, p.life]);
      }
      return s;
    };
    const at = new Map<number, { x: number; y: number; z: number; life: number; t: number }>();
    const stood = new Map<number, number>();
    let outs = 0;
    let under = 0;
    let up = 0;
    for (let t = 0; m.phase.is('play'); t++) {
      m.tick();
      if (t % 2) m.view();
      if (t % 10) continue;
      for (const p of m.players) {
        if (p.bot && p.alive) {
          const b = p.body;
          const q = at.get(p.id);
          const r = crew.robots.get(p.id)!;
          const h = b.y - lieAt(w, b.x, b.z);
          if (h < -1.3) under++;
          else if (h > 1.3) up++;
          // Standing still on purpose is no more than a hold at a time. Only a robot that means to go somewhere can be
          // stuck.
          if (r.waiting) {
            const s = stood.get(p.id) ?? t;
            stood.set(p.id, s);
            assert.ok(
              t - s < G.ticks(HOLD + 1),
              `${w.name}: ${p.bot} stood at ${b.x}, ${b.y}, ${b.z} for ${(t - s) / 60} s`,
            );
          } else {
            stood.delete(p.id);
          }
          if (!q || q.life !== p.life || r.foe || r.waiting || Math.hypot(b.x - q.x, b.y - q.y, b.z - q.z) > 1.5)
            at.set(p.id, { x: b.x, y: b.y, z: b.z, life: p.life, t });
          else assert.ok(t - q.t < 600, `${w.name}: ${p.bot} stuck at ${b.x}, ${b.y}, ${b.z}`);
        }
      }
    }
    for (const p of m.players) outs += p.outs;
    assert.ok(outs > 20, `${w.name}: ${outs} outs`);
    assert.ok(under && up, `${w.name}: nobody climbed or went underground`);
  }
});

test('in a battle between sides, spots to hold are on their own side of the middle, or not far past it, and nowhere near the other side’s way in', async () => {
  const rnd = seeded(5);
  for (const map of [1, 4, 6]) {
    const w = worldOf(map);
    const g = (await learn(w), guideOf(w, 0)!);
    for (const team of [0, 1]) {
      const home = camp(w, team);
      const away = camp(w, 1 - team);
      const sides = { home, away };
      let past0 = 0;
      let past1 = 0;
      let near = 0;
      for (let i = 0; i < 100; i++) {
        const t = temperOf(rnd);
        const sn = i % 3 === 0;
        const front = { x: away.x * 0.6, y: 0, z: away.z * 0.6 };
        const b = newBody(home.x * 0.8, 0, home.z * 0.8);
        const was = perch(g, b, front, t, sn, [], rnd);
        const now = perch(g, b, front, t, sn, [], rnd, sides);
        const at = (j: number) => [g.nav.x[j], g.nav.z[j]] as const;
        if (past(sides, ...at(was)) > 0) past0++;
        if (past(sides, ...at(now)) > 0) past1++;
        if (Math.hypot(at(now)[0] - away.x, at(now)[1] - away.z) < 30) near++;
      }
      assert.ok(past1 <= 15 && past1 < past0 / 2, `${w.name}: ${past1} of 100 past the middle, ${past0} without sides`);
      assert.equal(near, 0, `${w.name}: near their way in`);
    }
  }
});

test('in hill modes they hold it', async () => {
  const w = worldOf(2);
  await learn(w);
  // Some minutes they only fight on the way up, as people do, but not most.
  let held = 0;
  for (let seed = 3; seed < 23; seed++) {
    const { m, go } = setup(1, { mode: G.KING_HILL, fill: 2 }, w, seed);
    go(3600);
    if (m.players.some(p => p.bot && m.scoreOf(p) > 0)) held++;
  }
  assert.ok(held >= 15, `held it in ${held} of 20`);
});

test('over a match each has a way of playing of its own, which changes, and teammates don’t all do one thing', async () => {
  const w = worldOf(1);
  await learn(w);
  const { m } = setup(1, { mode: G.TEAM_BATTLE, fill: 3, minutes: 3 }, w, 8);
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

test('on every map some lives are played with the Sniper, fought from further off, and they still splat people with it', async () => {
  const far = G.GUNS.map(() => 0);
  const ticks = G.GUNS.map(() => 0);
  const lives = G.GUNS.map(() => new Set<string>());
  const splats = G.GUNS.map(() => 0);
  for (const [map] of MAPS.entries()) {
    for (const seed of [2, 3]) {
      const w = worldOf(map);
      await learn(w);
      const { m } = setup(
        1,
        { map, mode: (map + seed) % 2 ? G.FREE_FOR_ALL : G.TEAM_BATTLE, fill: 3, minutes: 3 },
        w,
        seed,
      );
      const crew = crewOf(m);
      const steps = crew.steps.bind(crew);
      const chose = new Map<number, string>();
      crew.steps = p => {
        // The gun they chose a tick ago took.
        if (chose.get(p.id)?.startsWith(`${p.life} `)) assert.equal(chose.get(p.id), `${p.life} ${p.weapon.gun}`);
        const s = steps(p);
        const k = s[0].k;
        const r = crew.robot(p);
        const o = r.foe ? m.find(r.foe) : undefined;
        const g = r.gun;
        chose.set(p.id, `${p.life} ${g}`);
        if (m.phase.is('play') && p.alive) {
          lives[g].add(`${map} ${seed} ${p.id} ${p.life}`);
          // In hand is that or something to throw or put down, so nothing sent could change it by mistake.
          assert.ok(K.itemOf(k) === g || K.itemOf(k) >= G.GRENADE);
          if (o) {
            far[g] += Math.hypot(o.body.x - p.body.x, o.body.z - p.body.z);
            ticks[g]++;
          }
        }
        return s;
      };
      while (m.phase.is('play')) {
        m.tick();
        for (const e of m.view().events) {
          if (e.e === 'out' && e.by < 0) splats[m.find(e.by)!.weapon.gun]++;
        }
      }
    }
  }
  assert.ok(lives[G.SNIPER].size >= 8 && lives[G.SNIPER].size < lives[G.RIFLE].size, `lives ${lives.map(l => l.size)}`);
  assert.ok(
    far[G.SNIPER] / ticks[G.SNIPER] > (far[G.RIFLE] / ticks[G.RIFLE]) * 1.1,
    `fought from ${far[0] / ticks[0]} with the Rifle, ${far[1] / ticks[1]} with the Sniper`,
  );
  assert.ok(
    splats[G.SNIPER] >= lives[G.SNIPER].size / 3,
    `${splats[G.SNIPER]} Sniper splats in ${lives[G.SNIPER].size} lives`,
  );
  // Now and then one takes the RPG, and lobs it to some effect.
  assert.ok(lives[G.RPG].size >= 2 && splats[G.RPG] >= 1, `${splats[G.RPG]} RPG splats in ${lives[G.RPG].size} lives`);
});

/** An open yard with a wall to duck behind at x 14, z 1 to 7. */
const walled = (() => {
  const k = new Kit({ name: 'walled', w: 64, d: 56 });
  k.zone(-20, 0, 20, 6, 6);
  for (let i = 0; i < 8; i++) {
    k.spawn(0, -28, -14 + i * 4);
    k.spawn(1, 28, -14 + i * 4);
  }
  k.box(0.4, 3, 6, '#fff', 14, 0, 4);
  return k.done();
})();

test('a robot with a grenade lobs it after someone who ducks out of sight, near enough to catch them, and never on itself', async () => {
  await learn(walled);
  let thrown = 0;
  let near = 0;
  const off: number[] = [];
  for (let seed = 1; seed <= 6; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, walled, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    r.grenades = 1;
    bot.temper.grenades = 1;
    (bot as unknown as { hand: { yaw: number } }).hand.yaw = -Math.PI / 2;
    const at = (x: number, z: number, vx = 0, vz = 0) => Object.assign(me.body, { x, y: 0, z, vx, vz });
    // In the open in front of them until they are on it, then round behind the wall.
    for (let i = 0; i < 300 && !bot.foe; i++) {
      me.shield = 100;
      at(12, 0);
      Object.assign(r.body, { x: 0, y: 0, z: 0, vx: 0, vz: 0 });
      t.go(1);
    }
    assert.ok(bot.foe, 'never saw them');
    for (let z = 0; z < 4; z += 0.1) {
      me.shield = 100;
      at(12, z, 0, 6);
      t.go(1);
    }
    for (let x = 12; x < 16; x += 0.1) {
      me.shield = 100;
      at(x, 4, 6, 0);
      t.go(1);
    }
    let boom: K.Vec | undefined;
    for (let i = 0; i < 240 && !boom; i++) {
      me.shield = 0;
      at(16, 4);
      t.go(1);
      for (const e of m.view().events) {
        if (e.e === 'boom') boom = e.at;
      }
    }
    assert.ok(r.alive);
    if (!boom) continue;
    thrown++;
    assert.ok(Math.hypot(boom[0] - r.body.x, boom[2] - r.body.z) > G.BLAST, 'at their own feet');
    off.push(Math.hypot(boom[0] - 16, boom[2] - 4));
    if (off.at(-1)! < G.BLAST) near++;
  }
  assert.ok(thrown >= 4, `threw ${thrown} of 6`);
  // Judged by eye, so no two land alike.
  assert.ok(
    near >= thrown / 2 && Math.max(...off) - Math.min(...off) > 1,
    `${near} of ${thrown} near enough, landing ${off.map(d => d.toFixed(1))} m off`,
  );
});

test('a robot with a grenade that loses someone too far off to throw at goes after them and throws once near enough', async () => {
  await learn(walled);
  let thrown = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1, skill: 2 }, walled, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    r.grenades = 1;
    r.weapon.gun = G.RIFLE;
    Object.assign(bot.temper, { grenades: 1, bold: 1, patient: 0 });
    (bot as unknown as { hand: { yaw: number } }).hand.yaw = -Math.PI / 2;
    const at = (z: number) => {
      me.shield = 100;
      Object.assign(me.body, { x: 16, y: 0, z, vx: 0, vz: 0 });
    };
    // Seen in the open 30 m off, then behind the wall.
    for (let i = 0; i < 300 && !bot.foe; i++) {
      at(-3);
      Object.assign(r.body, { x: -14, y: 0, z: 0, vx: 0, vz: 0 });
      t.go(1);
    }
    assert.ok(bot.foe, 'never saw them');
    let from = Infinity;
    for (let i = 0; i < G.ticks(10) && from === Infinity; i++) {
      at(4);
      t.go(1);
      for (const e of m.view().events) {
        if (e.e === 'toss' && e.by === r.id) from = Math.hypot(e.at[0] - 16, e.at[2] - 4);
      }
    }
    if (from === Infinity) continue;
    thrown++;
    assert.ok(from < 25 && from > G.BLAST, `thrown from ${from} m`);
  }
  assert.ok(thrown >= 3, `threw ${thrown} of 6`);
});

test('someone out of sight behind a wall for a moment is still the one they are on, and someone gone for longer is let go', async () => {
  await learn(walled);
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, walled, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    r.grenades = 0;
    (bot as unknown as { hand: { yaw: number } }).hand.yaw = -Math.PI / 2;
    // In the open at (20, -2), or behind the wall from them at (20, 4).
    const at = (z: number) => {
      me.shield = 100;
      Object.assign(me.body, { x: 20, y: 0, z, vx: 0, vz: 0 });
      Object.assign(r.body, { x: 0, y: 0, z: 0, vx: 0, vz: 0 });
      r.shield = 100;
    };
    for (let i = 0; i < 300 && !bot.foe; i++) {
      at(-2);
      t.go(1);
    }
    assert.equal(bot.foe, me.id, 'never saw them');
    for (let i = 0; i < 30; i++) {
      at(-2);
      t.go(1);
    }
    for (let i = 0; i < 12; i++) {
      at(4);
      t.go(1);
      assert.equal(bot.foe, me.id, 'let go at once');
      assert.equal(bot.doing, 'fight');
    }
    for (let i = 0; i < 12; i++) {
      at(-2);
      t.go(1);
      assert.equal(bot.foe, me.id);
    }
    for (let i = 0; i < 60; i++) {
      at(4);
      t.go(1);
    }
    assert.equal(bot.foe, 0, 'never let go');
  }
});

test('a robot with a sentry on the hill modes puts it down covering the hill', async () => {
  for (const map of [0, 2]) {
    for (const seed of [1, 2, 3]) {
      const w = worldOf(map);
      await learn(w);
      const t = setup(1, { map, mode: G.KING_HILL, fill: 1 }, w, seed);
      const { m } = t;
      const r = t.robots()[0];
      m.leave(1);
      r.sentries = 1;
      for (let i = 0; i < G.ticks(40) && !m.sentries.length; i++) t.go(1);
      const s = m.sentries[0];
      const z = w.zone;
      assert.ok(s, 'never put it down');
      const d = Math.hypot(z.x - s.x, z.z - s.z);
      const off = Math.atan2(
        Math.sin(Math.atan2(s.x - z.x, s.z - z.z) - s.yaw),
        Math.cos(Math.atan2(s.x - z.x, s.z - z.z) - s.yaw),
      );
      assert.ok(d > 3 && d < G.SENTRY_RANGE - 3 && Math.abs(off) < G.SENTRY_ARC, `${d} m off, ${off} from facing it`);
    }
  }
});

test('who they go after: whoever splatted them last, over someone a little nearer', async () => {
  await learn(yard);
  const first = (grudge: boolean) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 5);
    t.come(2); // two people and a robot
    const { m } = t;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    const a = m.find(1)!;
    const b = m.find(2)!;
    t.go(1);
    if (grudge) {
      bot.mood.by = 2;
      bot.mood.sore = 1;
    }
    (bot.skill as { notice: number }).notice = 0.01;
    const yaw = (bot as unknown as { hand: { yaw: number } }).hand.yaw;
    for (let i = 0; i < 12 && !bot.foe; i++) {
      Object.assign(r.body, { x: 12, y: 0, z: -24, vx: 0, vz: 0 });
      for (const [p, d, s] of [
        [a, 8, 0.25],
        [b, 11, -0.25],
      ] as const) {
        Object.assign(p.body, { x: 12 - Math.sin(yaw + s) * d, y: 0, z: -24 - Math.cos(yaw + s) * d, vx: 0, vz: 0 });
        p.shield = 100;
        p.yaw = Math.atan2(p.body.x - 12, p.body.z + 24);
      }
      t.go(1);
    }
    return bot.foe;
  };
  assert.equal(first(false), 1);
  assert.equal(first(true), 2);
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

test('someone running close behind them is heard; someone creeping, crouched, isn’t', async () => {
  await learn(yard);
  const heard = (creep: boolean) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, yard, 3);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    const hid = bot as unknown as { watch: unknown; hand: { yaw: number } };
    t.go(30);
    hid.watch = null;
    for (let i = 0; i < 60; i++) {
      const yaw = hid.hand.yaw;
      Object.assign(r.body, { x: 12, y: 0, z: -22, vx: 0, vz: 0 });
      Object.assign(me.body, {
        x: 12 + Math.sin(yaw) * 5,
        y: 0,
        z: -22 + Math.cos(yaw) * 5,
        vx: creep ? 1.5 : 6,
        vz: 0,
        crouch: creep,
        ground: true,
      });
      me.shield = 100;
      t.go(1);
      if (bot.foe) return false;
    }
    return !!hid.watch;
  };
  assert.equal(heard(false), true);
  assert.equal(heard(true), false);
});

test('a robot that spots someone shouts it, and a teammate who can’t see them soon knows where they are', async () => {
  await learn(walled);
  const t = setup(1, { mode: G.TEAM_BATTLE, fill: 2 }, walled, 2);
  const { m } = t;
  const me = m.find(1)!;
  const crew = crewOf(m);
  const [a, b] = t.robots().filter(p => p.team !== me.team);
  const A = crew.robot(a);
  const B = crew.robot(b);
  (A.skill as { notice: number }).notice = 0.01;
  (B.skill as { notice: number }).notice = 100;
  const hold = () => {
    Object.assign(a.body, { x: 0, y: 0, z: 0, vx: 0, vz: 0 });
    Object.assign(b.body, { x: -12, y: 0, z: -14, vx: 0, vz: 0 });
    Object.assign(me.body, { x: 10, y: 0, z: 0, vx: 0, vz: 0 });
    me.shield = 100;
    (A as unknown as { hand: { yaw: number } }).hand.yaw = -Math.PI / 2;
  };
  for (let i = 0; i < 120 && A.foe !== me.id; i++) {
    hold();
    t.go(1);
  }
  assert.equal(A.foe, me.id, 'never saw them');
  const knows = () =>
    (B as unknown as { intel: { x: number; z: number }[] }).intel.some(s => Math.hypot(s.x - 10, s.z) < 3);
  assert.ok(!knows());
  for (let i = 0; i < 120 && !knows(); i++) {
    hold();
    t.go(1);
  }
  assert.ok(knows(), 'never heard');
  assert.equal(B.foe, 0);
});

test('a robot shoots past a teammate between it and someone, as paint goes through its own side', async () => {
  await learn(walled);
  const t = setup(1, { mode: G.TEAM_BATTLE, fill: 2, skill: 2 }, walled, 2);
  const { m } = t;
  const me = m.find(1)!;
  const crew = crewOf(m);
  const steps = crew.steps.bind(crew);
  const [front, rear] = t.robots().filter(p => p.team !== me.team);
  const R = crew.robot(rear);
  for (const p of [front, rear]) {
    (crew.robot(p).skill as { notice: number }).notice = 0.01;
    (crew.robot(p) as unknown as { hand: { yaw: number } }).hand.yaw = -Math.PI / 2;
    p.weapon.gun = G.RIFLE;
  }
  let fired = 0;
  crew.steps = p => {
    const s = steps(p);
    if (p === rear && s[0].k.b & K.FIRE) fired++;
    return s;
  };
  for (let i = 0; i < G.ticks(3) && !fired; i++) {
    // Shielded people aren't shot at, so they are put back on their feet instead.
    if (!me.alive) {
      me.alive = true;
      me.back = 0;
    }
    me.shield = 0;
    front.shield = rear.shield = 100;
    Object.assign(me.body, { x: 12, y: 0, z: -10, vx: 0, vz: 0 });
    Object.assign(front.body, { x: 6, y: 0, z: -10, vx: 0, vz: 0 });
    Object.assign(rear.body, { x: 0, y: 0, z: -10, vx: 0, vz: 0 });
    t.go(1);
  }
  assert.equal(R.foe, me.id, 'never saw them');
  assert.ok(fired, 'held fire for a teammate');
});

test('a Sniper going off is seen from further than they can see someone standing still, and a splat tells teammates where it came from', async () => {
  await learn(walled);
  const spotted = (firing: boolean) => {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1, skill: 2 }, walled, 3);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    Object.assign(bot.skill, { notice: 0.01, far: 40 });
    r.weapon.gun = G.RIFLE;
    me.weapon.gun = G.SNIPER;
    for (let i = 0; i < 120 && !bot.foe; i++) {
      Object.assign(r.body, { x: -28, y: 0, z: -20, vx: 0, vz: 0 });
      Object.assign(me.body, { x: 28, y: 0, z: 20, vx: 0, vz: 0 });
      me.shield = 100;
      (bot as unknown as { hand: { yaw: number } }).hand.yaw = Math.atan2(-56, -40);
      me.weapon.cool = firing ? 30 : 0;
      t.go(1);
    }
    return bot.foe === me.id;
  };
  assert.equal(spotted(false), false, 'seen standing still 69 m off');
  assert.equal(spotted(true), true, 'a Sniper going off 69 m off unseen');
  const t = setup(1, { mode: G.TEAM_BATTLE, fill: 2 }, walled, 2);
  const { m } = t;
  const me = m.find(1)!;
  const crew = crewOf(m);
  const [a, b] = t.robots().filter(p => p.team !== me.team);
  const B = crew.robot(b);
  Object.assign(me.body, { x: 25, y: 0, z: 20 });
  Object.assign(a.body, { x: -20, y: 0, z: 0 });
  Object.assign(b.body, { x: -25, y: 0, z: -20 });
  t.go(1);
  a.alive = false;
  a.by = me.id;
  a.back = 600;
  const knows = () =>
    (B as unknown as { intel: { x: number; z: number }[] }).intel.some(s => Math.hypot(s.x - 25, s.z - 20) < 3);
  for (let i = 0; i < 120 && !knows(); i++) {
    Object.assign(me.body, { x: 25, y: 0, z: 20, vx: 0, vz: 0 });
    me.shield = 100;
    t.go(1);
  }
  assert.ok(knows(), 'never heard where it came from');
});

test('elimination: robots get into the ring before it closes on them', async () => {
  const w = fieldFor(yard, G.LAST_STANDING);
  await learn(w);
  const { m, go } = setup(1, { mode: G.LAST_STANDING, fill: 1 }, w);
  const me = m.find(1)!;
  const r = m.find(-1)!;
  const q = m.ring!;
  // A third of the way through closing, with the robot near its edge and nobody to fight.
  m.phase.left = G.ticks(q.s * 0.66);
  const edge = radiusOf(q, q.s * 0.66) - 2;
  const a = Math.atan2(r.body.z - q.z, r.body.x - q.x);
  r.body = {
    ...r.body,
    x: q.x + Math.cos(a) * edge,
    z: q.z + Math.sin(a) * edge,
    y: lieAt(yard, q.x + Math.cos(a) * edge, q.z + Math.sin(a) * edge),
  };
  for (let i = 0; i < G.ticks(q.s * 0.5) && r.alive; i++) {
    me.body = { ...me.body, x: q.x, z: q.z };
    me.shield = 9999;
    r.shield = 9999;
    go(1);
  }
  assert.ok(r.alive, 'caught outside');
  assert.ok(Math.hypot(r.body.x - q.x, r.body.z - q.z) < radiusOf(q, m.phase.left / 60));
});

test('elimination: robots can start play while the navigation guide is still loading', async () => {
  // On a busy machine, the countdown can finish before the robots have learnt the map.
  const w = fieldFor(yard, G.LAST_STANDING);
  await learn(w);
  const { m } = setup(1, { mode: G.LAST_STANDING, fill: 1, minutes: 3 }, w);
  const crew = crewOf(m);
  const r = m.find(-1)!;
  assert.ok(m.ring && m.phase.is('play'));
  for (let i = 0; i < 12; i++) {
    crew.guide = null;
    m.ticks++;
    assert.doesNotThrow(() => crew.steps(r));
  }
});

test('elimination: robots don’t wander out of the ring, or get caught up high where the only way down goes out of it', async () => {
  // From a match on Alpine Pass where two robots went out to the ring: one up on the ridge, whose way down goes far
  // out, and one sent off across the map.
  const w = fieldFor(worldOf(MAPS.findIndex(m => m.name === 'Alpine Pass')), G.LAST_STANDING);
  await learn(w);
  for (const [seed, at] of [
    [3, [14.5, 37.5, -94]],
    [5, [6.7, 37.5, -93.5]],
    [7, [12.4, 14.3, -19.5]],
    [11, [26.4, 8.5, -101]],
  ] as const) {
    const { m, go } = setup(1, { mode: G.LAST_STANDING, fill: 1 }, w, seed);
    const me = m.find(1)!;
    const r = m.find(-1)!;
    const q = m.ring!;
    Object.assign(q, { x: -32.4, z: -73.6 });
    const left = (r0: number) => (r0 / q.r) * q.s;
    m.phase.left = G.ticks(left(100));
    r.body = { ...r.body, x: at[0], y: at[1], z: at[2], vx: 0, vy: 0, vz: 0 };
    me.body = { ...me.body, x: -120, z: 100 };
    for (let i = 0; i < G.ticks(left(100) - left(15)) && r.alive; i++) {
      me.shield = r.shield = 9999;
      me.outside = 0;
      go(1);
    }
    assert.ok(r.alive, `caught outside, from ${at}`);
  }
});

test('capture the flag: each side has one robot going for the flag with a few going with it, a small side leaves nobody at home, a robot keeps with me, and whoever brings the flag home, person or robot, has the rest round them', async () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Old Town'));
  await learn(w);
  const { m, go } = setup(1, { mode: G.CAPTURE_FLAG, fill: 3 }, w, 1);
  const crew = m['crew'] as Crew;
  const me = m.find(1)!;
  const role = (p: (typeof m.players)[number]) => crew.about(p)?.role;
  go(G.ticks(2));
  for (const team of [0, 1]) {
    const bots = m.players.filter(p => p.bot && p.alive && p.team === team);
    const lead = bots.filter(p => role(p)?.kind === 'lead');
    assert.equal(lead.length, 1, `${G.TEAM_NAMES[team]} leads`);
    assert.ok(
      bots.some(p => role(p)?.kind === 'escort' && role(p)?.with === lead[0].id),
      `${G.TEAM_NAMES[team]} escorts`,
    );
    assert.ok(!bots.some(p => role(p)?.kind === 'guard'), `${G.TEAM_NAMES[team]} guards`);
  }
  assert.ok(
    m.players.some(p => p.bot && p.alive && role(p)?.kind === 'escort' && role(p)?.with === me.id),
    'nobody keeps with me',
  );
  // I take the other side's flag and stand with it, out of reach of paint.
  const flag = m.flags!.list[1 - me.team];
  me.body = { ...me.body, x: flag.x, y: flag.y, z: flag.z, vx: 0, vz: 0 };
  let near = 0;
  for (let i = 0; i < G.ticks(25) && near < 2; i++) {
    me.shield = 9999;
    go(1);
    near = m.players.filter(
      p => p.bot && p.alive && p.team === me.team && Math.hypot(p.body.x - me.body.x, p.body.z - me.body.z) < 12,
    ).length;
  }
  assert.equal(flag.by, me.id);
  const mine = m.players.filter(p => p.bot && p.alive && p.team === me.team);
  assert.ok(
    mine.filter(p => role(p)?.kind === 'escort' && role(p)?.with === me.id).length >= mine.length - 1,
    'not with me',
  );
  assert.ok(near >= 2, `${near} came to me`);
});

const open = (() => {
  const k = new Kit({ name: 'open', w: 64, d: 56 });
  k.zone(-20, 0, 20, 6, 6);
  for (let i = 0; i < 8; i++) {
    k.spawn(0, -28, -14 + i * 4);
    k.spawn(1, 28, -14 + i * 4);
  }
  return k.done();
})();
/** Nobody but the robots about: the person is out, and stays out. */
const benched = (m: PaintballMatch) => {
  const me = m.find(1)!;
  me.alive = false;
  me.back = 1e9;
};

test('a robot with a sentry puts it down watching where the other side has lately been', async () => {
  await learn(open);
  let watching = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, open, seed);
    const { m } = t;
    const r = t.robots()[0];
    const crew = crewOf(m);
    benched(m);
    t.go(2);
    // Seen there a few times already.
    crew.traffic!.add(r.team, 15, -10, 10);
    r.sentries = 1;
    for (let i = 0; i < G.ticks(30) && !m.sentries.length; i++) {
      crew.traffic!.add(r.team, 15, -10, 1);
      benched(m);
      t.go(1);
    }
    const s = m.sentries.find(o => o.by === r.id);
    assert.ok(s, 'never put one down');
    const d = Math.hypot(15 - s.x, -10 - s.z);
    const off = Math.atan2(s.x - 15, s.z + 10) - s.yaw;
    if (d < G.SENTRY_RANGE && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < G.SENTRY_ARC + 0.3) watching++;
  }
  assert.ok(watching >= 3, `${watching} of 4 watched it`);
});

test('a robot that sees a sentry of the other side breaks it from where it can’t be shot', async () => {
  await learn(open);
  let broke = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1 }, open, seed);
    const { m } = t;
    const me = m.find(1)!;
    const r = t.robots()[0];
    const bot = crewOf(m).robot(r);
    // Facing east, so a robot to the west is behind it.
    m.sentries.push({
      id: 900,
      by: me.id,
      x: 0,
      y: 0,
      z: 0,
      yaw: -Math.PI / 2,
      aim: -Math.PI / 2,
      pitch: 0,
      cool: 0,
      hp: G.SENTRY_HP,
    });
    benched(m);
    Object.assign(r.body, { x: -22, y: 0, z: 0, vx: 0, vz: 0 });
    r.shield = 0;
    r.weapon.gun = G.RIFLE;
    (bot as unknown as { hand: { yaw: number } }).hand.yaw = -Math.PI / 2;
    let by = 0;
    for (let i = 0; i < G.ticks(30) && !by; i++) {
      benched(m);
      t.go(1);
      for (const e of m.view().events) {
        if (e.e === 'wreck') by = e.by;
      }
    }
    if (by === r.id) broke++;
    assert.ok(r.alive, 'it shot them');
  }
  assert.ok(broke >= 3, `broke ${broke} of 4`);
});

test('a robot with the elytra flies somewhere far, firing straight down to climb, and lands to walk on', async () => {
  const wide = (() => {
    const k = new Kit({ name: 'wide', w: 120, d: 40 });
    k.zone(-50, 0, 0, 6, 6);
    for (let i = 0; i < 4; i++) {
      k.spawn(0, -55, -6 + i * 4);
      k.spawn(1, 55, -6 + i * 4);
    }
    return k.done();
  })();
  await learn(wide);
  let flew = 0;
  for (let seed = 1; seed <= 4; seed++) {
    const t = setup(1, { mode: G.FREE_FOR_ALL, fill: 1, elytra: 1 }, wide, seed);
    const { m } = t;
    const r = t.robots()[0];
    r.weapon.gun = G.RIFLE;
    let high = 0;
    let shots = 0;
    let landed = false;
    for (let i = 0; i < G.ticks(40) && !landed; i++) {
      benched(m);
      r.shield = 0;
      t.go(1);
      const b = r.body;
      const h = b.y - lieAt(wide, b.x, b.z);
      if (b.glide) {
        high = Math.max(high, h);
        if (r.fired) shots++;
      }
      if (high > 4 && b.ground) landed = true;
    }
    if (high > 4 && shots && landed) flew++;
  }
  assert.ok(flew >= 2, `flew ${flew} of 4`);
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
  const w = worldOf(0);
  await learn(fieldFor(w, G.ATTACK_DEFEND));
  const { m, robots } = setup(1, { mode: G.ATTACK_DEFEND, fill: 2 }, w);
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
