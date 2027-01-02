import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { place } from './testing/match.ts';
import { setup, learn, open } from './testing/robots.ts';

test('the nearest robot crosses the field to thaw a teammate and stays through the rescue', async () => {
  await learn(open);
  const { m, go, robots } = setup(2, { mode: G.FREEZE_TAG, fill: 2 }, open);
  const person = m.find(1)!;
  const friend = robots().find(p => p.team === person.team)!;
  const foe = m.find(2)!;
  for (const robot of robots()) {
    robot.alive = false;
    robot.back = 999;
  }
  friend.alive = true;
  place(person, -13, 16);
  place(friend, -13, 2);
  place(foe, 28, -20);
  foe.shield = 999;
  m.strike({ b: 1, by: foe.id, team: foe.team, from: foe.body }, person, [-13, 1, 16], [1, 0, 0]);
  for (let i = 0; i < G.ticks(6) && !person.alive; i++) go(1);
  assert.equal(friend.saves, 1);
  assert.ok(person.alive && person.shield);
  const d = Math.hypot(person.body.x - friend.body.x, person.body.z - friend.body.z);
  assert.ok(d > 1 && d < 2);
});
