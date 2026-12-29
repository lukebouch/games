import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { PaintballMatch } from './match.ts';
import { HOLD, type Robot } from './robot.ts';
import { plain } from './sight.ts';
import type { Crew } from './crew.ts';
import { temperOf } from '../../engine/robots/temper.ts';
import { guideOf } from '../../engine/nav.ts';
import { fieldFor, radiusOf } from './ring.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { lieAt } from '../../engine/world.ts';
import { newBody } from './physics.ts';
import { perch } from '../../engine/robots/places.ts';
import { camp, past, trespass } from './plan.ts';
import { crewOf, inside, learn, setup, yard } from './testing/robots.ts';
import { seeded } from './testing/match.ts';

test('defenders walk back to their opening post after respawning outside', async () => {
  const map = G.MAP_NAMES.indexOf('Dragon’s Keep');
  const w = worldOf(map);
  await learn(w);
  const { m, robots, go } = setup(1, { map, mode: G.ATTACK_DEFEND, fill: 2 }, w);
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

test('three minutes of robots on every map: never stuck, never firing at someone they can’t see, never turning at once, never holding a spot for ever', async () => {
  for (const [map] of MAPS.entries()) {
    if (!G.canPlay(map, G.TEAM_BATTLE)) continue;
    const w = worldOf(map);
    await learn(w);
    const { m } = setup(1, { map, mode: map % 2 ? G.FREE_FOR_ALL : G.TEAM_BATTLE, fill: 3, minutes: 3 }, w, map + 3);
    const crew = (
      m as unknown as {
        crew: {
          steps(p: unknown): { k: K.Control }[];
          robots: Map<number, Robot>;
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
        const tr = inside(crew.robots.get(p.id)!).memory.trace;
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
    const at = new Map<number, { x: number; y: number; z: number; life: number; t: number; hp?: number }>();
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
          // Breaking a sentry from afar takes a while on the spot, which is fine as long as they are hitting it.
          const { sentry } = r.facts().mind;
          const hp = m.sentries.find(s => s.id === sentry)?.hp;
          const hits = hp !== q?.hp;
          if (
            !q ||
            q.life !== p.life ||
            r.foe ||
            r.waiting ||
            hits ||
            Math.hypot(b.x - q.x, b.y - q.y, b.z - q.z) > 1.5
          )
            at.set(p.id, { x: b.x, y: b.y, z: b.z, life: p.life, t, hp });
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
        const want = { front, temper: t, scoped: sn, avoid: [] };
        const was = perch(g, b, want, rnd);
        const now = perch(g, b, { ...want, worse: trespass(sides) }, rnd);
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
    crew.ground = null;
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

test('capture the flag: a big side keeps one robot at home however far behind it is, and sends most of the rest', async () => {
  const map = MAPS.findIndex(m => m.name === 'Lakeside Camp');
  const w = worldOf(map);
  await learn(w);
  const { m, go } = setup(1, { map, mode: G.CAPTURE_FLAG, fill: 3 }, w, 1);
  const crew = m['crew'] as Crew;
  const parts = (team: number, kind: string) =>
    m.players.filter(p => p.bot && p.alive && p.team === team && crew.about(p)?.role?.kind === kind).length;
  for (const tally of [
    [0, 2],
    [1, 4],
  ]) {
    m.tally[0] = tally[0];
    m.tally[1] = tally[1];
    go(G.ticks(1.5));
    const side = m.players.filter(p => p.team === 0);
    assert.ok(side.length >= 6, `${side.length} a side`);
    assert.ok(m.phase.is('play'));
    assert.equal(parts(0, 'guard'), 1, `${tally}`);
    assert.ok(parts(0, 'lead') + parts(0, 'escort') > side.length / 2, `${tally}: too few go`);
  }
});
