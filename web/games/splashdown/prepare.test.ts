import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splashdown } from './match.ts';
import { CINDER, ISLAND, MAPS } from './maps.ts';
import type { Ahead } from './protocol.ts';
import { DAYS } from './skies/days.ts';
import * as R from './rules.ts';
import { guideOf } from '../../engine/nav.ts';
import type { World } from '../../engine/world.ts';
import { island } from './island.ts';
import { ashoreIn } from './sea/ashore.ts';
import { bedOf } from './wave/bed.ts';

test('the lobby works out the shore and the sea bed, so that no match stops for them', { timeout: 120_000 }, () => {
  const field = island();
  while (!guideOf(field, 50));
  splashdown.prepare!(R.defaults());
  // Nothing can be worked out from this, only looked up.
  const known = { terrain: island().terrain } as World;
  assert.ok(ashoreIn(known));
  assert.ok(bedOf(known));
});

test('a match is played on the day dealt ahead of it, which goes by its map and sky and is never the last one played', () => {
  const room = { cue: () => ({ start: 0, seed: 1 }), now: () => 0 };
  const { by, deal } = splashdown.ahead!;
  assert.deepEqual(by, ['map', 'sky']);
  const dealt = (s: Partial<R.Settings>) => deal({ ...R.defaults(), ...s }, room) as Ahead;
  const start = (s: Partial<R.Settings>, ahead?: Ahead) =>
    splashdown
      .start({
        settings: { ...R.defaults(), ...s },
        players: () => [{ id: 1, name: 'A', color: 0, connected: true }],
        music: room as never,
        ...(ahead && { ahead }),
      })
      .view();
  MAPS.forEach((_, map) => {
    const ahead = dealt({ map, sky: 4 });
    assert.deepEqual([ahead.map, ahead.sky, ahead.dress > 0], [map, 4, map === ISLAND]);
    const v = start({ map, sky: 4 }, ahead);
    assert.deepEqual([v.sky[0], v.dress], [ahead.sky, ahead.dress]);
  });
  const next = Array.from({ length: 400 }, () => dealt({ map: CINDER }).sky);
  assert.ok(!next.includes(4) && new Set(next).size === DAYS.length - 1);
  // Without one, as in a simulation, the match deals its own.
  assert.ok(DAYS[start({}).sky[0]]);
});
