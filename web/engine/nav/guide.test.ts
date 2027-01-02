import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as nap } from 'node:timers/promises';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { Kit } from '../kit.ts';
import type { World } from '../world.ts';
import { guideOf, type Guide } from './guide.ts';

setFlagsFromString('--expose-gc');
const gc = runInNewContext('gc') as () => void;
const FORGOTTEN = 2200;

const field = (): World => {
  const k = new Kit({ name: 't', w: 24, d: 24 });
  k.zone(0, 0, 0, 2, 2);
  k.spawn(0, -10, -10);
  return k.done();
};

/** Asks again, as the lobby does after a match that has `over`. Nothing here may hold on to the guide itself. */
function rematch(w: World, over: Guide) {
  // With no time to make it in, this is null unless there still is one.
  const again = guideOf(w, 0);
  assert.ok(again, 'the rematch would have to make it again');
  assert.ok(again === over.of);
  return new WeakRef(again);
}

// Side by side, as they mostly wait.
describe('guides', { concurrency: true }, () => {
  test('a guide is kept for a rematch while a match has it, and let go once no room is left', async () => {
    const w = field();
    const plain = field();
    // As a match does it that has things of its own on the map: it asks for the guide to those, once, and keeps only that.
    const match: { guide: Guide | null } = { guide: guideOf({ ...w, under: w }, Infinity) };
    const other = new WeakRef(guideOf(plain, Infinity)!);
    assert.ok(match.guide);
    await nap(FORGOTTEN);
    gc();
    assert.ok(!other.deref(), 'still there with nobody asking for it');
    const map = rematch(w, match.guide);
    match.guide = null;
    await nap(FORGOTTEN);
    gc();
    assert.ok(!map.deref(), 'still there after the last room');
  });

  test('a guide that is half made is dropped with the last room that waits for it, and made afresh later', async () => {
    const w = field();
    while (guideOf(w, 0.01)) assert.fail('that was too quick');
    await nap(50);
    assert.ok(!guideOf(w, 0.01));
    await nap(FORGOTTEN);
    assert.ok(guideOf(w, Infinity)!.good.some(Boolean));
  });
});
