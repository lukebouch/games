import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import * as K from './protocol.ts';
import { isLosing, recapOf } from './hud-rounds.ts';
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
  assert.deepEqual(m.teamScores, [0, 0], 'the set is only won once both have attacked');
  assert.equal(m.phase.name, 'switch');
  const captured = (2 * G.ticks(G.CAPTURE_SECONDS)) / 60;
  const made = { captured, held: G.CAPTURE_SECONDS };
  assert.deepEqual(m.view().round?.result, { winner: G.RED, reason: 'capture', ...made });
  const life = m.find(a)!.life;
  go({ [a]: { fwd: 1, b: K.FIRE } }, G.ticks(G.ROUND_BREAK) - 1);
  assert.equal(m.find(a)!.life, life);
  assert.equal(m.find(a)!.body.z, 20);
  assert.equal(m.balls.length, 0);
  go();
  assert.equal(m.find(a)!.life, life + 1);
  assert.deepEqual(m.view().round, { number: 2, attack: G.BLUE, capture: 0, beat: made });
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
  assert.deepEqual(m.view().round?.result, { winner: G.BLUE, reason: 'time', held: 0 });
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

/** Plays out rounds, each captured after so many seconds held off, or only held for so many. */
function rounds(plays: { captureAt?: number; hold?: number }[]) {
  const t = setup(2, { mode: G.ATTACK_DEFEND });
  const { m, put, go } = t;
  plays.forEach(({ captureAt, hold = 0 }, i) => {
    if (i) go({}, G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
    assert.ok(m.phase.is('play'), `round ${i + 1} is played`);
    const [attacker] = idsOf(m, m.round!.attack);
    const [defender] = idsOf(m, 1 - m.round!.attack);
    put(defender, 12, 0);
    if (captureAt !== undefined) {
      go({}, G.ticks(captureAt - G.CAPTURE_SECONDS));
      if (m.phase.is('play')) put(attacker, 0, 20);
      for (let n = 0; n < G.ticks(G.CAPTURE_SECONDS) && m.phase.is('play'); n++) go();
    } else {
      put(attacker, 0, 20);
      go({}, G.ticks(hold));
      put(attacker, -12, 0);
      go();
      m.phase.enter('play', 1);
      go();
    }
    assert.ok(!m.phase.is('play'), `round ${i + 1} is over`);
    assert.equal(m.overtime, false);
  });
  return t;
}

test('when every round goes to whoever has the easier part, it isn’t who had it more often that wins', () => {
  const taken = rounds([{ captureAt: 20 }, { captureAt: 12 }, { captureAt: 20 }, { captureAt: 12 }]).m;
  assert.deepEqual(taken.teamScores, [0, 2]);
  assert.deepEqual(taken.view().won, ['Blue']);
  const held = rounds([{ hold: 3 }, { hold: 1 }, { hold: 2 }, { hold: 1 }]).m;
  assert.deepEqual(held.teamScores, [2, 0]);
  assert.deepEqual(held.view().won, ['Red']);
});

test('the second attack has only as long as the first took, and must be faster', () => {
  const { m, put, go } = rounds([{ captureAt: 10 }]);
  go({}, G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
  assert.ok(m.view().left < 10 && m.view().left > 9.9);
  put(idsOf(m, G.RED)[0], 12, 0);
  go({}, G.ticks(3));
  put(idsOf(m, G.BLUE)[0], 0, 20);
  while (m.phase.is('play')) go();
  assert.equal(m.view().round?.result?.set, G.RED, 'as fast is not faster');
  assert.equal(m.view().round?.result?.reason, 'time');
  assert.deepEqual(m.teamScores, [1, 0]);
});

test('a capture beats any hold, and sets nobody wins still end the match after three', () => {
  const { m } = rounds([{ hold: 6 }, { captureAt: 40 }, {}, {}, {}, {}]);
  assert.deepEqual(m.teamScores, [0, 1]);
  assert.ok(m.phase.is('over'));
  assert.deepEqual(m.view().won, ['Blue']);
  const level = rounds([{}, {}, {}, {}, {}, {}]).m;
  assert.deepEqual(level.view().won, ['Red', 'Blue']);
});

test('defenders are told what is being lost, and both what there is to beat', () => {
  const { m, go, put } = rounds([{ captureAt: 10 }]);
  const recap = recapOf(m.view(), G.BLUE)!;
  assert.match(recap.next, /faster than 0:10/);
  assert.match(recapOf(m.view(), G.RED)!.next, /Hold out for 0:10/);
  go({}, G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
  const [red] = idsOf(m, G.RED);
  const [blue] = idsOf(m, G.BLUE);
  put(red, 12, 0);
  put(blue, 0, 20);
  go({}, 30);
  const v = m.view();
  const seen = (id: number) => v.players.find(p => p.id === id);
  assert.ok(isLosing(v, seen(red)));
  assert.ok(!isLosing(v, seen(blue)) && !isLosing(v, undefined));
});

test('someone gone too long comes back with all they earned, on their side, and no more lives than they had', () => {
  const { m, splat, go, leave, remove, back } = returning();
  const [a] = idsOf(m, G.RED);
  const [d] = idsOf(m, G.BLUE);
  splat(d, a);
  splat(a, d);
  go({}, m.find(d)!.back);
  const { splats, outs, points, rank } = m.find(d)!;
  assert.deepEqual([splats, outs], [1, 1]);
  assert.equal(m.viewFor(d).respawns, 1);
  leave(d);
  remove(d);
  back(7, d);
  const p = m.find(7)!;
  assert.deepEqual([p.splats, p.outs, p.points, p.rank, p.team], [splats, outs, points, rank, G.BLUE]);
  assert.ok(!p.alive && p.back > 0, 'leaving on their feet costs that life');
  go({}, p.back);
  assert.equal(m.viewFor(7).respawns, 0);
  remove(7);
  back(8, 7);
  go({}, G.ticks(20));
  assert.ok(!m.find(8)!.alive && m.viewFor(8).out, 'out of lives, they stay out');
  assert.equal(m.find(8)!.splats, 1);
  // The next round is a fresh start, as for everyone.
  m.phase.enter('play', 1);
  go({}, 1 + G.ticks(G.ROUND_BREAK + G.COUNTDOWN));
  assert.ok(m.find(8)!.alive);
});

test('back within the wait after a splat, they wait out the rest of it, and a stranger starts afresh', () => {
  const { m, splat, go, remove, back } = returning();
  const [a] = idsOf(m, G.RED);
  const [d] = idsOf(m, G.BLUE);
  splat(a, d);
  const wait = m.find(d)!.back;
  remove(d);
  go({}, 30);
  back(7, d);
  assert.equal(m.find(7)!.back, wait - 30);
  back(9);
  assert.equal(m.find(9)!.outs, 0);
  assert.ok(m.find(9)!.alive);
});
function returning() {
  const t = setup(4, { mode: G.ATTACK_DEFEND });
  const back = (id: number, was?: number) => {
    t.people.push({ ...t.people[0], id, color: id });
    t.m.join(id, id, was);
  };
  return { ...t, back };
}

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
