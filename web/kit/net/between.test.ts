import test from 'node:test';
import assert from 'node:assert/strict';
import { TICK } from '../../shared/protocol.ts';
import { Between } from './between.ts';

const SPEED = 6;
/**
 * How fast someone who runs at SPEED is seen to go from each frame to the next, in a game that opens `late` of the way
 * into a tick.
 */
function seen(hz: number, late: number) {
  const b = new Between();
  const speeds: number[] = [];
  let owed = late * TICK;
  let x = 0;
  let was = 0;
  let drawn = 0;
  for (let i = 0; i < hz * 5; i++) {
    const dt = 1 / hz;
    for (owed += dt; owed >= TICK; owed -= TICK) {
      b.tick();
      was = x;
      x += SPEED * TICK;
    }
    b.frame(dt, owed / TICK);
    const now = was + (x - was) * b.part;
    if (i > 5) speeds.push((now - drawn) / dt);
    drawn = now;
  }
  return speeds;
}
test('whoever runs is drawn moving evenly, whatever the screen and whenever the game opened', () => {
  for (const hz of [50, 59.94, 60, 90, 120, 144, 240]) {
    for (const late of [0, 0.25, 0.5, 0.9]) {
      for (const v of seen(hz, late)) assert.ok(Math.abs(v - SPEED) < 0.01, `${v} at ${hz} Hz, ${late} late`);
    }
  }
});
test('it holds still once ticks stop coming', () => {
  const b = new Between();
  b.tick();
  b.frame(0.001, 0.4);
  for (const part of [0.9, 0.4, 0.9, 0.4]) b.frame(TICK / 2, part);
  assert.equal(b.part, 1);
});
