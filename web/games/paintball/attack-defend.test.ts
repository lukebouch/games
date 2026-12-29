import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { idsOf, setup } from './testing/match.ts';

test('Attack & Defend needs an unbroken hold and switches roles after capture', () => {
  const { m, put, go } = setup(2, { mode: G.ATTACK_DEFEND, teams: 0 });
  const [a] = idsOf(m, G.RED);
  const [d] = idsOf(m, G.BLUE);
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

test('Attack & Defend gives small teams a quicker return and caps the wait on full teams', () => {
  assert.deepEqual([1, 2, 4, 6, 8, 12].map(G.defenseRespawn), [3, 3, 5, 8, 11, 15]);
  const { m, splat } = setup(8, { mode: G.ATTACK_DEFEND });
  const [a] = idsOf(m, G.RED);
  const [first, second] = idsOf(m, G.BLUE);
  splat(a, first);
  splat(a, second);
  for (const id of [first, second]) {
    const { back } = m.find(id)!;
    assert.ok(back > G.ticks(5) - 40 && back <= G.ticks(5));
  }
});

test('Defenders return without shields and splatting them all wins nothing', () => {
  const { m, splat, go } = setup(4, { mode: G.ATTACK_DEFEND });
  const [a] = idsOf(m, G.RED);
  const [d, other] = idsOf(m, G.BLUE);
  splat(d, a);
  assert.ok(m.find(a)!.back > G.ticks(G.RESPAWN) - 20 && m.find(a)!.back <= G.ticks(G.RESPAWN));
  go({}, m.find(a)!.back);
  assert.ok(m.find(a)!.alive);
  splat(a, d);
  splat(a, other);
  const { back } = m.find(other)!;
  assert.ok(back > G.ticks(3) - 20 && back <= G.ticks(3));
  assert.ok(back < G.ticks(G.CAPTURE_SECONDS));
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
  const [a] = idsOf(m, G.RED);
  const [d] = idsOf(m, G.BLUE);
  splat(a, d);
  leave(d);
  join(d);
  assert.ok(!m.find(d)!.alive && m.find(d)!.back > G.ticks(G.defenseRespawn(2)) - 60);
  join(5);
  join(6);
  assert.ok(m.find(idsOf(m, G.BLUE).find(id => id > 4)!)!.alive);
});

test('Each defender has three lives a round, refreshed when they defend again', () => {
  const { m, splat, go, leave, join } = setup(4, { mode: G.ATTACK_DEFEND });
  const [a] = idsOf(m, G.RED);
  const [d, other] = idsOf(m, G.BLUE);
  assert.equal(m.viewFor(a).respawns, undefined);
  for (const left of [1, 0]) {
    splat(a, d);
    go({}, m.find(d)!.back);
    assert.equal(m.viewFor(d).respawns, left);
  }
  assert.equal(m.viewFor(other).respawns, 2);
  splat(a, d);
  leave(d);
  join(d);
  assert.equal(m.viewFor(d).out, 'splat');
  assert.equal(m.viewFor(d).back, undefined);
  for (const defender of [a, d]) {
    m.phase.enter('play', 1);
    go({}, 1 + G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
    assert.equal(m.viewFor(defender).respawns, 2);
    assert.ok(m.find(d)!.alive);
  }
});

test('With every defender out for good, attackers still return and must capture', () => {
  const { m, splat, go } = setup(2, { mode: G.ATTACK_DEFEND });
  const [a] = idsOf(m, G.RED);
  const [d] = idsOf(m, G.BLUE);
  for (let life = 1; life <= G.DEFENDER_LIVES; life++) {
    splat(d, a);
    go({}, m.find(a)!.back);
    assert.ok(m.find(a)!.alive);
    splat(a, d);
    if (life < G.DEFENDER_LIVES) go({}, m.find(d)!.back);
  }
  go({}, G.ticks(5));
  assert.equal(m.viewFor(d).out, 'splat');
  assert.equal(m.phase.name, 'play');
});
