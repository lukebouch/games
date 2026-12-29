import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NORMAL, Speech, gainOfDb } from '../client/speech.ts';

/** Talks for so many samples, a pause after every few, over a background. All in dB. */
function talk(s: Speech, loud: number, background = -65, samples = 120) {
  for (let i = 0; i < samples; i++) s.hear(gainOfDb(i % 6 < 4 ? loud : background));
  return s.report()!;
}

test('someone loud is turned down and someone quiet up, each only so far', () => {
  const auto = (loud: number) => talk(new Speech(), loud).auto;
  assert.deepEqual([-16, -30, -26, -5, -44].map(auto), [-10, 4, 0, -12, 6]);
  const { loud, now, noise } = talk(new Speech(), -20);
  assert.deepEqual([loud, now, noise], [-20, -20, -65]);
});
test('a quiet room, a steady hum and silence are never taken for talking, or turned up', () => {
  for (const background of [-70, -40, -20]) {
    const s = new Speech();
    for (let i = 0; i < 400; i++) s.hear(gainOfDb(background + (i % 3)));
    assert.deepEqual(s.report(), { noise: background });
  }
  assert.equal(new Speech().report(), undefined);
  const s = new Speech();
  const { auto } = talk(s, -16);
  for (let i = 0; i < 400; i++) s.hear(0);
  const quiet = s.report()!;
  assert.deepEqual([quiet.auto, quiet.now], [auto, undefined], 'they are kept where they were');
});
test('someone quiet in a noisy room is turned up less, so that the noise stays down', () => {
  assert.equal(talk(new Speech(), -34, -48).auto, 3);
  assert.equal(talk(new Speech(), -30, -42).auto, 0);
});
test('small changes in how loud someone is are left alone, and lasting ones followed', () => {
  const s = new Speech();
  assert.equal(talk(s, -20).auto, -6);
  assert.equal(talk(s, -21, -65, 300).auto, -6);
  assert.equal(talk(s, NORMAL, -65, 300).auto, 0);
});
test('a few words are not enough to go by', () => {
  assert.equal(talk(new Speech(), -10, -65, 24).auto, undefined);
});
