import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color } from 'three';
import { TICK } from '../../../shared/protocol.ts';
import { lieAt } from '../../../engine/world.ts';
import { island } from '../island.ts';
import type { Stage } from '../parts.ts';
import { unask, want, wanted } from '../sound/moments.ts';
import { peril } from './peril.ts';
import { Scout } from './scout.ts';
import { showWave } from './show.ts';
import { forget, runOf } from './tide.ts';
import { EVERY, LASTS } from './wave.ts';

const NORTH = 8;
const W = island();
const FARM = [8, lieAt(W, 8, -21), -21] as const;
const BEACH = [150, lieAt(W, 150, 235), 235] as const;
const TOWER = [164, 10.5, 215] as const;
const FAR_SHORE = [-154, lieAt(W, -154, -221), -221] as const;
/** What it comes to for feet at each spot, second by second, from when it sets off until it is all over. */
function felt(...spots: (readonly [number, number, number])[]) {
  const scout = new Scout(W, NORTH, 1);
  const tide = { id: 71, from: NORTH, size: 1, t: 0 };
  const run = runOf(W, tide);
  const all: number[][] = spots.map(() => []);
  scout.go(Infinity);
  for (let s = 0; s < LASTS; s++) {
    const step = s / TICK / EVERY;
    run.reach(step);
    spots.forEach((p, i) => all[i].push(peril(scout, run.after(step), s / TICK, ...p)));
  }
  forget(W, tide.id);
  return all;
}
const [beach, tower, farm, lee] = felt(BEACH, TOWER, FARM, FAR_SHORE);

test('the wave is felt on the shore it is coming for, more and more until it is there, and not once it has gone back', () => {
  const first = beach.findIndex(v => v > 0);
  const most = beach.indexOf(Math.max(...beach));
  assert.ok(first > 5 && first < 30, `it is first felt after ${first} s`);
  assert.ok(beach[first] < 0.35 && beach[most] > 0.95 && most > 35 && most < 65, `most of all after ${most} s`);
  for (let s = first + 1; s <= most; s++) assert.ok(beach[s] >= beach[s - 1], `it eases off after ${s} s`);
  assert.ok(beach.slice(105).every(v => !v));
});
test('it is never felt far inland, or on a shore it does not come to', () => {
  for (const all of [farm, lee]) assert.equal(Math.max(...all), 0);
});
test('getting up out of its way makes it less of a threat, though it is still right below', () => {
  const sum = (l: number[]) => l.reduce((a, b) => a + b);
  assert.ok(Math.max(...tower) > 0.3 && Math.max(...tower) < 0.9);
  assert.ok(sum(tower) < sum(beach) * 0.85);
});

/**
 * The wave as a browser has it, with somebody's eyes at a spot: how much of the music it asks for, second by second,
 * for so many.
 */
function heard([x, y, z]: readonly [number, number, number], seconds: number, phase = 'play') {
  const quiet = () => {};
  const start = 600;
  const id = 72;
  const g = {
    createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    putImageData: quiet,
  };
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => g }) } });
  const field = {
    cam: {
      position: { x, y: y + 1.6, z },
      matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] },
    },
    stage: { add: quiet },
    lighting: 'High',
    inView: () => false,
    moveWater: quiet,
    rinse: quiet,
    light: quiet,
    waterAt: () => ({
      time: { value: 0 },
      ripples: { value: null },
      sky: new Color(),
      clear: true,
      far: false,
      light: 1,
      plain: true,
    }),
  };
  const show = showWave({
    field,
    world: () => W,
    me: () => null,
    view: () => ({ phase, wave: [id, start, NORTH, 1] }),
    tell: quiet,
    sound: quiet,
    news: quiet,
    now: () => 0,
  } as unknown as Stage);
  const out: number[] = [];
  // It takes some frames to look ahead to where it will get to.
  while (!show.flood!()) show.frame!(0, start, 0);
  for (let s = 0; s < seconds; s += 0.1) {
    unask();
    show.frame!(0.1, start + s / TICK, 0);
    if (Math.abs(s - Math.round(s)) < 0.04) {
      const w = wanted();
      assert.ok(!w || w.moment === 'wave');
      out.push(w?.level ?? 0);
    }
  }
  forget(W, id);
  unask();
  delete (globalThis as { document?: unknown }).document;
  return out;
}
test('the music turns to the wave for whoever is on that shore, once, and lets go of it when the water has gone back', () => {
  const all = heard(BEACH, 110);
  const from = all.findIndex(v => v > 0);
  const to = all.findLastIndex(v => v > 0);
  assert.ok(from > 5 && from < 30 && to > 70 && to < 105, `from ${from} s to ${to} s`);
  assert.ok(
    all.slice(from, to + 1).every(v => v > 0),
    'and never stops in the middle',
  );
  assert.ok(Math.max(...all) > 0.95 && Math.max(...all) <= 1);
});
test('there is none of it far inland, nor for anyone once the match is over', () => {
  // Until it is at its height.
  assert.ok(heard(FARM, 55).every(v => !v));
  assert.ok(heard(BEACH, 55, 'over').every(v => !v));
});
test('whoever has just been splatted, or has their head under water, has the music for that instead', () => {
  for (const other of ['lost', 'deep'] as const) {
    unask();
    want('wave', 1, 5);
    want(other, 1, 5);
    assert.equal(wanted(5.1)!.moment, other);
  }
  unask();
});
