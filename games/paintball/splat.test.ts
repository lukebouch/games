import assert from 'node:assert/strict';
import test from 'node:test';
import { decoNear } from './bake.ts';
import { Kit } from './kit.ts';
import { splash } from './splat.ts';

function yard() {
  const k = new Kit({ name: 'Splash', w: 20, d: 20 });
  k.zone(6, 0, 6, 2, 2);
  return k;
}

test('paint dries to the same shape on either side of a wall, with runs below the splash', () => {
  const k = yard();
  k.box(8, 4, 1, '#aaa', 0, 0, 0);
  const w = k.done(), deco = decoNear(w);
  const mark = (seed: number, side = 1) => splash(w, deco, seed, [0, 2, side / 2], [0, 0, side]);
  const tiles = mark(14);
  assert.deepEqual(mark(14), tiles);
  assert.notDeepEqual(mark(15), tiles);
  assert.deepEqual(mark(14, -1), tiles.map(t => ({ ...t, p: [t.p[0], t.p[1], -0.5] })));
  assert.ok(tiles.some(t => t.edges === 0));
  assert.ok(tiles.some(t => t.run));
  for (const t of tiles) if (t.run) {
    assert.ok(t.run.top < 2 && t.p[1] + t.h / 2 <= t.run.top + 1e-6);
    assert.ok(t.run.seconds > 0);
  }
});

test('a wall splash stops at an opening and its drips stop at raised trim', () => {
  const k = yard();
  k.box(1, 3, 4, '#aaa', -0.5, 0, -2);
  k.deco(0.1, 0.2, 4, '#fff', 0.05, 1.2, -2);
  const w = k.done(), deco = decoNear(w);
  for (let i = 1; i <= 20; i++) {
    const tiles = splash(w, deco, i, [0, 1.95, -0.19], [1, 0, 0]);
    assert.ok(tiles.length);
    for (const t of tiles) {
      assert.ok(t.p[2] + t.w * 0.49 <= 0);
      if (t.run && t.p[0] === 0) assert.ok(t.p[1] - t.h / 2 >= 1.399);
    }
  }
  assert.deepEqual(splash(w, deco, 0, [0, 2, 0.01], [1, 0, 0], false, 0.1), []);
  const fleck = splash(w, deco, 0, [0, 1.3, -1], [1, 0, 0], false, 0.1);
  assert.equal(fleck.length, 1);
  assert.equal(fleck[0].p[0], 0.1);
});

test('level surfaces have no runs and floating paint stays inside the shore', () => {
  const k = yard();
  k.dig(-3, -3, 0, 3, -1, '#aaa');
  k.water(-3, -3, 0, 3, -0.4);
  k.box(3, 1, 3, '#aaa', 2, 3, 0);
  const w = k.done(), deco = decoNear(w);
  for (const [x, y, sign, water] of [[2, 0, 1, false], [2, 3, -1, false], [-0.1, -0.4, 1, true]] as const) {
    const tiles = splash(w, deco, 13, [x, y, 0], [0, sign, 0], water);
    assert.ok(tiles.length);
    for (const t of tiles) {
      assert.equal(t.run, undefined);
      assert.equal(t.p[1], y);
      if (water) assert.ok(t.p[0] + t.w / 2 <= 0);
    }
  }
});
