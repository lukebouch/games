import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splashdown } from './match.ts';
import * as R from './rules.ts';
import * as G from '../paintball/rules.ts';
import { guideOf } from '../paintball/nav.ts';
import { fieldFor } from '../paintball/ring.ts';
import type { World } from '../paintball/world.ts';
import { island } from './island.ts';
import { ashoreIn } from './sea/ashore.ts';
import { bedOf } from './wave/bed.ts';

test('the lobby works out the shore and the sea bed, so that no match stops for them', { timeout: 120_000 }, () => {
  const field = fieldFor(island(), G.ELIMINATION);
  while (!guideOf(field, 50));
  splashdown.prepare!(R.defaults());
  // Nothing can be worked out from this, only looked up.
  const known = { terrain: island().terrain } as World;
  assert.ok(ashoreIn(known)); assert.ok(bedOf(known));
});
