// The parts of the page that need no page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stale } from '../client/fresh.ts';
import { asNow, replay, replaying } from '../client/replay.ts';
import { Flash, Floats, Particles, Shake } from '../../kit/canvas/fx.ts';

test('old news is shown quietly, and the newest of it aloud', () => {
  const heard: number[] = [];
  const shown: number[] = [];
  replay([...Array(300).keys()], n => {
    shown.push(n);
    if (!replaying()) heard.push(n);
  });
  assert.equal(shown.length, 300);
  assert.deepEqual(heard, [297, 298, 299]);
  assert.ok(!replaying());
  assert.throws(() =>
    replay([1, 2, 3, 4], () => {
      throw new Error('a game broke');
    }),
  );
  assert.ok(!replaying(), 'a broken game must not stay silent');
});
test('what old news puts off is as quiet when it happens', () => {
  const due: (() => void)[] = [];
  const quiet: boolean[] = [];
  replay([1, 2, 3, 4], () => due.push(asNow(() => quiet.push(replaying()))));
  for (const run of due) run();
  assert.deepEqual(quiet, [true, false, false, false]);
});
test('old news makes no sparks, words or shaking', () => {
  const bits = new Particles();
  const words = new Floats();
  const flash = new Flash();
  const shake = new Shake();
  replay([1, 2, 3, 4], n => {
    if (n > 1) return;
    bits.burst({ x: 0, y: 0 }, 5, ['#fff']);
    words.add('Ouch', 0, 0);
    flash.say('GO!');
    shake.hit(1);
  });
  assert.deepEqual([bits.bits.length, words.list.length, flash.on(), shake.left], [0, 0, false, 0]);
});
test('an updated server triggers one automatic reload per build', () => {
  assert.deepEqual([stale('old', 'old', ''), stale('old', '', ''), stale('', 'new', '')], ['', '', '']);
  assert.equal(stale('old', 'new', ''), 'reload');
  assert.equal(stale('old', 'new', 'new'), 'say');
  assert.equal(stale('old', 'newer', 'new'), 'reload');
  assert.equal(stale('old', 'new', null), 'say', 'nowhere to remember having tried');
});
