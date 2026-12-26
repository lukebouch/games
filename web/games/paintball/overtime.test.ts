import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { PaintballMatch } from './match.ts';
import { idsOf, setup } from './testing/match.ts';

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
  const [r] = idsOf(m, 0);
  const [b] = idsOf(m, 1);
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
    put(idsOf(m, 1)[0], 0, 20);
    if (both) put(idsOf(m, 0)[0], 1, 20);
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
  const [a, b] = idsOf(m, 0);
  const [c, d] = idsOf(m, 1);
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
