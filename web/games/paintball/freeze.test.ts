import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { beside } from './freeze.ts';
import { FIRE } from './protocol.ts';
import { field, idsOf, setup } from './testing/match.ts';

function game() {
  const s = setup(
    4,
    { mode: G.FREEZE_TAG, teams: 0 },
    field(k => k.box(0.25, 4, 6, '#fff', 12, 0, 3)),
  );
  const [red, friend] = idsOf(s.m, G.RED);
  const [blue, other] = idsOf(s.m, G.BLUE);
  // Fire along the open side of the wall.
  s.put(friend, 0, 0);
  s.put(other, 0, -8);
  s.put(blue, 13, -1);
  const p = s.put(red, 13, 2);
  s.go({ [blue]: { b: FIRE, yaw: Math.PI } });
  for (let i = 0; i < 15 && p.alive; i++) s.go();
  assert.equal(p.alive, false);
  const ice = () => s.m.view().players.find(q => q.id === red)!.ice;
  return { ...s, red, friend, blue, other, p, ice };
}

test('a tag freezes for nine seconds and pays by frozen time, including across a reconnect', () => {
  const { m, red, p, ice, go, leave, join } = game();
  assert.equal(m.teams, true);
  assert.equal(m.settings.mode, G.FREEZE_TAG);
  assert.equal(p.back, G.ticks(9));
  assert.deepEqual(ice()?.p, [13, 0, 2]);
  assert.deepEqual(m.teamScores, [0, 0]);
  const life = p.life;
  go({ [red]: { b: FIRE, side: 1 } }, G.ticks(2) - 1);
  assert.equal(
    m.balls.some(b => b.view.by === red),
    false,
  );
  assert.deepEqual(m.teamScores, [0, 1]);
  leave(red);
  go({}, 2);
  join(red);
  assert.ok(ice());
  assert.equal(m.viewFor(red).back, G.ticks(7) - 1);
  go({}, G.ticks(7) - 1);
  assert.deepEqual(m.teamScores, [0, 9]);
  assert.ok(p.alive && p.shield && p.life === life + 1);
  assert.ok(p.body.x < -20);
  assert.equal(ice(), undefined);
});

test('one teammate in reach for a full second brings a frozen player back beside them', () => {
  const { m, p, friend, other, ice, go, put } = game();
  const mate = put(friend, 11, 2);
  mate.yaw = 0;
  put(other, 13, 3);
  go({}, 75);
  assert.equal(ice()?.by, undefined, 'no thaw through walls or by the other team');
  put(friend, 14, 2);
  go({}, 40);
  assert.equal(ice()?.by, friend);
  assert.equal(ice()?.warm, 40);
  put(friend, 17, 2);
  go();
  assert.equal(ice()?.warm, 0);
  put(friend, 14, 2);
  go({}, G.ticks(1) - 1);
  assert.ok(!p.alive);
  go();
  assert.ok(p.alive && p.shield && !p.back);
  const space = Math.hypot(p.body.x - mate.body.x, p.body.z - mate.body.z);
  assert.ok(space > 1 && space < 2, 'beside their rescuer, clear of their eyes');
  assert.equal(p.body.z, mate.body.z, 'keep their line of fire clear');
  assert.equal(mate.saves, 1);
  const thaw = m.view().events.find(e => e.e === 'thaw');
  assert.equal(thaw?.by, friend);
  assert.equal(thaw?.on, p.id);
  assert.equal(mate.points, G.POINTS.save * G.CATCH_UP);
  assert.deepEqual(m.teamScores, [0, 2]);
  go({}, 60);
  assert.deepEqual(m.teamScores, [0, 2]);
  assert.equal(ice(), undefined);
});

test('tied frozen seconds play on until one side leads, including a freeze started in regulation', () => {
  const { m, go } = game();
  m.phase.enter('play', 10);
  go({}, 10);
  assert.ok(m.overtime && m.phase.is('play'));
  go({}, 49);
  assert.ok(m.phase.is('play'));
  go();
  assert.ok(m.phase.is('over'));
  assert.deepEqual(m.won, [G.TEAM_NAMES[G.BLUE]]);
});

test('a tag high above the ground lands on the roof below, and people above or below cannot thaw through it', () => {
  const s = setup(
    4,
    { mode: G.FREEZE_TAG },
    field(k => k.box(6, 0.4, 6, '#fff', 0, 2, 0)),
  );
  const [red, friend] = idsOf(s.m, G.RED);
  const [blue] = idsOf(s.m, G.BLUE);
  const p = s.put(red, 0, 0, 14);
  p.body.ground = false;
  const q = s.put(blue, 6, 0, 12);
  s.put(friend, 0, 0);
  s.m.strike({ by: blue, b: 1, team: q.team, from: q.body }, p, [0, 15, 0], [1, 0, 0]);
  assert.equal(s.m.view().players.find(x => x.id === red)!.ice?.p[1], 2.4);
  s.go({}, G.THAW);
  assert.ok(p.ice && !p.ice.warm);
  s.put(friend, 1, 0, 2.4);
  s.go({}, G.THAW);
  assert.ok(p.alive && !p.ice);
});

test('two freezes pay together and a rescuer who gets tagged stops helping immediately', () => {
  const { m, friend, blue, ice, put, go } = game();
  const q = put(friend, 14, 2);
  go({}, 20);
  assert.equal(ice()?.warm, 20);
  m.strike({ by: blue, b: 2, team: G.BLUE, from: m.find(blue)!.body }, q, [14, 1, 2], [1, 0, 0]);
  go({}, 19);
  assert.equal(ice()?.warm, 0);
  assert.deepEqual(m.teamScores, [0, 0]);
  go();
  assert.deepEqual(m.teamScores, [0, 1]);
  go({}, 30);
  assert.deepEqual(m.teamScores, [0, 2]);
});

test('a rescue never places someone inside a wall, on a rival or through a fence', () => {
  const w = field(k => {
    k.box(0.1, 4, 6, '#fff', 0.5, 0, 0);
    k.box(6, 4, 0.1, '#fff', 0, 0, 0.5);
  });
  const { m, put } = setup(2, { mode: G.FREEZE_TAG }, w);
  const helper = put(1, 0, 0);
  helper.yaw = 0;
  put(2, 0, -4);
  const at = beside(m, helper)!;
  assert.equal(at.x, -1.5);
  assert.ok(Math.abs(at.z) < 0.01);
  put(2, -1.5, 0);
  assert.equal(beside(m, helper), undefined);
});

test('going away costs a life but pays the other side no ice time', () => {
  const t = setup(4, { mode: G.FREEZE_TAG });
  const p = t.m.players[0];
  t.leave(p.id);
  t.go({}, G.GRACE + 2);
  assert.ok(!p.alive);
  assert.ok(!p.ice);
  t.go({}, G.ticks(10));
  assert.deepEqual(t.m.teamScores, [0, 0]);
});
