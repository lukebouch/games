import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kit } from '../../../engine/kit.ts';
import type { Surroundings } from '../../../engine/surroundings.ts';
import level from '../levels/island.json' with { type: 'json' };
import { groundAt, indexWorld, waterAt, type World } from '../../../engine/world.ts';
import { HOMES } from './homes.ts';
import { pieceOf } from './index.ts';

const SEA = -0.6;
const COAST = level.surroundings as unknown as Surroundings;
/** A sea 12 m deep with pieces on its bed, and land `land` metres high to the north of z = `shore` if that is given. */
function sea(
  pieces: { p: string; x?: number; z?: number; set?: Record<string, unknown> }[],
  shore?: number,
  land = 6,
): World {
  const k = new Kit({
    name: 'Sea',
    w: 120,
    d: 120,
    deep: true,
    ground: ['#eeeeee', '#dddddd'],
    land: { ...COAST, water: SEA },
  });
  k.form(0, () => land);
  k.placed(0, 0, 0, 0, () => k.dig(-60, shore ?? -60, 60, 60, () => -12, '#f0d9a0'));
  k.zone(50, -12, 50, 4, 4);
  k.water(-60, shore ?? -60, 60, 60, SEA);
  for (const q of [...pieces].sort((a, b) => pieceOf(a.p).phase - pieceOf(b.p).phase))
    k.placed(q.x ?? 0, -12, q.z ?? 0, 0, () => pieceOf(q.p).build(k, q.set));
  return indexWorld(k.done());
}
/** Whether a swimmer, about as wide and as tall as a person, fits at a point. */
const clear = (w: World, x: number, y: number, z: number) =>
  !w.boxes.some(
    b =>
      !b.deco &&
      x > b.x0 - 0.35 &&
      x < b.x1 + 0.35 &&
      z > b.z0 - 0.35 &&
      z < b.z1 + 0.35 &&
      b.y0 < y + 1.7 &&
      b.y1 > y + 0.05,
  );

test('every seed of a coral garden leaves a way in from each side and stands under the surface', () => {
  for (const look of ['bright', 'pale', 'deep']) {
    for (let seed = 0; seed < 8; seed++) {
      const w = sea([{ p: 'coral-garden', set: { r: 10, look, seed } }]);
      const seen = new Set(['0,-14']);
      const todo = [[0, -14]];
      for (const [x, z] of todo) {
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const X = x + a;
          const Z = z + b;
          if (Math.abs(X) > 14 || Math.abs(Z) > 14 || seen.has(`${X},${Z}`) || !clear(w, X, -11.9, Z)) continue;
          seen.add(`${X},${Z}`);
          todo.push([X, Z]);
        }
      }
      // By the bed alone, and well into the middle.
      for (const q of ['0,14', '14,0', '-14,0']) assert.ok(seen.has(q), `${look} ${seed} to ${q}`);
      assert.ok(
        todo.some(([x, z]) => Math.hypot(x, z) < 4),
        `${look} ${seed} has no way to its middle`,
      );
      assert.ok(Math.max(...w.boxes.filter(b => Math.hypot(b.x0, b.z0) < 14).map(b => b.y1)) < -4.5);
    }
  }
});

test('a sea arch can be swum through at every size', () => {
  for (const [w, h] of [
    [6, 3],
    [12, 7],
    [24, 11],
  ]) {
    for (let seed = 0; seed < 5; seed++) {
      const s = sea([{ p: 'sea-arch', set: { w, h, seed } }]);
      for (let z = -8; z <= 8; z += 0.5) assert.ok(clear(s, 0, -11.9, z), `${w} by ${h}, seed ${seed}, at ${z}`);
    }
  }
});

test('the stones of a sea arch touch all the way from one foot to the other', () => {
  for (const [w, h] of [
    [6, 3],
    [6, 11],
    [14, 9],
    [19, 7],
    [24, 11],
  ]) {
    const k = new Kit({ name: 'Arch', w: 40, d: 40 });
    k.placed(0, 0, 0, 0, () => pieceOf('sea-arch').build(k, { w, h }));
    const stones = k.boxes.filter(b => !b.deco && !b.hide);
    const connected = new Set(stones.filter(b => b.y0 <= 0 && b.x1 < 0));
    for (const a of connected)
      for (const b of stones)
        if (a.x1 >= b.x0 && b.x1 >= a.x0 && a.y1 >= b.y0 && b.y1 >= a.y0 && a.z1 >= b.z0 && b.z1 >= a.z0)
          connected.add(b);
    assert.ok(
      [...connected].some(b => b.y0 <= 0 && b.x0 > 0),
      `${w} by ${h}`,
    );
  }
});

