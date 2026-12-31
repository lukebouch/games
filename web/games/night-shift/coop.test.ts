import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { SPECTATOR, TICK, applies } from '../../shared/protocol.ts';
import { nightShift } from './match.ts';
import { COOP, GUARD_SPEED, SETTINGS, defaults, haulFor } from './rules.ts';

test('a co-op night gives every seat to a raccoon, including the eighth, and leaves the manager in charge', () => {
  const room = testMatch(nightShift, 8, { guard: COOP }, { seed: 24 });
  const night = room.m;
  assert.equal(night.guard.id, 0);
  assert.equal(night.view().guard.bot, true);
  assert.equal(night.target, haulFor(8, night.cases.length, 0));
  assert.deepEqual(
    night.thieves.map(t => t.id),
    room.people.map(p => p.id),
  );
  assert.equal(night.bails, 0);
  const first = JSON.parse(night.journal().split('\n')[0]);
  assert.equal(first.guardBy, 'manager');
  assert.equal(first.guard.id, 0);
  assert.equal(first.raccoons.length, 8);
  assert.ok(room.until(m => m.phase.is('play')));
  room.leave(1);
  room.run(5);
  room.join(1);
  for (const p of room.people) {
    const own = night.viewFor(p.id);
    assert.equal(own.role, 'thief');
    assert.ok(own.me);
    assert.equal(own.cases.length, night.museum.cases.length);
  }
  assert.equal(night.viewFor(SPECTATOR).role, 'spectator');
  assert.equal(night.viewFor(SPECTATOR).me, undefined);
  assert.equal(night.view().guard.bot, true);
});

test('playing together does not take anyone’s turn to guard', () => {
  const first = testMatch(nightShift, 3, { guard: 0 });
  assert.equal(first.m.guard.id, 1);
  const again = (guard: number) => testMatch(nightShift, 3, { guard, time: 120 }, { music: first.music, seed: 9 });
  const coop = again(COOP);
  assert.equal(coop.m.guard.id, 0);
  coop.run(150);
  assert.ok(coop.m.result);
  assert.equal(coop.m.view().report?.next, 0);
  assert.equal(again(COOP).m.guard.id, 0);
  assert.equal(again(0).m.guard.id, 2);
});

test('a co-op host can change the night manager’s pace without changing a player or a stand-in', () => {
  assert.equal(applies(SETTINGS, defaults(), 'pace'), false);
  assert.equal(applies(SETTINGS, { ...defaults(), guard: COOP }, 'pace'), true);
  const speed = (guard: number, pace: number, n: number) => {
    const t = testMatch(nightShift, n, { map: 0, guard, pace }, { seed: 26 });
    const m = t.m;
    assert.ok(t.until(m => m.phase.is('play')));
    if (m.guard.id) t.leave(m.guard.id);
    assert.ok(t.until(m => m.view().guard.bot, 6));
    const first = JSON.parse(m.journal().split('\n')[0]);
    assert.equal(first.managerSpeed, guard === COOP ? pace / 10 : undefined);
    let top = 0;
    for (let i = 0; i < 90; i++) {
      const { x, y } = m.guard;
      t.tick();
      top = Math.max(top, Math.hypot(m.guard.x - x, m.guard.y - y) / TICK);
    }
    return Math.round(top * 100) / 100;
  };
  for (const pace of [21, 31, 37]) assert.equal(speed(COOP, pace, 1), pace / 10);
  assert.equal(speed(0, 21, 2), GUARD_SPEED);
  assert.equal(speed(0, 37, 1), GUARD_SPEED);
  assert.equal(defaults().pace, GUARD_SPEED * 10);
});
