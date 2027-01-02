import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isSlow } from '../../../engine/screen/baking.ts';
import type { IslandLevel } from '../chart.ts';
import { CINDER, PARROT } from '../maps.ts';
import '../pieces/standard.ts';
import '../pieces/cinder.ts';
import '../pieces/parrot.ts';
import type { Ahead } from '../protocol.ts';
import { forget, Preparing, preparing, ready } from './preparing.ts';
import { roomy } from './roomy.ts';

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../levels/${name}.json`, import.meta.url), 'utf8')) as IslandLevel;
const levels = { [CINDER]: read('cinder'), [PARROT]: read('parrot') };
const day = (map: number, sky: number): Ahead => ({ map, sky, dress: 0 });
/** Goes on with it, a step at a time, for so many steps at most. */
function step(it: Preparing, most = Infinity) {
  while (most-- > 0) if (it.ahead(0)) return true;
  return false;
}
/** What would be put up. */
function printed({ got }: Preparing) {
  const h = createHash('sha1');
  const add = (x: unknown) => {
    if (ArrayBuffer.isView(x)) h.update(new Uint8Array(x.buffer, x.byteOffset, x.byteLength));
    else if (x && typeof x === 'object')
      for (const [k, v] of Object.entries(x)) {
        h.update(k);
        add(v);
      }
    else h.update(String(x));
  };
  add(got!.job.shot);
  return h.digest('hex');
}
/** As it comes out for a match that finds nothing ready, which does it in one go. */
function alone(d: Ahead) {
  forget();
  const it = preparing(d, levels[d.map as keyof typeof levels]);
  it.dress();
  while (!it.got!.job.run(28));
  assert.ok(!it.early);
  return printed(it);
}

test('an island comes out as it would for a match by itself, whatever was begun, left or broke off before', () => {
  const [a, b] = [day(PARROT, 3), day(CINDER, 14)];
  const [wantA, wantB] = [alone(a), alone(b)];
  forget();
  // Two at once, as when a match ends while somebody is still loading it.
  const [one, two] = [new Preparing(a, levels[PARROT]), new Preparing(b, levels[CINDER])];
  for (let left = 2; left;) left = +!step(one, 1) + +!step(two, 1);
  assert.deepEqual([printed(one), printed(two)], [wantA, wantB]);
  // Another day of the same island, left partway, at a few places.
  for (const most of [5, 400, 900]) {
    step(preparing(day(PARROT, 9), levels[PARROT]), most);
    const it = preparing(a, ready(PARROT) ? null : levels[PARROT]);
    step(it);
    assert.equal(printed(it), wantA);
  }
  // Broken off by an error, anywhere in it.
  const { hypot } = Math;
  let broke = 0;
  for (const after of [10, 3000, 200_000]) {
    let n = 0;
    Math.hypot = (...l: number[]) => {
      if (++n === after) throw new Error('broken');
      return hypot(...l);
    };
    forget();
    try {
      step(preparing(a, levels[PARROT]));
    } catch (e) {
      assert.match(String(e), /broken/);
      broke++;
    } finally {
      Math.hypot = hypot;
    }
    assert.equal(alone(a), wantA);
  }
  assert.equal(broke, 3);
});

test('a match goes on from what the lobby did for its day, and only that', () => {
  forget();
  const it = preparing(day(PARROT, 3), levels[PARROT]);
  assert.ok(!step(it, 3));
  assert.equal(preparing(day(PARROT, 3), null), it);
  assert.ok(it.early);
  step(it);
  assert.ok(it.got!.job.shot && ready(PARROT));
  // The match was told another day than was dealt.
  const other = preparing(day(PARROT, 4), null);
  assert.ok(other !== it && !other.early && other.dress());
  // Someone asks whether it is worth another try from nothing.
  assert.ok(!forget());
  assert.ok(!ready(PARROT));
  step(preparing(day(PARROT, 3), levels[PARROT]), 1);
  assert.ok(forget() && !forget());
});

test('islands are only got ready early where there is memory for it', () => {
  assert.ok(roomy({ deviceMemory: 8, maxTouchPoints: 0 }));
  assert.ok(roomy({ deviceMemory: 16, maxTouchPoints: 5 }));
  assert.ok(!roomy({ deviceMemory: 4, maxTouchPoints: 0 }));
  assert.ok(!roomy({ deviceMemory: 0.5, maxTouchPoints: 5 }));
  // Safari on a Mac and Firefox on a computer, then an iPhone or an iPad.
  assert.ok(roomy({ maxTouchPoints: 0 }));
  assert.ok(!roomy({ maxTouchPoints: 5 }));
});

test('a device is slow while its last bake kept holding the page up', () => {
  const { now } = performance;
  let at = 0;
  let each = 0;
  performance.now = () => (at += each);
  try {
    const bakedAt = (ms: number) => {
      each = ms;
      const it = new Preparing(day(PARROT, 3), levels[PARROT]);
      it.dress();
      while (!it.got!.job.run(28));
      return isSlow();
    };
    assert.ok(!bakedAt(10));
    assert.ok(bakedAt(60));
    assert.ok(!bakedAt(10));
  } finally {
    performance.now = now;
  }
});
