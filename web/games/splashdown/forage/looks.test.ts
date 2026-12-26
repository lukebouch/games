import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rig } from '../../../kit/three/rig.ts';
import { POSE, fighter } from '../screen/models.ts';
import { Bed } from './bed.ts';
import { Bits, SORTS, type SortId } from './bits.ts';
import { GREEN, PICKED, RIPE, plant, type State } from './models.ts';
import type { Grown } from './place.ts';
import { EFFECTS, PLANTS, numberOf, type Effect } from './plants.ts';
import { dressed } from '../wardrobe/clothes.ts';
import { lookOf } from '../wardrobe/deal.ts';
import { altered, type Worn } from './worn.ts';

/** Every box something draws, as numbers and a colour. */
function boxes(draw: (r: Rig) => void) {
  const all: string[] = [];
  draw(
    new Rig((m, w, h, d, c) => {
      assert.ok([...m, w, h, d].every(Number.isFinite), 'a box is somewhere');
      all.push([...m, w, h, d].map(n => n.toFixed(4)).join() + c);
    }),
  );
  return all;
}
const looks = (kind: number, state: State, far = false, when = 1, white = false) =>
  boxes(r => plant(r, kind, { n: 3, state, far, when, white, shine: () => {} }));

test('a plant that is ready to pick looks unlike one that isn’t, and one somebody has had unlike either', () => {
  for (const [kind, p] of PLANTS.entries()) {
    const [green, ripe, picked] = [GREEN, RIPE, PICKED].map(s => looks(kind, s as State));
    assert.notDeepEqual(ripe, green, p.name);
    assert.notDeepEqual(picked, ripe, p.name);
    assert.ok(picked.length < ripe.length, `less is left of ${p.name}`);
    assert.ok(looks(kind, RIPE, true).length <= ripe.length, `${p.name} is plainer from far off`);
  }
});

test('whatever someone ate shows on them for as long as it lasts, and not after', () => {
  for (const id of [1, 2, 3, 4]) {
    const o = dressed(lookOf(7919, id), { t: 0, bare: false, laden: false, covered: false });
    const plain = boxes(r => fighter(r, { ...POSE, wear: o }));
    for (const e of Object.keys(EFFECTS).map(Number) as Effect[]) {
      const q: Worn = { k: e, id: 1, on: 1, t: 2.3, air: false, jolt: 0, shine: () => {} };
      const wear = altered(o, q);
      const at = (on: number) => {
        q.on = on;
        return boxes(r => fighter(r, { ...POSE, wear }));
      };
      const new_ = at(1).filter(b => !plain.includes(b)).length;
      assert.ok(new_ >= 6, `${EFFECTS[e].label} is plain to see, by ${new_} boxes`);
      assert.deepEqual(at(0), plain, `${EFFECTS[e].label} is gone as it ends`);
    }
  }
});

test('only what is near is drawn, and less of it once it is picked', () => {
  const field = {
    adopt: () => {},
    light: (_x: number, _y: number, _z: number, out: Float32Array) => {
      out.fill(0.5);
    },
  };
  const bed = new Bed(field);
  const grown = (n: number, x: number): Grown => ({
    x,
    y: 0,
    z: 0,
    n,
    kind: numberOf('grape'),
    ripe: true,
    yaw: 0,
    roll: 0,
  });
  const look = (x: number) => {
    bed.update(1, { x, y: 1.6, z: 0 }, 1, 1, false);
    return bed.count;
  };
  bed.sow([grown(1, 0), grown(2, 2), grown(3, 400)]);
  const both = look(0);
  assert.ok(both > 0);
  assert.equal(look(200), 0);
  assert.ok(look(50) < both);
  assert.equal(look(0), both);
  bed.pick(1);
  assert.ok(look(0) < both);
});

test('whatever comes off people is gone in the end, and there is never too much of it', () => {
  const bits = new Bits();
  let n = 0;
  const rig = new Rig(m => {
    assert.ok(m.every(Number.isFinite));
    n++;
  });
  const field = { cam: { position: { x: 0, y: 0, z: 30 } }, things: { light: [0, 0, 0, 1], rig }, inView: () => true };
  const draw = (dt: number) => {
    n = 0;
    bits.draw(field, dt, [0, 0, 0, 1], [2, 1]);
    return n;
  };
  for (let i = 0; i < 40; i++) {
    for (const s of Object.keys(SORTS) as SortId[]) bits.add(s, i % 7, 1, i % 5, 1, 1, 0);
  }
  for (let i = 0; i < 900; i++) bits.mark(i % 5, i % 9, 0, 0, i);
  const most = draw(0.05);
  assert.ok(most > 200 && most < 2200, `${most} boxes`);
  for (let i = 0; i < 400; i++) draw(0.05);
  assert.equal(draw(0.05), 0);
});
