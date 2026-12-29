import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { changeSetting, cleanSettings, optionsFor, seatsFor } from '../../shared/protocol.ts';
import { surprise } from './playlist.ts';
import * as K from './protocol.ts';
import * as P from './physics.ts';
import { paintball } from './match.ts';
import { MAPS } from './maps/index.ts';
import { defenseAt } from './maps/defense.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { decoNear } from '../../engine/bake.ts';
import { Cover } from '../../engine/cover.ts';
import { splash } from '../../engine/splat.ts';
import { field, idsOf, setup } from './testing/match.ts';

const packed = (seq: number, k: Partial<K.Control> = {}) => K.pack(seq, K.tidy({ ...K.IDLE, ...k }));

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
  const small = idsOf(m, 0).length < idsOf(m, 1).length ? 0 : 1;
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

test('a shooter gone for good: their paint still flies, and counts for their team', () => {
  const { m, put, go, remove } = setup(4);
  const [a] = idsOf(m, 0);
  const [b] = idsOf(m, 1);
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
  const red = idsOf(m, 0);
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
  assert.deepEqual(on(1, 1), new Set([...MAPS.keys()].filter(i => G.canPlay(i, G.TEAM_BATTLE))));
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
    for (const mode of [G.TEAM_BATTLE, G.CAPTURE_HILL, G.CAPTURE_FLAG, G.ELIMINATION]) {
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

test('Attack & Defend never seats more players than a siege field can hold', () => {
  const mode = G.ATTACK_DEFEND;
  const seats = seatsFor(G.INFO, { ...G.defaults(), mode, map: -1 });
  const fields = G.MAP_NAMES.flatMap((name, i) => (G.DEFENSE_ONLY.has(name) ? [G.SEATS[i]] : []));
  assert.equal(seats, Math.max(...fields));
  const { m } = testMatch(paintball, seats, { mode, map: -1, together: 1 });
  assert.ok(G.DEFENSE_ONLY.has(m.world.name));
  assert.deepEqual(
    [G.RED, G.BLUE].map(team => m.players.filter(p => p.team === team).length),
    [seats / 2, seats / 2],
  );
});

for (const [map, name] of G.MAP_NAMES.entries()) {
  test(`${name} appears in the right modes for selection, saved settings and surprise draws`, () => {
    const siege = G.DEFENSE_ONLY.has(name);
    assert.equal(!!defenseAt(name), siege);
    for (const [mode] of G.SETTINGS.mode.options) {
      const allowed = siege === (mode === G.ATTACK_DEFEND);
      const s = { ...G.defaults(), mode };
      assert.equal(G.canPlay(map, mode), allowed);
      assert.equal(
        optionsFor(G.SETTINGS.map, s).some(([id]) => id === map),
        allowed,
      );
      assert.equal(changeSetting(G.SETTINGS, s, 'map', map), allowed);
      assert.equal(cleanSettings(G.SETTINGS, { map, mode }).map === map, allowed);
      assert.equal(G.played({ ...s, map }).map, allowed ? map : -1);
      for (const fill of [0, 1]) {
        // Sample every bucket of the draw, however many maps qualify.
        const drawn = (people: number) =>
          G.MAP_NAMES.some((_, i) => surprise({ ...s, fill }, people, () => (i + 0.5) / G.MAP_NAMES.length) === map);
        assert.equal(drawn(1), allowed && (!!fill || !G.LARGE.includes(map)));
        if (allowed && G.isTeams(mode)) {
          assert.ok(drawn(G.SEATS[map]));
          if (G.SEATS[map] < seatsFor(G.INFO, { ...s, map: -1 })) assert.ok(!drawn(G.SEATS[map] + 1));
        }
      }
      if (!allowed) {
        const change = { ...s, mode: siege ? G.ATTACK_DEFEND : G.TEAM_BATTLE, map };
        assert.ok(changeSetting(G.SETTINGS, change, 'mode', mode));
        assert.equal(change.map, G.SETTINGS.map.value);
      }
    }
  });
}
