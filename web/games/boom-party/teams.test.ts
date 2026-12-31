import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { boomParty } from './match.ts';
import { Crew } from './robot.ts';
import { FLOOR, type PlayerView, type View } from './rules.ts';

const game = (people = 4, robots = 0, seed = 1) =>
  testMatch(boomParty, people, { teams: 1, friendly: 0, robots }, { seed });
const balance = (ps: PlayerView[]) =>
  ps.filter(p => p.team === 'Sun').length - ps.filter(p => p.team === 'Moon').length;

test('deal people and robots evenly, without reserving a side for the host or changing free play', () => {
  const hosts = new Set();
  for (let n = 1; n <= 8; n++)
    for (let r = 0; r <= 8 - n; r++) {
      const t = game(n, r, 80 * n + r);
      const v: View = t.view();
      if (n + r === 1) {
        assert.equal(v.players[0].team, undefined);
        continue;
      }
      const { list, people, robots } = t.m.players;
      assert.ok(v.players.every(p => p.team === 'Sun' || p.team === 'Moon'));
      for (const group of [list, people, robots]) assert.ok(Math.abs(balance(group)) <= 1);
      hosts.add(v.players[0].team);
    }
  assert.equal(hosts.size, 2);
  const free: View = testMatch(boomParty, 4).view();
  assert.ok(free.players.every(p => !('team' in p)));
  assert.ok(!('winningTeam' in free));
});

function start() {
  const t = game();
  const { m } = t;
  t.until(m => m.phase.is('play'));
  const [a, b] = m.players.list.filter(p => p.team === 'Sun');
  const [c, d] = m.players.list.filter(p => p.team === 'Moon');
  assert.ok(a && b && c && d);
  return { ...t, a, b, c, d };
}

test('team marks survive reconnection and do not transfer to a spectator or a late join', () => {
  const t = start();
  t.leave(t.a.id);
  t.join(t.a.id);
  const guest = t.join();
  const v: View = t.watch().view;
  assert.equal(v.players.find(p => p.id === t.a.id)?.team, 'Sun');
  assert.equal(v.players.find(p => p.id === guest.id)?.team, undefined);
  assert.equal(v.players.filter(p => p.team).length, 4);
});

test('an ally is safe from a bomb, even when its owner has left and given up their color', () => {
  const { a, b, c, d, m, remove, join, run, view } = start();
  m.map.fill(FLOOR);
  for (const [p, cell] of [
    [a, 0],
    [b, 1],
    [c, 2],
    [d, 10],
  ] as const)
    Object.assign(p, m.grid.center(cell));
  m.place(0, a.id, a.color, false);
  remove(a.id);
  join(undefined, a.color);
  assert.equal(view().bombs[0].team, 'Sun');
  run(m.settings.fuse + 0.1);
  assert.equal(b.life, 'alive');
  assert.equal(c.life, 'dying');
  assert.equal(d.life, 'alive');
});

test('a shot passes through an ally with friendly fire off. Hitting one never earns a kill', () => {
  for (const friendly of [0, 1]) {
    const { a, b, c, d, m, run } = start();
    m.settings.friendly = friendly;
    m.map.fill(FLOOR);
    [a, b, c, d].forEach((p, i) => Object.assign(p, m.grid.center(2 * i + 5)));
    m.apply(a, { dx: 0, dy: 0, aim: 0, a: false, f: true });
    run(0.5);
    assert.deepEqual([b.life, c.life, a.kills], friendly ? ['dying', 'alive', 0] : ['alive', 'dying', 1]);
  }
});

test('the last side wins together, including the ghost who helped, even if a survivor leaves at the whistle', () => {
  const { a, b, c, d, m, run, remove, view } = start();
  m.kill(c, a.id);
  m.kill(a, d.id);
  run(1.6);
  assert.equal(a.life, 'ghost');
  assert.equal(m.phase.name, 'play');
  m.kill(d, a.id);
  run(1.1);
  assert.equal(m.phase.name, 'over');
  assert.equal(view().winningTeam, 'Sun');
  assert.equal(view().winner, 0);
  remove(b.id);
  run(4.1);
  assert.equal(m.result, 'Team Sun wins!');
  assert.match(m.journal(), /"winningTeam":"Sun"/);
});

test('a pair of survivors need not duel. Losing both sides within the last second still draws', () => {
  for (const draw of [false, true]) {
    const { a, b, c, d, m, run } = start();
    m.kill(c, b.id);
    m.kill(d, b.id);
    run(0.65);
    if (draw) {
      m.kill(a, c.id);
      m.kill(b, d.id);
    }
    run(5);
    assert.equal(m.result, draw ? 'Draw!' : 'Team Sun wins!');
  }
});

test('a tank about to return defends its side. Time compares all remaining lives then enemy kills', () => {
  for (const [lives, kills, won] of [
    [1, 0, 'Sun'],
    [2, 1, 'Moon'],
    [2, 0, undefined],
  ] as const) {
    const { a, b, c, d, m, run } = start();
    m.settings.lives = 2;
    c.lives = 2;
    m.kill(d, a.id);
    m.kill(c, a.id);
    run(1.2);
    assert.equal(m.phase.name, 'play');
    c.lives = lives;
    a.kills = b.kills = 0;
    d.kills = kills;
    m.phase.left = 0.01;
    run(0.1);
    assert.equal(m.winningTeam, won);
  }
});

test('a robot facing its last teammate has nobody left to target', () => {
  const t = game(1, 3);
  const m = t.m;
  const p = m.players.robots[0];
  assert.ok(p.team);
  for (const q of m.players.list) if (q.team !== p.team) m.kill(q, p.id);
  m.map.fill(FLOOR);
  const crew = new Crew(m);
  for (let i = 0; i < 80; i++) {
    const input = crew.control(p);
    assert.ok(!input.f && !input.a);
  }
  assert.equal(crew.about(p)?.doing, 'idle');
});

test('a robot waits for a teammate to clear its shot when friendly fire is on', () => {
  const { m, a, b, c, d, lucky } = start();
  m.settings.friendly = 1;
  m.settings.bombs = 0;
  m.map.fill(FLOOR);
  Object.assign(a, { x: 7.5, y: 7.5, aim: 0 });
  Object.assign(b, { x: 9.5, y: 7.5 });
  Object.assign(c, { x: 11.5, y: 7.5 });
  Object.assign(d, { x: 18.5, y: 0.5 });
  const crew = new Crew(m);
  const takesShot = () =>
    lucky(() => {
      for (let i = 0; i < 150; i++) if (crew.control(a).f) return true;
      return false;
    });
  assert.equal(takesShot(), false);
  b.y = 10.5;
  assert.equal(takesShot(), true);
});
