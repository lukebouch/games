import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Match, type ViewSeen } from './match.ts';
import { TICK } from '../../shared/protocol.ts';

const LAG = { behind: 0.1, guess: 0.1 };
const WAY = 0.04;

test('the ticks it goes by are right again soon after the server has stalled, and never go back', t => {
  let now = 0;
  t.mock.method(performance, 'now', () => now * 1000);
  // Whoever only watches, as on a TV, goes by the same clock.
  for (const [lost, spectating] of [
    [0.2, false],
    [1.07, false],
    [1.07, true],
  ] as const) {
    const m = new Match(1, spectating, { ack: 0 }, LAG);
    let before = -Infinity;
    for (let tick = 0; tick < 60 * 30; tick++) {
      now = 5 + tick * TICK + WAY + (tick > 600 ? lost : 0);
      if (tick % 2 === 0)
        m.take({ tick, clock: 0, phase: 'play', left: 9, players: [] } satisfies ViewSeen, { ack: 0 }, now);
      const shown = m.shownTick();
      assert.ok(shown >= before, `${shown} after ${before}`);
      before = shown;
      const settled = tick < 600 || tick > 600 + 90;
      if (!settled || tick < 10) continue;
      assert.ok(Math.abs(m.tickNow() - tick) < 1, `${lost}: ${m.tickNow()} at ${tick}`);
      assert.ok(Math.abs(shown - (tick - LAG.behind / TICK)) <= 1, `${lost}: ${shown} at ${tick}`);
    }
  }
});
