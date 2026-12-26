import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../../engine/kit.ts';
import { pieceOf } from './index.ts';

const build = (id: string, set: Record<string, unknown> = {}) => {
  const k = new Kit({ name: id, w: 100, d: 100 });
  pieceOf(id).build(k, set);
  return k;
};
const solids = (k: Kit) =>
  k.boxes
    .filter(b => !b.deco)
    .map(b => [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, !!b.off, !!b.see].join())
    .sort();

test('a cow is the same cover however she stands and whatever her coat', () => {
  const one = solids(build('cow'));
  for (const coat of ['brown', 'spotted', 'grey']) {
    for (const pose of ['grazing', 'standing', 'lying']) {
      for (const crown of [true, false])
        assert.deepEqual(solids(build('cow', { coat, pose, crown })), one, `${coat} ${pose}`);
    }
  }
});

test('a snow bank can be walked up from the south, a step at a time, to its top', () => {
  for (const [w, d, h] of [
    [2, 2, 3],
    [6, 4, 1.5],
    [16, 12, 3],
    [3, 2.6, 2.5],
    [10, 5, 0.5],
  ]) {
    for (let seed = 0; seed < 20; seed++) {
      const all = build('snow-bank', { w, d, h, seed }).boxes;
      const tops = all.filter(b => !b.deco);
      const high = Math.max(...tops.map(b => b.y1));
      const at = (x: number, z: number) =>
        Math.max(0, ...tops.filter(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1).map(b => b.y1));
      const climbs = (x: number) => {
        let y = 0;
        for (let z = d / 2 + 0.5; z > -d / 2; z -= 0.05) {
          const t = at(x, z);
          if (t - y > 0.5 + 1e-9) return false;
          y = t;
          if (y >= high) return true;
        }
        return false;
      };
      let ok = false;
      for (let x = -w / 2; x <= w / 2 && !ok; x += 0.1) ok = climbs(x);
      assert.ok(ok, `w ${w} d ${d} h ${h} seed ${seed}`);
      for (const b of all) assert.ok(b.x1 > b.x0 && b.y1 > b.y0 && b.z1 > b.z0, `seed ${seed} turns a box inside out`);
    }
  }
});

test('meadows, scree and snow patches tint the ground and stop nobody, with few boxes', () => {
  for (const id of ['flower-meadow', 'scree', 'snow-patch']) {
    for (const [w, d] of [
      [4, 4],
      [40, 40],
      [13, 7],
    ]) {
      for (const seed of [0, 5, 99]) {
        const k = build(id, { w, d, seed });
        assert.equal(solids(k).length, 0, id);
        if (id === 'flower-meadow')
          assert.ok(k.boxes.length <= (w * d) / 6, `${w} by ${d} meadow has ${k.boxes.length} boxes`);
      }
    }
  }
});

test('only the post of a trail sign is solid', () => {
  for (const a of ['none', 'SCHIESSPLATZ']) {
    for (const c of ['none', 'ALP']) assert.equal(solids(build('trail-sign', { a, c })).length, 1);
  }
});

test("a boulder's look changes only its colours", () => {
  const one = solids(build('boulder'));
  for (const look of ['granite', 'mossy']) assert.deepEqual(solids(build('boulder', { look })), one);
});

test('an alphorn plays its note where paint can land on it', () => {
  const voiced = build('alphorn', { note: 5 }).boxes.filter(b => b.voice === 'alphorn');
  assert.ok(voiced.length);
  for (const b of voiced) {
    assert.ok(!b.deco);
    assert.equal(b.note, 5);
  }
});

test('a three-board trail sign stays near a hundred boxes, lettered on both faces', () => {
  for (const [a, b, c] of [
    ['HOSPIZ', 'SEILBAHN', 'ALP'],
    ['ALP', 'GALERIE', 'DORF'],
  ])
    assert.ok(build('trail-sign', { a, b, c }).boxes.length < 125, `${a} ${b} ${c}`);
});
