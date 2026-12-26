import assert from 'node:assert/strict';
import test from 'node:test';
import { decoNear } from '../../engine/bake.ts';
import { Kit, spin } from '../../engine/kit.ts';
import { pieceOf } from './pieces/index.ts';
import {
  alreadyDrawn,
  CELL,
  form,
  maskSplash,
  merge,
  plane,
  snap,
  splash,
  squares,
  vary,
  type Tile,
} from '../../engine/splat.ts';
import { segment } from '../../engine/world.ts';

test('paint confirmations only skip a matching mark drawn by local prediction', () => {
  assert.ok(!alreadyDrawn(undefined, [3, 2, 1]));
  assert.ok(alreadyDrawn([3.05, 1.9, 1], [3, 2, 1]));
  assert.ok(!alreadyDrawn([3, 2.3, 1.3], [3, 2, 1]));
});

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
  const w = k.done();
  const deco = decoNear(w);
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
    const low = Math.min(...tiles.map(t => t.p[1] - t.h / 2 + CELL / 2));
    if (drips[0] || drips[1]) assert.ok(low < 2 - form(seed).R);
  }
  assert.ok(dripped > 10);
});

test('a wall splash stops at an opening and its drips stop at raised trim', () => {
  const k = yard();
  k.box(1, 3, 4, '#aaa', -0.5, 0, -2);
  k.deco(0.1, 0.2, 4, '#fff', 0.05, 1.2, -2);
  const w = k.done();
  const deco = decoNear(w);
  for (let i = 1; i <= 20; i++) {
    const { tiles, drips } = splash(w, deco, i, [0, 1.95, -0.19], [1, 0, 0]);
    assert.ok(tiles.length);
    for (const t of tiles) {
      assert.ok(t.p[2] + t.w * 0.49 <= 0);
      if (t.p[0] === 0) assert.ok(t.p[1] - t.h / 2 >= 1.399);
    }
    const f = form(i);
    for (const [n, d] of f.drips.entries()) {
      if (drips[n]) assert.ok(snap(1.95) + d.top - drips[n] * 1.22 - d.ball >= 1.399);
    }
  }
  assert.deepEqual(splash(w, deco, 0, [0, 2, 0.01], [1, 0, 0], 0.1).tiles, []);
  const fleck = splash(w, deco, 0, [0, 1.3, -1], [1, 0, 0], 0.1).tiles;
  assert.equal(fleck.length, 1);
  assert.equal(fleck[0].p[0], 0.1);
});

test('paint reaches the carved beak on all four bows while balls still stop on the flat hull', () => {
  for (let turn = 0; turn < 4; turn++) {
    const k = new Kit({ name: 'Wreck', w: 48, d: 48 });
    k.zone(0, 2.5, 0, 3, 3);
    k.placed(0, -1.3, 0, turn, () => pieceOf('pirate-wreck').build(k));
    const w = k.done();
    const [x, z] = spin(0, 1, turn);
    const h = segment(w, 18 * x, 1.79, 18 * z, 15 * x, 1.79, 15 * z)!;
    assert.equal(h.dist, 2);
    const { tiles } = splash(w, decoNear(w), 1, [h.x, h.y, h.z], [h.nx, h.ny, h.nz]);
    assert.ok(
      tiles.some(({ p }) => Math.abs(x * p[0] + z * p[2] - 16.188) < 1e-6),
      `turn ${turn}`,
    );
  }
});

test('a panel hides the edge underneath it in either build order, exposed edges still stop paint and slanted trim stays out', () => {
  for (const reverse of [false, true]) {
    for (let turn = 0; turn < 4; turn++) {
      const k = yard();
      k.placed(0, 0, 0, turn, () => {
        k.box(4, 4, 1, '#aaa', 0, 0, 0);
        const rail = () => k.deco(2, 0.18, 0.12, '#945', 0, 2, 0.54);
        const panel = () => k.deco(0.54, 0.48, 0.18, '#73a', 0, 1.76, 0.58);
        if (reverse) {
          panel();
          rail();
        } else {
          rail();
          panel();
        }
        k.deco(0.38, 0.38, 0.26, '#fda', 0, 1.81, 0.6, { rz: Math.PI / 4 });
      });
      const w = k.done();
      const near = decoNear(w);
      const [x, z] = spin(0, 1, turn);
      const fleck = (u: number) => splash(w, near, 0, [0.5 * x + u * z, 2, 0.5 * z - u * x], [x, 0, z], 0.08).tiles;
      const panel = fleck(0);
      assert.equal(panel.length, 1);
      assert.ok(Math.abs(panel[0].p[0] * x + panel[0].p[2] * z - 0.67) < 1e-6);
      assert.deepEqual(fleck(0.25), [], 'straddles the panel edge');
      assert.deepEqual(fleck(0.5), [], 'straddles the uncovered rail edge');
    }
  }
});

