import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { buildLevel } from './level.ts';
import { fieldFor, inRing, radiusOf, ringFor } from './ring.ts';
import { groundAt, overlaps } from '../../engine/world.ts';

const seeded = (s: number) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('every map has a ring: in its middle half or at an end its level names, on open ground, taking in the whole map, closing at a walk by the end', () => {
  for (let i = 0; i < MAPS.length; i++) {
    const w = worldOf(i);
    const rnd = seeded(i + 1);
    for (let n = 0; n < 20; n++) {
      for (const minutes of [3, 5, 12]) {
        const q = ringFor(w, minutes, rnd);
        const y = groundAt(w, q.x, q.z);
        const name = `${MAPS[i].name} ${minutes}`;
        const named = w.ringEnds?.some(e => e.x === q.x && e.z === q.z);
        if (named)
          assert.ok(
            Math.abs(q.x) < w.w / 2 - G.HALF && Math.abs(q.z) < w.d / 2 - G.HALF,
            `${name}: a named end on the map`,
          );
        else assert.ok(Math.abs(q.x) <= w.w / 4 && Math.abs(q.z) <= w.d / 4, name);
        assert.ok(q.x || q.z, `${name}: found open ground`);
        assert.ok(!overlaps(w, q.x - G.HALF, y + 0.05, q.z - G.HALF, q.x + G.HALF, y + G.TALL, q.z + G.HALF), name);
        for (const [x, z] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          assert.ok(inRing(q, minutes * 60, x * (w.w / 2 - 0.01), z * (w.d / 2 - 0.01)), `${name}: a corner`);
        assert.ok(q.s <= minutes * 60 + 1e-9, name);
        assert.ok(q.s === minutes * 60 || Math.abs(q.r / q.s - G.RING_PACE) < 1e-9, `${name}: at a walk`);
      }
    }
  }
});

test("a level's ring ends reach its world, and half the rings finish at one of them, each as likely", () => {
  const ends = [
    { x: 0, z: -15 },
    { x: 0, z: 15 },
  ];
  const w = buildLevel({ name: 't', w: 40, d: 40, ringEnds: ends, pieces: [{ piece: 'hill-zone', x: 15, z: 15 }] });
  assert.deepEqual(w.ringEnds, ends);
  const rnd = seeded(7);
  const count = [0, 0, 0];
  const n = 4000;
  for (let i = 0; i < n; i++) {
    const q = ringFor(w, 5, rnd);
    const at = ends.findIndex(e => e.x === q.x && e.z === q.z);
    count[at + 1]++;
  }
  for (const [k, share] of [
    [0, 0.5],
    [1, 0.25],
    [2, 0.25],
  ])
    assert.ok(Math.abs(count[k] / n - share) < 0.03, `${count}`);
});

test('a map without ring ends draws its ring as it always has', () => {
  const w = worldOf(0);
  assert.equal(w.ringEnds, undefined);
  assert.deepEqual(ringFor(w, 5, seeded(3)), ringFor({ ...w, ringEnds: [] }, 5, seeded(3)));
});

test('the ring holds still, then closes steadily to nothing', () => {
  const q = { x: 0, z: 0, r: 90, s: 60 };
  assert.equal(radiusOf(q, 300), 90);
  assert.equal(radiusOf(q, 60), 90);
  assert.equal(radiusOf(q, 30), 45);
  assert.equal(radiusOf(q, 0), 0);
  assert.ok(!inRing(q, 0, 0, 0), 'gone, it holds nobody');
});

test('Elimination and Explore open the bases', () => {
  const w = worldOf(0);
  assert.ok(w.bases.length);
  for (const mode of [G.TEAM_BATTLE, G.FREE_FOR_ALL, G.CAPTURE_HILL, G.KING_HILL, G.CAPTURE_FLAG])
    assert.equal(fieldFor(w, mode), w);
  for (const mode of [G.ELIMINATION, G.LAST_STANDING, G.EXPLORE]) {
    assert.deepEqual(fieldFor(w, mode).bases, []);
    assert.equal(fieldFor(w, mode), fieldFor(w, G.ELIMINATION));
  }
});
