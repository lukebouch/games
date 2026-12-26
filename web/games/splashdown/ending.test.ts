import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Splashdown, splashdown } from './match.ts';
import * as R from './rules.ts';
import * as G from './fight/numbers.ts';
import { type Jumper } from './drop.ts';
import { NONE } from './twists/days.ts';
import { isRobot } from '../../kit/robots.ts';
import { testMatch } from '../../kit/testing/match.ts';
import { setup } from './testing.ts';

test('a robot-only island keeps playing until one side remains', () => {
  const t = testMatch(splashdown, 0, { party: R.SOLO, fill: 1, twist: NONE });
  const m = t.m as Splashdown;
  t.run(G.COUNTDOWN + 1);
  assert.equal(m.phase.name, 'play');
  assert.equal(m.players.length, 8);
  for (const p of m.players.slice(1)) {
    p.fate = 'splat';
    p.alive = false;
  }
  t.tick();
  assert.equal(m.phase.name, 'over');
});

test('play ends as soon as the last person is out with robots still fighting', () => {
  const { m, go, me } = setup({ party: R.SOLO, fill: 3 }, 2);
  go(G.COUNTDOWN + 1);
  m.leave(1);
  me.grace = 0;
  m.tick();
  assert.equal(m.phase.name, 'play');
  m.leave(2);
  m.find(2)!.grace = 0;
  m.tick();
  assert.ok(m.players.filter(p => isRobot(p.id) && p.alive).length > 1);
  assert.equal(m.phase.name, 'over');
});
test('with the last person out, robots still in come first together and everyone else by how long they lasted', () => {
  const { m, go, me } = setup({ party: R.SOLO, fill: 3 }, 2);
  go(G.COUNTDOWN + 1);
  const robots = m.players.filter(p => isRobot(p.id)),
    last = m.find(2)!;
  for (const p of robots.slice(3)) {
    p.fate = 'splat';
    p.alive = false;
    p.lasted = 1;
  }
  robots[3].splats = 9;
  m.leave(1);
  me.grace = 0;
  m.tick();
  assert.equal(m.view().players[0].place, undefined, 'not while it is on');
  m.leave(2);
  last.grace = 0;
  m.tick();
  const place = new Map(m.view().players.map(p => [p.id, p.place]));
  assert.deepEqual(
    [...robots.slice(0, 3), last, me, robots[3]].map(p => place.get(p.id)),
    [1, 1, 1, 4, 5, 6],
  );
  go(G.OVER + 1);
  assert.equal(m.result, 'The robots win at Splashdown!');
});
test('with only robots left on both sides, the side with more still in wins', () => {
  const { m, go, me } = setup({ fill: 3 }, 1);
  go(G.COUNTDOWN + 1);
  const mates = m.players.filter(p => isRobot(p.id) && p.team === me.team),
    foes = m.players.filter(p => p.team !== me.team);
  assert.ok(foes.length > 2);
  if (!mates.length) {
    foes[0].team = me.team;
    mates.push(foes.shift()!);
  }
  for (const p of mates.slice(1)) {
    p.fate = 'splat';
    p.alive = false;
    p.lasted = 1;
  }
  m.leave(1);
  me.grace = 0;
  m.tick();
  assert.equal(m.phase.name, 'over');
  assert.deepEqual(m.view().won, [G.TEAM_NAMES[foes[0].team]]);
});

test('the final circle stays open in overtime until one player wins', () => {
  const { m, go } = setup({ party: R.SOLO, fill: 0 }, 2);
  go(G.COUNTDOWN + 1);
  for (const p of m.players) {
    delete (p.body as Jumper).aboard;
    Object.assign(p.body, { x: m.ring.x, z: m.ring.z });
  }
  m.phase.left = 1;
  m.tick();
  go(1);
  assert.equal(m.phase.name, 'play');
  assert.equal(m.phase.left, 0);
  assert.ok(m.players.every(p => !p.fate && !p.outside));
  m.leave(2);
  m.find(2)!.grace = 0;
  m.tick();
  assert.equal(m.phase.name, 'over');
  assert.deepEqual(m.view().won, ['P1']);
});

test('solo practice ends on time without an opponent', () => {
  const { m, go } = setup({ fill: 0 });
  go(G.COUNTDOWN + 1);
  m.phase.left = 1;
  m.tick();
  assert.equal(m.phase.name, 'over');
});

test('the ring always leaves time to land and look around', () => {
  for (const minutes of [8, 12, 16]) {
    for (let seed = 1; seed < 5; seed++) {
      const { s, r } = setup({ minutes, fill: 0 }, 1, seed).m.ring!;
      assert.ok(minutes * 60 - s >= minutes * 60 * R.QUIET - 0.01);
      assert.ok(r / s < 1.5, `${r / s} m/s can be outrun`);
    }
  }
});