test('level surfaces have no drips and neither paint nor flecks stick to water', () => {
  const k = yard();
  k.dig(-3, -3, 0, 3, -1, '#aaa');
  k.water(-3, -3, 0, 3, -0.4);
  k.box(3, 1, 3, '#aaa', 2, 3, 0);
  const w = k.done();
  const deco = decoNear(w);
  for (const [y, sign] of [
    [0, 1],
    [3, -1],
  ]) {
    const { tiles, drips } = splash(w, deco, 13, [2, y, 0], [0, sign, 0]);
    assert.ok(tiles.length);
    assert.deepEqual(drips, [0, 0]);
    for (const t of tiles) assert.equal(t.p[1], y);
  }
  const bank = splash(w, deco, 13, [0, -0.65, 0], [-1, 0, 0]);
  assert.equal(bank.water, -0.4);
  assert.deepEqual(bank.tiles, []);
  for (const y of [-0.4, -1]) {
    for (const fleck of [0, 0.1]) {
      assert.deepEqual(splash(w, deco, 13, [-1, y, 0], [0, 1, 0], fleck).tiles, []);
    }
  }
});

/** Every square a set of tiles covers, as depth and grid position. Throws on any square covered twice. */
function cover(tiles: readonly Tile[], n: number[]) {
  const { ax, u, v } = plane(n);
  const out = new Set<string>();
  for (const t of tiles) {
    const across = Math.round(t.w / CELL);
    const up = Math.round(t.h / CELL);
    for (let i = 0; i < across; i++) {
      for (let j = 0; j < up; j++) {
        const k = [
          t.p[ax].toFixed(4),
          Math.round((t.p[u] - t.w / 2) / CELL + i + 0.5),
          Math.round((t.p[v] - t.h / 2) / CELL + j + 0.5),
        ].join();
        assert.ok(!out.has(k), `${k} covered twice`);
        out.add(k);
      }
    }
  }
  return out;
}

test('a splash is merged into a few rectangles covering exactly its squares, on walls, floors and trim', () => {
  const k = yard();
  k.box(1, 3, 4, '#aaa', -0.5, 0, -2);
  k.deco(0.1, 0.2, 4, '#fff', 0.05, 1.2, -2);
  k.box(3, 1, 3, '#aaa', 2, 3, 0);
  const w = k.done();
  const deco = decoNear(w);
  let before = 0;
  let after = 0;
  const hits: [number[], number[]][] = [
    [
      [0, 1.4, -1],
      [1, 0, 0],
    ],
    [
      [0, 1.95, -0.19],
      [1, 0, 0],
    ],
    [
      [2, 0, 0],
      [0, 1, 0],
    ],
    [
      [2, 3, 0],
      [0, -1, 0],
    ],
    [
      [0.5, 0.8, -1.3],
      [0, 0, 1],
    ],
  ];
  for (const [hit, n] of hits) {
    for (let seed = 1; seed <= 30; seed++) {
      const one = squares(w, deco, seed, hit, n);
      const merged = splash(w, deco, seed, hit, n);
      assert.deepEqual(merged.drips, one.drips);
      assert.deepEqual(merged.tiles, merge(one.tiles, plane(n)));
      for (const t of one.tiles) assert.ok(t.w === CELL && t.h === CELL);
      assert.deepEqual(cover(merged.tiles, n), cover(one.tiles, n));
      before += one.tiles.length;
      after += merged.tiles.length;
    }
  }
  assert.ok(after * 4 < before);
  // Two squares apart, or at different depths, stay apart.
  const face = plane([0, 0, 1]);
  const sq = (x: number, y: number, z = 0): Tile => ({ p: [x * CELL, y * CELL, z], w: CELL, h: CELL });
  assert.equal(merge([sq(0, 0), sq(2, 0)], face).length, 2);
  assert.equal(merge([sq(0, 0), sq(1, 0, 0.1)], face).length, 2);
  assert.deepEqual(merge([sq(0, 0), sq(1, 0), sq(0, 1), sq(1, 1)], face), [
    { p: [CELL / 2, CELL / 2, 0], w: 2 * CELL, h: 2 * CELL },
  ]);
});

test('paint varies a little in shade and hue but stays its team colour', () => {
  const blue = [0.03, 0.2, 0.75];
  const seen = new Set<string>();
  for (let seed = 0; seed < 30; seed++) {
    const c = vary(blue, seed);
    seen.add(c.map(x => x.toFixed(3)).join());
    assert.ok(c[2] > c[1] && c[1] > c[0]);
    assert.ok(c[2] / blue[2] > 0.8 && c[2] / blue[2] < 1.3);
  }
  assert.ok(seen.size > 25);
});

test('paint on your mask is wall-sized pixel splashes that leave you hardly able to see', () => {
  const W = 20;
  const H = 11;
  const fill = maskSplash(7, W, H);
  const count = [0, 0, 0, 0];
  for (const f of fill) count[f]++;
  assert.deepEqual(maskSplash(7, W, H), fill);
  assert.ok(count[0] < W * H * 0.12);
  assert.ok(count[2] > 0 && count[3] > 0);
});
