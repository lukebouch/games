import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Field, type Seen } from './field.ts';
import { boomParty } from './match.ts';
import { Shots } from './shots.ts';
import { TICK } from '../../shared/protocol.ts';
import { Timeline } from '../../shared/client/timeline.ts';
import { testMatch } from '../../kit/testing/match.ts';

/** Robots shooting at each other, watched by a browser. The server leaves `lost` seconds out after 10. */
function watch(lost: number) {
  let inAir = 0;
  let drawn = 0;
  let again = 0;
  for (const seed of [1, 2, 3]) {
    const t = testMatch(boomParty, 1, { robots: 7, skill: 2, lives: 10, size: 1 }, { seed });
    const field = new Field();
    const timeline = new Timeline<Seen>();
    const shots = new Shots(field, timeline);
    /** Those drawn at some time, and of them those that have landed and gone from sight. */
    const known = new Set<number>();
    const over = new Set<number>();
    let latest: Seen | null = null;
    for (let i = 0; i < 60 * 30 && !t.over; i++) {
      const now = i * TICK + (i > 600 ? lost : 0);
      t.tick();
      if (i % 2 === 0) {
        latest = t.view() as Seen;
        field.take(latest.map);
        timeline.push(latest, now);
      }
      if (latest?.phase !== 'play') continue;
      const seen = new Set<number>();
      // Every other time it is drawn from close by, where shots are drawn in the present.
      const from = seed % 2 ? field.grid.center(i % field.map.length) : null;
      shots.draw({ time: timeline.time(now), dt: TICK, part: 0, from, color: 0 }, s =>
        seen.add((s as Seen['shots'][number]).id),
      );
      for (const id of seen) {
        known.add(id);
        if (over.has(id)) again++;
      }
      const flying = new Set(latest.shots.map(s => s.id));
      for (const id of known) if (!flying.has(id) && !seen.has(id)) over.add(id);
      if (i < 600 + 90) continue;
      inAir += flying.size;
      for (const id of flying) if (seen.has(id)) drawn++;
    }
  }
  return { inAir, share: drawn / inAir, again };
}

test('soon after the server stalled, shots are drawn as ever, and none that has landed is drawn again', () => {
  const usual = watch(0);
  assert.ok(usual.inAir > 500 && usual.share > 0.75, JSON.stringify(usual));
  for (const lost of [0.15, 0.25, 0.5, 1.07]) {
    const { share, again } = watch(lost);
    assert.ok(share > usual.share - 0.03, `${lost}: ${share} of ${usual.share}`);
    assert.equal(again, 0, String(lost));
  }
});
