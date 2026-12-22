import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { buildLevel, type Level } from '../paintball/level.ts';
import { buildNav, flood, nodeAt } from '../paintball/nav.ts';
import { fits } from '../paintball/physics.ts';
import { isClear, layout, type Crate } from './drops/supply.ts';
import { cleared } from './visitors/grounds.ts';
import { HALF } from '../paintball/rules.ts';
import { groundAt, overlaps, waterAt } from '../paintball/world.ts';

/** The island in the game, or a draft of it: ISLAND names a folder with an island.json and a places.ts. */
const draft = process.env.ISLAND, from = (file: string, live: string) => draft ? pathToFileURL(resolve(draft, file)) : new URL(live, import.meta.url);
const { CLEARINGS, LOOT, PLACES } = await import(from('places.ts', './places.ts').href) as typeof import('./places.ts');

const level = cleared(JSON.parse(readFileSync(from('island.json', './levels/island.json'), 'utf8')) as Level);
const world = buildLevel(level), nav = buildNav(world);
const at = ([x, y, z]: readonly [number, number, number]) => `${x}, ${y}, ${z}`;
/** Whether feet there have a floor under them. */
const floored = (x: number, y: number, z: number) => groundAt(world, x, z) >= y - 0.06 || overlaps(world, x - HALF, y - 0.1, z - HALF, x + HALF, y, z + HALF);
/** Somewhere to stand in the open at a place, as near its middle as there is. */
function ground(x: number, z: number) {
  for (let r = 0; r <= 40; r += 0.5) for (let a = 0; a < Math.PI * 2; a += 0.4) {
    const X = x + r * Math.cos(a), Z = z + r * Math.sin(a), y = groundAt(world, X, Z), q = nodeAt(nav, X, y, Z, 0.75);
    if (q >= 0 && !nav.off[q] && !nav.low[q] && !nav.wet[q] && Math.abs(nav.y[q] - y) < 0.1) return q;
  }
  return -1;
}
const starts = PLACES.map(p => ground(p.x, p.z));
// One place stands for them all, as long as each can be walked to from it and back.
const there = flood(nav, [starts[0]]), back = flood(nav, [starts[0]], { back: true });

test('the island is as big as four Castle Creeks and not too heavy', () => {
  assert.deepEqual([world.w, world.d], [640, 560]);
  assert.equal(world.bases.length + world.stands.length + world.spawns.length, 0, 'nothing on it belongs to a team');
  assert.ok(world.boxes.filter(b => !b.deco).length < 90_000);
});

test('there are sixteen to twenty places, well apart, on the island', () => {
  assert.ok(PLACES.length >= 16 && PLACES.length <= 20);
  assert.equal(new Set(PLACES.map(p => p.name)).size, PLACES.length);
  for (const [i, p] of PLACES.entries()) {
    assert.ok(Math.abs(p.x) < world.w / 2 && Math.abs(p.z) < world.d / 2, p.name);
    for (const q of PLACES.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 60, `${p.name} is next to ${q.name}`);
  }
});

test('anyone can walk from each place to every other', () => {
  for (const [i, p] of PLACES.entries()) {
    assert.ok(starts[i] >= 0, `${p.name} has nowhere to stand`);
    assert.ok(there[starts[i]] && back[starts[i]], `${p.name} is cut off`);
  }
});

test('all loot lies on a dry floor with room to stand, and can be walked to and away from', () => {
  assert.ok(LOOT.length >= 240 && LOOT.length <= 320, `${LOOT.length} spots`);
  for (const l of LOOT) {
    const [x, y, z] = l, q = nodeAt(nav, x, y, z, 0.75);
    assert.ok(fits(world, x, y + 0.01, z), `no room at ${at(l)}`);
    assert.ok(floored(x, y, z), `no floor at ${at(l)}`);
    assert.equal(waterAt(world, x, y, z), undefined, `under water at ${at(l)}`);
    assert.ok(q >= 0 && Math.abs(nav.y[q] - y) < 0.3, `nowhere to stand at ${at(l)}`);
    assert.ok(there[q], `no way to ${at(l)}`);
    assert.ok(back[q], `no way back from ${at(l)}`);
  }
});

test('supply drops land on level ground under open sky that can be walked to and away from', () => {
  assert.ok(CLEARINGS.length >= 90);
  for (const l of CLEARINGS) {
    const p: Crate['p'] = [...l];
    assert.ok(isClear(world, p), `no room, or something over ${at(l)}`);
    for (const [x, y, z] of [p, ...layout(p)]) {
      const q = nodeAt(nav, x, y, z, 0.75);
      assert.equal(waterAt(world, x, y + 0.05, z), undefined, `under water at ${at(l)}`);
      assert.ok(q >= 0 && there[q] && back[q], `no way to ${at(l)} or back`);
    }
  }
});

test('most of the loot is at the places, and every place has some', () => {
  const near = (p: (typeof PLACES)[number]) => LOOT.filter(([x, , z]) => Math.hypot(x - p.x, z - p.z) <= p.r).length;
  for (const p of PLACES) assert.ok(near(p) >= 8, `${p.name} has ${near(p)}`);
  const all = PLACES.reduce((n, p) => n + near(p), 0) / LOOT.length;
  assert.ok(all > 0.6 && all < 0.8, `${Math.round(all * 100)}%`);
});

test('solo spawns are dry, clear and joined up', () => {
  assert.ok(world.scattered.length >= 60 && world.scattered.length <= 120, `${world.scattered.length} spawns`);
  for (const s of world.scattered) {
    const q = nodeAt(nav, s.x, s.y, s.z, 0.75);
    assert.ok(fits(world, s.x, s.y + 0.01, s.z) && waterAt(world, s.x, s.y, s.z) === undefined, `spawn at ${s.x}, ${s.z}`);
    assert.ok(q >= 0 && there[q] && back[q], `spawn at ${s.x}, ${s.z} is cut off`);
  }
});
