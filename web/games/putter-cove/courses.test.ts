import assert from 'node:assert/strict';
import test from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { HOLES, MISS } from './course.ts';
import { COURSES, courseOf } from './courses.ts';
import { putterCove } from './match.ts';
import { aimAt, inside } from './roll.ts';
import { defaults } from './rules.ts';
import { relative } from './score.ts';

test('two complete courses, the original first, each with its own tees and pars', () => {
  assert.equal(courseOf(defaults()).holes, HOLES);
  assert.equal(COURSES.length, 2);
  assert.equal(new Set(COURSES.flatMap(c => c.holes.map(h => h.name))).size, 18);
  for (const course of COURSES) {
    assert.equal(course.holes.length, 9);
    for (const h of course.holes) {
      for (const p of [h.cup, h.tee, ...(h.pipes ?? [])]) assert.ok(inside(h, p), h.name);
    }
  }
  const holes = COURSES[1].holes;
  const card = holes.map(h => h.par);
  const score = card.reduce((n, c) => n + c, 0);
  assert.equal(relative({ card, score }, holes), 'E');
  assert.notEqual(relative({ card, score }, HOLES), 'E');
});

test('the chosen course supplies the hole on screen, at a reconnect and in the match log', () => {
  const t = testMatch(putterCove, 1, { course: 1, holes: 3 });
  const [first, second] = COURSES[1].holes;
  const ball = () => t.m.view().players[0].ball;
  assert.ok(t.until(m => m.view().phase === 'play'));
  assert.deepEqual([ball().x, ball().y], [first.tee.x, first.tee.y]);
  t.input(1, { hole: 0, stroke: 0, ...aimAt(first.tee, first.cup) });
  t.leave(1);
  t.join(1);
  assert.ok(t.until(m => m.view().phase === 'card', 6));
  assert.deepEqual(t.m.view().players[0].card, [1]);
  assert.ok(t.until(m => m.view().hole === 1));
  assert.deepEqual([ball().x, ball().y], [second.tee.x, second.tee.y]);
  assert.ok(t.m.journal().includes(first.name));
  assert.ok(!t.m.journal().includes(HOLES[0].name));
});

test('a group of seven robots can finish all nine greens at Lantern Bay', () => {
  const t = testMatch(putterCove, 0, { course: 1, holes: 9, robots: 7 });
  assert.ok(t.until(m => !!m.result, 270));
  for (const p of t.m.view().players) {
    assert.equal(p.card.length, 9);
    assert.ok(p.card.every(n => n >= 1 && n <= MISS));
    assert.equal(
      p.card.reduce((sum, n) => sum + n, 0),
      p.score,
    );
  }
  for (const h of COURSES[1].holes) assert.ok(t.m.journal().includes(h.name));
});
