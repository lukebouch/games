import assert from 'node:assert/strict';
import test from 'node:test';
import { decoNear } from './bake.ts';
import { Kit } from './kit.ts';
import { form, maskSplash, snap, splash, vary } from './splat.ts';

function yard() {
  const k = new Kit({ name: 'Splash', w: 20, d: 20 });
  k.zone(6, 0, 6, 2, 2);
  return k;
}

test('every splash is a different chunky shape: a body, three to five fingers and loose dots', () => {
  const shapes = new Set<string>();
  for (let seed = 1; seed <= 40; seed++) {
    const f = form(seed);
    assert.deepEqual(form(seed), f);
    assert.ok(f.fingers.length >= 3 && f.fingers.length <= 5);
    assert.ok(f.dots.length >= 3 && f.dots.length <= 5);
    for (const g of f.fingers) assert.ok(g.tip > g.stem && Math.hypot(g.x, g.y) > f.R);
    for (const c of f.dots) assert.ok(Math.hypot(c.x, c.y) > f.R * 1.7);
    shapes.add(JSON.stringify(f));
  }
  assert.equal(shapes.size, 40);
});

test('paint lands the same on either side of a wall, with drips below the splash', () => {
  const k = yard();
  k.box(8, 4, 1, '#aaa', 0, 0, 0);
  const w = k.done(), deco = decoNear(w);
  const mark = (seed: number, side = 1) => splash(w, deco, seed, [0, 2, side / 2], [0, 0, side]);
  const m = mark(14);
  assert.deepEqual(mark(14), m);
  assert.notDeepEqual(mark(15), m);
  assert.deepEqual(mark(14, -1), { ...m, tiles: m.tiles.map(t => ({ ...t, p: [t.p[0], t.p[1], -0.5] })) });
  let dripped = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { tiles, drips } = mark(seed);
    if (drips[0] || drips[1]) dripped++;
    // Squares reach below the body when it drips.
    const low = Math.min(...tiles.map(t => t.p[1]));
    if (drips[0] || drips[1]) assert.ok(low < 2 - form(seed).R);
  }
  assert.ok(dripped > 10);
});

test('a wall splash stops at an opening and its drips stop at raised trim', () => {
  const k = yard();
  k.box(1, 3, 4, '#aaa', -0.5, 0, -2);
  k.deco(0.1, 0.2, 4, '#fff', 0.05, 1.2, -2);
  const w = k.done(), deco = decoNear(w);
  for (let i = 1; i <= 20; i++) {
    const { tiles, drips } = splash(w, deco, i, [0, 1.95, -0.19], [1, 0, 0]);
    assert.ok(tiles.length);
    for (const t of tiles) {
      assert.ok(t.p[2] + t.w * 0.49 <= 0);
      if (t.p[0] === 0) assert.ok(t.p[1] - t.h / 2 >= 1.399);
    }
    const f = form(i);
    for (const [n, d] of f.drips.entries()) if (drips[n]) assert.ok(snap(1.95) + d.top - drips[n] * 1.22 - d.ball >= 1.399);
  }
  assert.deepEqual(splash(w, deco, 0, [0, 2, 0.01], [1, 0, 0], false, 0.1).tiles, []);
  const fleck = splash(w, deco, 0, [0, 1.3, -1], [1, 0, 0], false, 0.1).tiles;
  assert.equal(fleck.length, 1);
  assert.equal(fleck[0].p[0], 0.1);
});

test('level surfaces have no drips and floating paint stays inside the shore', () => {
  const k = yard();
  k.dig(-3, -3, 0, 3, -1, '#aaa');
  k.water(-3, -3, 0, 3, -0.4);
  k.box(3, 1, 3, '#aaa', 2, 3, 0);
  const w = k.done(), deco = decoNear(w);
  for (const [x, y, sign, water] of [[2, 0, 1, false], [2, 3, -1, false], [-0.1, -0.4, 1, true]] as const) {
    const { tiles, drips } = splash(w, deco, 13, [x, y, 0], [0, sign, 0], water);
    assert.ok(tiles.length);
    assert.deepEqual(drips, [0, 0]);
    for (const t of tiles) {
      assert.equal(t.p[1], y);
      if (water) assert.ok(t.p[0] + t.w / 2 <= 0);
    }
  }
});

test('paint varies a little in shade and hue but stays its team colour', () => {
  const blue = [0.03, 0.2, 0.75], seen = new Set<string>();
  for (let seed = 0; seed < 30; seed++) {
    const c = vary(blue, seed);
    seen.add(c.map(x => x.toFixed(3)).join());
    assert.ok(c[2] > c[1] && c[1] > c[0]);
    assert.ok(c[2] / blue[2] > 0.8 && c[2] / blue[2] < 1.3);
  }
  assert.ok(seen.size > 25);
});

test('paint on your mask is one big dripping splash with an edge and a shine, and two little ones', () => {
  const W = 96, H = 54, fill = maskSplash(7, W, H), count = [0, 0, 0, 0];
  for (const f of fill) count[f]++;
  assert.deepEqual(maskSplash(7, W, H), fill);
  assert.ok(count[1] > W * H * 0.15 && count[0] > W * H * 0.3);
  assert.ok(count[2] > 0 && count[3] > 0);
  // The drips reach well below the middle.
  let low = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (fill[j * W + i]) low = Math.max(low, j);
  assert.ok(low > H * 0.8);
});
