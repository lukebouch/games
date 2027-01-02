import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { bake, type Baked } from '../../../engine/bake.ts';
import { buildLevel } from '../level.ts';
import { type Level } from '../../../engine/level.ts';
import { buildNav, flood, guideOf, nodeAt, pathSteps, type Guide } from '../../../engine/nav.ts';
import { fits } from '../../../engine/body.ts';
import { Kit } from '../../../engine/kit.ts';
import { groundAt, indexWorld, waterAt } from '../../../engine/world.ts';
import { island } from '../island.ts';
import { LOOT, PLACES } from '../places.ts';
import type { Jumper } from '../jumper.ts';
import { Splashdown } from '../match.ts';
import type { Host } from '../parts.ts';
import { SOLO, defaults } from '../rules.ts';
import { DAYS as SKIES } from '../skies/days.ts';
import { dress } from '../skies/dress.ts';
import { NONE } from '../twists/days.ts';
import { GROUNDS, LOOSE, WIDE, cleared } from './grounds.ts';
import { over } from './over.ts';
import { LOW, visitors } from './server.ts';
import { moved } from './show.ts';
import { EACH, deal, findsOf, parties, placed, plot, standing, suits, withTown } from './town.ts';
import { VISITORS } from './visitors.ts';

const seeded = (n: number) => () => {
  n = (n + 0x6d2b79f5) | 0;
  let t = Math.imul(n ^ (n >>> 15), 1 | n);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const HALF = WIDE / 2;
const level = JSON.parse(readFileSync(new URL('../levels/island.json', import.meta.url), 'utf8')) as Level;
const finish = <T>(g: Generator<unknown, T>) => {
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
};

test('a world with more on it is the same as one built with it all, and leaves the one under it alone', () => {
  const k = new Kit({ name: 'yard', w: 40, d: 30 });
  k.zone(0, 0, 4, 4, 1);
  k.house(-8, 0, 8, 6);
  k.crate(6, 3);
  const w = k.done();
  const had = structuredClone(w.grid);
  const more = standing(VISITORS[0], 1, 4, 2, -3);
  const o = over(w, more);
  const all = indexWorld({
    ...w,
    boxes: [...w.boxes, ...more.boxes],
    ladders: [...w.ladders, ...more.ladders],
    flags: [...w.flags, ...more.flags],
    lamps: [...w.lamps, ...more.lamps],
  });
  assert.deepEqual(o.grid, all.grid);
  assert.deepEqual(o.ladders, all.ladders);
  assert.deepEqual(w.grid, had);
});

test('every match has one or two, each by itself, a good way apart', () => {
  const who = new Set<number>();
  const where = new Set<number>();
  const sizes = new Set<number>();
  for (let seed = 1; seed <= 600; seed++) {
    const town = deal(seeded(seed));
    const all = parties(town);
    assert.ok(
      all.length === town.length / EACH && all.length >= 1 && all.length <= 2,
      `seed ${seed} has ${all.length}`,
    );
    sizes.add(all.length);
    if (all.length > 1) {
      const [a, b] = all;
      assert.notEqual(a.visitor, b.visitor);
      assert.ok(Math.hypot(a.ground.x - b.ground.x, a.ground.z - b.ground.z) > 100);
    }
    for (let i = 0; i < town.length; i += EACH) {
      who.add(town[i]);
      where.add(town[i + 1]);
    }
    for (const p of all) {
      if (p.visitor.on) assert.equal(p.visitor.on, p.ground.bare ? 'sand' : 'grass');
    }
  }
  assert.equal(sizes.size, 2);
  assert.equal(who.size, VISITORS.length);
  assert.equal(where.size, GROUNDS.length);
});

test('nothing of theirs is ever off the ground cleared for them, whichever way they face', () => {
  for (const v of VISITORS) {
    for (let turn = 0; turn < 4; turn++) {
      for (const b of standing(v, turn, 0, 0, 0).boxes) {
        if (b.deco) continue;
        assert.ok(
          b.x0 > -HALF - 0.01 && b.x1 < HALF + 0.01 && b.z0 > -HALF - 0.01 && b.z1 < HALF + 0.01,
          `${v.id}: ${b.c} at ${b.x0}, ${b.y0}, ${b.z0} to ${b.x1}, ${b.y1}, ${b.z1}`,
        );
        assert.ok(b.y0 >= 0, `${v.id} goes under the ground`);
      }
    }
  }
});

test('no show ground is on a road or a path, by a door, in water, or where anything lies', () => {
  const raw = buildLevel(level);
  const w = island();
  const W = raw.w;
  const D = raw.d;
  const paths = new Set(
    Object.entries(level.undergrowth ?? {})
      .filter(([, v]) => ['path', 'pads', 'stones'].includes(v))
      .map(([c]) => c),
  );
  assert.ok(paths.size, 'the island has paths');
  // Whatever stands on the island once what is loose has been cleared off it.
  const firm = buildLevel({ ...level, pieces: level.pieces.filter(p => !LOOSE.has(p.piece)) });
  for (const g of GROUNDS) {
    for (let z = g.z - HALF; z < g.z + HALF; z++) {
      for (let x = g.x - HALF; x < g.x + HALF; x++) {
        const c = (z + D / 2) * W + x + W / 2;
        assert.equal(w.terrain.h[c], g.y, `${g.name} is not level at ${x}, ${z}`);
        assert.ok(!paths.has(raw.terrain.cap[c]), `${g.name} has a path over it at ${x}, ${z}`);
        assert.equal(waterAt(w, x + 0.5, g.y, z + 0.5), undefined, `${g.name} is under water at ${x}, ${z}`);
        for (let j = w.grid.start[c]; j < w.grid.start[c + 1]; j++)
          assert.ok(w.boxes[w.grid.ids[j]].y0 > g.y + 14, `${g.name} has something on it at ${x}, ${z}`);
      }
    }
    // The land is eased up or down round it, but never where there is a path or anything built.
    const r = HALF + Math.max(...g.rim);
    for (let z = g.z - r; z < g.z + r; z++) {
      for (let x = g.x - r; x < g.x + r; x++) {
        const c = (z + D / 2) * W + x + W / 2;
        if (raw.terrain.h[c] === w.terrain.h[c]) continue;
        assert.ok(!paths.has(raw.terrain.cap[c]), `${g.name} moves a path at ${x}, ${z}`);
        // What only touches its edge isn't on it.
        for (let j = firm.grid.start[c]; j < firm.grid.start[c + 1]; j++) {
          const b = firm.boxes[firm.grid.ids[j]];
          assert.ok(
            b.x1 <= x || b.z1 <= z || b.x0 >= x + 1 || b.z0 >= z + 1 || b.y0 > raw.terrain.h[c] + 14,
            `${g.name} moves the ground under something at ${x}, ${z}`,
          );
        }
      }
    }
    const on = ([x, , z]: readonly [number, number, number], m = 0) =>
      Math.abs(x - g.x) < HALF + m && Math.abs(z - g.z) < HALF + m;
    for (const l of LOOT) assert.ok(!on(l, 1), `${g.name} is over the find at ${l}`);
    for (const p of PLACES) assert.ok(!on([p.x, 0, p.z]), `${g.name} is on ${p.name}`);
  }
  assert.deepEqual(
    cleared(level).pieces.length,
    level.pieces.length - new Set(GROUNDS.flatMap(g => g.cleared.map(p => p.join()))).size,
  );
});

/** Those of node i are to[first[i]] to to[first[i + 1] - 1]. */
type Edges = { first: Int32Array; to: Int32Array };
/** All of the nav's edges, written out as there is a lot to follow. */
function edgesOut(n: Guide['nav']): Edges {
  const first = new Int32Array(n.count + 1);
  for (let i = 0; i < n.count; i++) first[i + 1] = first[i] + n.end(i) - n.first(i);
  const to = new Int32Array(first[n.count]);
  for (let i = 0, at = 0; i < n.count; i++) {
    const c = n.columnOf(i);
    for (let e = n.first(i); e < n.end(i); e++) to[at++] = n.to(c, e);
  }
  return { first, to };
}
/** The same the other way about: those into each node. */
function edgesInto(out: Edges): Edges {
  const len = out.first.length - 1;
  const first = new Int32Array(len + 1);
  const from = new Int32Array(out.to.length);
  for (const t of out.to) first[t + 1]++;
  for (let i = 0; i < len; i++) first[i + 1] += first[i];
  const put = first.slice();
  for (let i = 0; i < len; i++) {
    for (let e = out.first[i]; e < out.first[i + 1]; e++) from[put[out.to[e]]++] = i;
  }
  return { first, to: from };
}
/** Marks in `seen` all that can be got to from `start` along edges, going through nothing already marked. */
function spread({ first, to }: Edges, start: number, seen: Uint8Array, stack: Int32Array) {
  let sp = 0;
  seen[(stack[sp++] = start)] = 1;
  while (sp) {
    const i = stack[--sp];
    for (let e = first[i]; e < first[i + 1]; e++) {
      const t = to[e];
      if (seen[t]) continue;
      seen[t] = 1;
      stack[sp++] = t;
    }
  }
}

test('nobody is cut off from anywhere outside, or kept off a ladder or out of a door, whoever sets up', () => {
  const w = island();
  const firm = buildLevel({ ...level, pieces: level.pieces.filter(p => !LOOSE.has(p.piece)) });
  let g: Guide | null = null;
  while (!(g = guideOf(w, 1000)));
  const { nav: n, good } = g;
  const len = n.count;
  const on = (l: { x: number; z: number }, x: number, z: number, m: number) =>
    Math.abs(x - l.x) < HALF + m && Math.abs(z - l.z) < HALF + m;
  const out = edgesOut(n);
  const back = edgesInto(out);
  const farm = PLACES.find(p => p.name === 'Harvest Farm')!;
  const start = nodeAt(n, farm.x, groundAt(w, farm.x, farm.z), farm.z, 12, good);
  const stack = new Int32Array(len);
  assert.ok(start >= 0);
  /** Whether everywhere outside a ground can be got to and back from without going through what is shut. */
  const joined = (l: { x: number; z: number }, shut: Uint8Array) =>
    [out, back].every(edges => {
      const seen = shut.slice();
      spread(edges, start, seen, stack);
      for (let i = 0; i < len; i++) {
        if (good[i] && !seen[i] && !on(l, n.x(i), n.z(i), 0)) return false;
      }
      return true;
    });
  // As if it were full to its edges, which is more than anyone brings. Where that is too much, each of those who may
  // come is tried there instead, facing each way.
  let tried = 0;
  for (const [i, l] of GROUNDS.entries()) {
    const full = new Uint8Array(len);
    for (let q = 0; q < len; q++) {
      if (on(l, n.x(q), n.z(q), 0.3) && n.y(q) > l.y - 2) full[q] = 1;
    }
    if (joined(l, full)) continue;
    tried++;
    for (const [k, v] of VISITORS.entries()) {
      if (!suits(v, l)) continue;
      for (let turn = 0; turn < 4; turn++)
        assert.ok(
          joined(l, guideOf(withTown(w, [k, i, turn]), 1000)!.nav.shut!),
          `${v.id} at ${l.name}, turned ${turn}, cuts something off`,
        );
    }
  }
  assert.ok(tried < GROUNDS.length / 2, `${tried} grounds are hemmed in`);
  for (const l of GROUNDS) {
    for (const b of w.ladders)
      assert.ok(
        b.x0 > l.x + HALF + 1 || b.x1 < l.x - HALF - 1 || b.z0 > l.z + HALF + 1 || b.z1 < l.z - HALF - 1,
        `${l.name} is against a ladder at ${b.x0}, ${b.z0}`,
      );
    for (const b of firm.boxes)
      assert.ok(
        b.y0 > l.y + 14 ||
          b.x0 > l.x + HALF + 0.9 ||
          b.x1 < l.x - HALF - 0.9 ||
          b.z0 > l.z + HALF + 0.9 ||
          b.z1 < l.z - HALF - 0.9,
        `${l.name} is against something at ${b.x0}, ${b.z0}`,
      );
  }
});

test('people can get to all there is to find at each, and off again from wherever they climb', () => {
  for (const v of VISITORS) {
    // As if there were a cliff all round, since one side or another of a show ground may have a bank.
    const w = plot(island(), v, 0, '#86c353');
    const { h } = w.terrain;
    const N = w.w;
    for (let c = 0; c < h.length; c++) {
      if (Math.max(Math.abs((c % N) + 0.5 - N / 2), Math.abs(Math.floor(c / N) + 0.5 - N / 2)) > HALF) h[c] = 4;
    }
    const nav = buildNav(w);
    const size = (q: number) => (q < 0 || nav.y(q) > 0.5 ? 0 : flood(nav, [q]).reduce((a, b) => a + b, 0));
    const [edge] = Array.from({ length: 11 }, (_, i) => nodeAt(nav, i * 2 - 10, 0, HALF - 0.5, 0.75)).sort(
      (a, b) => size(b) - size(a),
    );
    const there = flood(nav, [edge]);
    const back = flood(nav, [edge], { back: true });
    assert.ok(v.finds.length >= 2 && v.finds.length <= 4, `${v.id} has ${v.finds.length} finds`);
    for (const [x, y, z] of v.finds) {
      const q = nodeAt(nav, x, y, z, 0.75);
      const at = `${v.id} ${x.toFixed(1)}, ${y}, ${z.toFixed(1)}`;
      assert.ok(fits(w, x, y + 0.02, z), `no room at ${at}`);
      assert.ok(y < 0.1 || !fits(w, x, y - 0.15, z), `no floor at ${at}`);
      assert.ok(q >= 0 && Math.abs(nav.y(q) - y) < 0.4 && there[q] && back[q], `no way to ${at} and back`);
    }
    assert.ok(
      v.finds.some(f => f[1] > 1.4),
      `${v.id} has nothing up high`,
    );
    for (let q = 0; q < nav.count; q++)
      assert.ok(!there[q] || back[q], `${v.id} has no way off from ${nav.x(q)}, ${nav.y(q).toFixed(2)}, ${nav.z(q)}`);
  }
});

test('robots go round and between, and fetch what lies on the ground', () => {
  const w = island();
  const had = w.grid.ids.length;
  while (!guideOf(w, 1000));
  for (const [i, v] of VISITORS.entries()) {
    for (const [n, g] of GROUNDS.entries()) {
      if (!suits(v, g)) continue;
      const town = [i, n, (i + n) % 4];
      const here = withTown(w, town);
      const { nav, good } = guideOf(here, 0)!;
      const [p] = parties(town);
      const name = `${v.id} at ${g.name}`;
      const walk = (a: number, b: number) => finish(pathSteps(nav, a, b));
      // From the open just outside it, on whichever sides can be got to at all.
      const sides = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]
        .map(([a, b]) => nodeAt(nav, g.x + a * (HALF - 0.6), g.y, g.z + b * (HALF - 0.6), 2, good))
        .filter(q => q >= 0);
      assert.ok(sides.length > 1, name);
      for (const q of sides.slice(1)) {
        const way = walk(sides[0], q);
        assert.ok(way, `${name}: no way across`);
        for (const s of way)
          assert.ok(
            s.low || s.ladder || fits(here, s.x, s.y + 0.02, s.z),
            `${name}: through something at ${s.x}, ${s.z}`,
          );
      }
      for (const { at } of findsOf(p)) {
        if (at[1] < g.y + LOW) {
          const q = nodeAt(nav, ...at, 0.75, good);
          assert.ok(q >= 0 && walk(sides[0], q), `${name}: robots can't fetch what is at ${at}`);
        }
      }
    }
  }
  assert.equal(w.grid.ids.length, had);
});

