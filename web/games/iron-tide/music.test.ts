import { test } from 'node:test';
import assert from 'node:assert/strict';
import { testMatch } from '../../kit/testing/match.ts';
import { ironTide } from './match.ts';
import { intensity } from './sounds.ts';
import { HURRY, READY } from './rules.ts';

test('the score runs through the final stretch and resolves into the result', () => {
  for (const [score, ending] of [[0, 'tideDraw'], [1, 'tideVictory']] as const) {
    const t = testMatch(ironTide, 2, { robots: 0, minutes: 1 });
    const [signal, theme] = t.music.cues;
    assert.equal(signal.mode, 'tideSignal');
    assert.equal(theme.start, signal.start + READY);
    assert.equal(theme.mode, 'tide');
    t.m.seats.list[0].score = score;
    t.run(READY + 60 - HURRY / 2);
    assert.equal(t.music.playing(), theme);
    t.run(HURRY / 2 + 0.5);
    assert.equal(t.music.playing()?.mode, ending);
    assert.equal(t.music.cues.at(-1)?.mode, 'lobby');
  }
});

test('only visible rivals bring in the swell before the last fifteen seconds', () => {
  const t = testMatch(ironTide, 2, { robots: 0, sea: 0 });
  t.until(m => m.phase.is('play'));
  const v = t.m.view(), [me, rival] = v.players;
  assert.equal(intensity(v, me, []), 0);
  Object.assign(me, { x: 0, y: 0 });
  Object.assign(rival, { x: 0, y: 100 });
  const near = intensity(v, me, []);
  assert.ok(near > 0 && near < 1);
  assert.equal(intensity(v, me, [[0, 50, 10]]), 0);
  rival.sunk = 1;
  assert.equal(intensity(v, me, []), 0);
  v.left = HURRY;
  assert.equal(intensity(v, me, []), 1);
});
