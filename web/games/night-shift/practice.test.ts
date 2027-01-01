import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { isRobot } from '../../kit/robots.ts';
import { SPECTATOR } from '../../shared/protocol.ts';
import { nightShift } from './match.ts';
import { maps } from './maps/index.ts';
import { PRACTICE, inLight, haulFor } from './rules.ts';

const practice = (n: number, map = 0, seed = 812) =>
  testMatch(nightShift, n, { guard: PRACTICE, time: 120, map }, { seed });

test('a solo guard faces three identifiable raccoons and only sees them in the light', () => {
  const t = practice(1);
  const { m } = t;
  assert.equal(m.guard.id, 1);
  assert.equal(m.view().guard.bot, false);
  assert.equal(m.viewFor(1).role, 'guard');
  assert.equal(m.thieves.length, 3);
  assert.equal(m.target, haulFor(3, m.cases.length, 0));
  assert.ok(m.thieves.every(p => isRobot(p.id)));
  assert.equal(new Set([m.guard, ...m.thieves].map(p => p.color)).size, 4);
  const journal = JSON.parse(m.journal().split('\n')[0]);
  assert.equal(journal.guardBy, 'practice');
  assert.ok(journal.raccoons.every((r: { robot: boolean; name: string }) => r.robot && r.name));
  assert.equal(new Set(journal.raccoons.map((r: { name: string }) => r.name)).size, 3);
  assert.ok(t.until(n => n.phase.is('play')));
  t.run(2);
  for (const id of [1, SPECTATOR]) {
    const own = m.viewFor(id);
    assert.equal(own.me, undefined);
    assert.equal(own.posed, undefined);
    assert.equal(own.jams, undefined);
    assert.deepEqual(
      own.seen.map(p => p.id),
      m.thieves.filter(q => inLight(m.museum, m.guard, q, m.settings.beam) && q.plinth < 0).map(q => q.id),
    );
  }
  t.leave(1);
  t.run(5);
  assert.ok(m.view().guard.bot);
  t.join(1);
  t.tick();
  assert.equal(m.view().guard.bot, false);
  assert.equal(m.viewFor(1).role, 'guard');
});

test('practice fills the crew, friends keep their places and take turns guarding', () => {
  for (const n of [2, 3, 4, 8]) {
    const first = practice(n);
    assert.equal(first.m.guard.id, 1);
    assert.equal(first.m.thieves.length, Math.max(3, n - 1));
    assert.equal(first.m.seats.robots.length, Math.max(4 - n, 0));
    for (const p of first.people.slice(1)) assert.equal(first.m.viewFor(p.id).role, 'thief');
    assert.equal(first.m.viewFor(999).role, 'spectator');
    const next = testMatch(nightShift, n, { guard: PRACTICE }, { music: first.music });
    assert.equal(next.m.guard.id, 2);
  }
});

test('an unattended museum is looted in every floor plan through ordinary steals, swaps and exits', () => {
  for (const [map, museum] of maps.entries()) {
    const t = practice(1, map);
    t.run(160);
    assert.equal(t.m.winner, 'thieves', museum.name);
    assert.ok(t.over);
    assert.ok(t.m.delivered >= t.m.target);
    const log = t.m
      .journal()
      .trim()
      .split('\n')
      .map(line => JSON.parse(line));
    assert.ok(log.some(row => row.k === 'stole' && row.swap));
    assert.ok(log.some(row => row.k === 'delivered'));
    assert.ok(t.m.view().report?.rows.every(r => r.id === 1 || isRobot(r.id)));
  }
});

test('the crew splits up instead of spending a whole theft at the same case', () => {
  const t = practice(1, 2, 101);
  let work = 0;
  t.until(n => {
    const claims = new Set<number>();
    for (const thief of n.thieves) {
      if (thief.goal !== 'steal' && thief.goal !== 'swap') continue;
      work++;
      assert.ok(!claims.has(thief.workOn), 'two raccoons working on case ' + thief.workOn);
      claims.add(thief.workOn);
    }
    return false;
  }, 145);
  assert.ok(work > 0);
  assert.equal(t.m.winner, 'thieves');
});

test('only one robot tries the jail door and another takes over if it is caught', () => {
  const t = practice(1);
  const { m } = t;
  assert.ok(t.until(n => n.phase.is('play')));
  const { door, exits } = m.museum;
  Object.assign(
    m.guard,
    exits.find(e => Math.hypot(e.x - door.x, e.y - door.y) > 7)!,
  );
  const [jailed, a, b] = m.thieves;
  jailed.jailed = true;
  Object.assign(a, door);
  Object.assign(b, door);
  t.tick(3);
  const rescuers = () => m.thieves.filter(q => !q.jailed && q.goal === 'rescue');
  assert.equal(rescuers().length, 1);
  const first = rescuers()[0];
  first.jailed = true;
  const other = first === a ? b : a;
  Object.assign(other, door);
  t.tick(3);
  assert.deepEqual(
    rescuers().map(q => q.id),
    [other.id],
  );
  t.run(2);
  assert.ok(m.thieves.every(q => !q.jailed));
});