test('a robot that comes down on top of something gets off it by itself', () => {
  const ctx = {
    settings: { ...defaults(), fill: 1, party: SOLO, twist: NONE },
    players: () => [{ id: 1, name: 'P', color: 0, connected: true }],
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  while (!guideOf(island(), 1000));
  for (const town of [
    [0, 0, 0],
    [3, 5, 1],
    [5, 1, 2],
  ]) {
    const m = new Splashdown(ctx, seeded(9), undefined, town);
    const [p] = parties(town);
    const g = p.ground;
    const robot = m.players.find(q => q.id !== 1)!;
    const b = robot.body as Jumper;
    while (!m.phase.is('play')) m.tick();
    const [x, y, z] = findsOf(p)
      .map(f => f.at)
      .reduce((a, c) => (c[1] > a[1] ? c : a));
    delete b.aboard;
    delete b.air;
    Object.assign(b, { x, y: y + 0.05, z, vx: 0, vy: 0, vz: 0, ground: true });
    const on = () =>
      robot.alive && Math.abs(b.x - g.x) < HALF - 0.4 && Math.abs(b.z - g.z) < HALF - 0.4 && b.y > g.y + LOW;
    assert.ok(on(), p.visitor.id);
    let t = 0;
    while (on() && t < 60 * 60) {
      m.tick();
      t++;
    }
    assert.ok(!on(), `${p.visitor.id}: still at ${b.x - g.x}, ${b.y - g.y}, ${b.z - g.z}`);
  }
});

test('a robot that has come down inside something finds the door', () => {
  const ctx = {
    settings: { ...defaults(), fill: 3, party: SOLO, twist: NONE },
    players: () => [{ id: 1, name: 'P', color: 0, connected: true }],
    music: { cue: () => ({ start: 0, seed: 1 }), now: () => 0 },
  } as never;
  while (!guideOf(island(), 1000));
  // A circus wagon, a film star's trailer, and the saucer's cabin, by where in them, before they are turned.
  for (const [id, spots] of [
    [
      'circus',
      [
        [8.8, 1.1, -3.4],
        [8.2, 1.1, -5.6],
        [9.3, 1.1, -5],
      ],
    ],
    [
      'film',
      [
        [8.9, 0.45, -4.3],
        [9, 0.45, -1],
        [8.4, 0.45, -5.4],
      ],
    ],
    [
      'saucer',
      [
        [-2.1, 2.6, -2.2],
        [-3.6, 2.6, -2.4],
        [-1, 2.6, -1.6],
      ],
    ],
  ] as const) {
    const n = VISITORS.findIndex(v => v.id === id);
    const town = [n, 5, 0];
    const m = new Splashdown(ctx, seeded(9), undefined, town);
    const [p] = parties(town);
    const g = p.ground;
    const robots = m.players.filter(q => q.id !== 1).slice(0, 9);
    while (!m.phase.is('play')) m.tick();
    robots.forEach((q, i) => {
      const b = q.body as Jumper;
      const [x, y, z] = placed(p, spots[i % 3]);
      delete b.aboard;
      delete b.air;
      Object.assign(b, { x, y: y + 0.05, z, vx: 0, vy: 0, vz: 0, ground: true });
      assert.ok(fits(m.world, x, y + 0.05, z), `${id} has no room at ${spots[i % 3]}`);
    });
    const out = new Set<number>();
    for (let t = 0; t < 40 * 60 && out.size < robots.length; t++) {
      m.phase.left = Math.max(m.phase.left, 9000);
      for (const q of robots) q.shield = 600;
      m.tick();
      for (const q of robots) {
        if (q.body.y < g.y + LOW || Math.hypot(q.body.x - g.x, q.body.z - g.z) > WIDE) out.add(q.id);
      }
    }
    assert.equal(
      out.size,
      robots.length,
      `${id}: ${robots.filter(q => !out.has(q.id)).map(q => [q.body.x - g.x, q.body.y - g.y, q.body.z - g.z].map(v => v.toFixed(1)))}`,
    );
  }
});

test('snow lies evenly on a mown show ground, with nothing growing in it', () => {
  const w = island();
  const d = dress(
    w,
    SKIES.find(s => s.name === 'Fresh powder')!,
  );
  const W = w.w;
  for (const g of GROUNDS) {
    if (g.bare) continue;
    for (let z = g.z - HALF; z < g.z + HALF; z++) {
      for (let x = g.x - HALF; x < g.x + HALF; x++) {
        const c = d.terrain.cap[(z + w.d / 2) * W + x + W / 2];
        assert.ok(parseInt(c.slice(1, 3), 16) > 220 && !d.undergrowth![c], `${g.name} is ${c} at ${x}, ${z}`);
      }
    }
  }
});

test('none of the ground they are lit on is drawn over the island’s own', () => {
  const v = VISITORS.find(v => v.id === 'fair')!;
  const { pos, idx } = finish(bake(plot(island(), v, 0, '#86c353'), true));
  const lying = (b: { pos: ArrayLike<number>; idx: ArrayLike<number> }, y: number) => {
    let n = 0;
    for (let i = 0; i < b.idx.length; i += 3) {
      if ([0, 1, 2].every(k => Math.abs(b.pos[b.idx[i + k] * 3 + 1] - y) < 1e-3)) n++;
    }
    return n;
  };
  assert.ok(lying({ pos, idx }, 0) > 0, 'there is some to take out');
  const put = moved({ pos, idx } as unknown as Baked, 10, 5, -20);
  assert.equal(lying(put, 5), 0);
  assert.ok(put.idx.length > 9000);
});

test('what is painted answers, for a while at the most once, and everything to find is put out once', () => {
  const laid: number[][] = [];
  const host = { ticks: 100, rnd: seeded(3), lay: (_: string, at: number[]) => laid.push(at) };
  const town = [0, 1, 2];
  const part = visitors(host as unknown as Host, town);
  const [p] = parties(town);
  const [bell] = p.visitor.answers!;
  part.tick!();
  part.tick!();
  assert.deepEqual(
    laid,
    findsOf(p).map(f => f.at),
  );
  part.painted!(1, [p.ground.x, p.ground.y + 40, p.ground.z], [0, 1, 0]);
  assert.deepEqual(part.view().rung, []);
  part.painted!(1, placed(p, bell.at), [0, 1, 0]);
  assert.deepEqual(part.view().rung, [0, 100]);
  host.ticks = 105;
  part.painted!(1, placed(p, bell.at), [0, 1, 0]);
  assert.deepEqual(part.view().rung, [0, 100]);
  host.ticks = 200;
  part.painted!(1, placed(p, bell.at), [0, 1, 0]);
  assert.deepEqual(part.view().rung, [0, 200]);
  assert.ok(groundAt(island(), p.ground.x, p.ground.z) === p.ground.y);
});