test("a whale's skull is open from its mouth to its ribs, which can be swum between", () => {
  for (const l of [14, 20, 30]) {
    const w = sea([{ p: 'whale-fall', set: { l } }]);
    for (let x = -l * 0.2; x < l / 2 + 1; x += 0.25) assert.ok(clear(w, x, -11.9, 0), `${l} m at ${x}`);
    // Out by one side.
    assert.ok(
      Array.from({ length: 60 }, (_, i) => -l * 0.2 + i * l * 0.005).some(x =>
        Array.from({ length: 24 }, (_, i) => i * l * 0.012).every(z => clear(w, x, -11.9, z)),
      ),
      `${l} m has no gap between its ribs`,
    );
  }
});

test('kelp hides who is in it and stops nobody', () => {
  const w = sea([{ p: 'kelp-forest' }]);
  const veils = w.boxes.filter(b => b.veil);
  assert.ok(veils.length > 30);
  assert.ok(veils.every(b => b.deco && b.y1 - b.y0 > 4));
  assert.ok(w.boxes.filter(b => !b.deco).length < 6);
});

test('the air of the sea vents comes up clear of the chimneys, and each chimney is known to smoke', () => {
  const w = sea([{ p: 'sea-vents' }]);
  const [v] = w.marks!.filter(m => m.kind === 'vent');
  assert.deepEqual([v.x, v.y, v.z], [2, -12, 0]);
  for (let y = -11.9; y < -2; y++) assert.ok(clear(w, v.x, y, v.z));
  assert.equal(w.boxes.filter(b => b.hide && b.c === HOMES.smoke).length, 4);
});

test('a sea cave is full of water from mouth to mouth, but for a chamber with air over it and a beach to climb out by', () => {
  // Two mouths in the shore at z = -10, and a chamber 25 m in.
  const keys = [
    [-15, 0.5, -10, 6, 4.5],
    [-12, 1, -24, 6, 4.5],
    [-4, 2, -34, 11, 5, 1],
    [4, 2, -34, 11, 5, 1],
    [12, 1, -24, 6, 4.5],
    [15, 0.5, -10, 6, 4.5],
  ];
  const w = sea([{ p: 'sea-cave', set: { keys, sea: 11.4 } }], -10);
  const under = (x: number, y: number, z: number) => waterAt(w, x, y, z) !== undefined;
  for (let i = 1; i < keys.length; i++) {
    for (let t = 0; t <= 1; t += 0.1) {
      const [x, y, z] = keys[i].slice(0, 3).map((a, n) => keys[i - 1][n] + (a - keys[i - 1][n]) * t);
      assert.ok(under(x, y - 11, z), `dry at ${x}, ${z}`);
      assert.ok(groundAt(w, x, z) < y - 11, `shallow at ${x}, ${z}`);
      assert.ok(clear(w, x, y - 11.4, z), `shut at ${x}, ${z}`);
    }
  }
  // Over the pool there is room for a head, under a roof, and beside it dry sand to walk up on in steps.
  assert.ok(!under(0, SEA + 0.3, -34));
  assert.ok(
    w.boxes.some(
      b => !b.deco && b.y0 > SEA + 1.8 && b.y0 < 6 && 0.5 > b.x0 && 0.5 < b.x1 && -33.5 > b.z0 && -33.5 < b.z1,
    ),
  );
  const beach = Array.from({ length: 14 }, (_, i) => groundAt(w, 0.5, -40.5 + i));
  const side = beach[2] > beach[10] ? beach : beach.toReversed();
  const dry = side.filter(y => y > SEA && y < 2);
  assert.ok(dry.length >= 2, side.join());
  const sand = side.filter(y => y > SEA - 1.3 && y < 2);
  assert.ok(sand.length > dry.length && sand.every((y, i) => !i || Math.abs(y - sand[i - 1]) <= 0.5), side.join());
  // And nothing floods the land beside it.
  assert.ok(!under(0, 5.9, -20));
});

test('a chamber keeps its roof under land with only just room for one', () => {
  const keys = [
    [-15, 0.5, -10, 6, 4.5],
    [-4, 2, -34, 11, 5, 1],
    [4, 2, -34, 11, 5, 1],
    [15, 0.5, -10, 6, 4.5],
  ];
  for (const land of [3, 3.5, 4, 4.5]) {
    const w = sea([{ p: 'sea-cave', set: { keys, sea: 11.4 } }], -10, land);
    for (let x = -3.5; x < 4; x++)
      assert.ok(
        w.boxes.some(b => !b.deco && b.y0 > SEA + 1.8 && x > b.x0 && x < b.x1 && -34.5 > b.z0 && -34.5 < b.z1),
        `open at ${x} under ${land} m`,
      );
  }
});
