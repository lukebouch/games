import assert from 'node:assert/strict';
import test from 'node:test';
import { testMatch } from '../../kit/testing/match.ts';
import { applies } from '../../shared/protocol.ts';
import { COURSES, courseOf, numberAt } from './courses.ts';
import { putterCove } from './match.ts';
import { defaults, SETTINGS } from './rules.ts';
import { relative } from './score.ts';

test('each course remembers its own starting tee, with just one choice visible', () => {
  const s = { ...defaults(), sunnyStart: 4, bayStart: 7 };
  assert.ok(applies(SETTINGS, s, 'sunnyStart'));
  assert.equal(applies(SETTINGS, s, 'bayStart'), false);
  assert.equal(courseOf(s).holes[0], COURSES[0].holes[4]);
  s.course = 1;
  assert.equal(applies(SETTINGS, s, 'sunnyStart'), false);
  assert.ok(applies(SETTINGS, s, 'bayStart'));
  assert.equal(courseOf(s).holes[0], COURSES[1].holes[7]);
});

test('a full round starting on any tee visits each green once, retaining its number and par', () => {
  for (const [course, original] of COURSES.entries()) {
    for (let first = 0; first < 9; first++) {
      const round = courseOf({ ...defaults(), course, sunnyStart: first, bayStart: first });
      assert.equal(new Set(round.holes).size, 9);
      for (let i = 0; i < 9; i++) {
        const n = (first + i) % 9;
        assert.equal(numberAt(round, i), n + 1);
        assert.equal(round.holes[i], original.holes[n]);
        const card = round.holes.slice(0, i + 1).map(h => h.par);
        assert.equal(relative({ card, score: card.reduce((a, b) => a + b, 0) }, round.holes), 'E');
      }
    }
  }
});

test('a quick round can go from eight to nine to one without accepting a putt for the wrong hole', () => {
  const t = testMatch(putterCove, 1, { course: 1, bayStart: 7, holes: 3, seconds: 30 });
  for (const [turn, index] of [7, 8, 0].entries()) {
    assert.ok(t.until(m => m.view().phase === 'play' && m.view().hole === turn, 40));
    const { tee } = COURSES[1].holes[index];
    const ball = t.m.view().players[0].ball;
    assert.deepEqual([ball.x, ball.y], [tee.x, tee.y]);
    t.input(1, { hole: index, stroke: 0, angle: 0, power: 0.4 });
    assert.equal(t.m.view().players[0].strokes, 0);
    t.input(1, { hole: turn, stroke: 0, angle: 0, power: 0.4 });
    assert.equal(t.m.view().players[0].strokes, 1);
  }
  assert.ok(t.until(m => !!m.result, 40));
  const log = t.m.journal();
  for (const name of ['Twin Moons', 'Festival Night', 'Moonrise']) assert.ok(log.includes(name));
  assert.equal(t.m.view().players[0].card.length, 3);
});
