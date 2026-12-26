import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../../engine/kit.ts';
import { pieceOf } from './index.ts';

const world = (id: string, set: Record<string, unknown> = {}) => {
  const k = new Kit({ name: id, w: 100, d: 100 });
  pieceOf(id).build(k, set);
  k.zone(40, 0, 40, 3, 3);
  return k.done();
};
const shape = (id: string, set: Record<string, unknown> = {}) => {
  const w = world(id, set);
  return {
    solids: w.boxes
      .filter(b => !b.deco)
      .map(b => [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, !!b.off, !!b.see].join())
      .sort(),
    lamps: w.lamps.map(l => [l.x, l.y, l.z, l.i, !!l.night].join()).sort(),
  };
};

// The two villages and the cellars dress their pieces differently, but must stop paint and light the dark alike.
for (const [id, field, looks, also] of [
  ['chalet', 'look', ['home', 'dairy', 'carver'], [{ storeys: 1 }, { storeys: 2 }]],
  ['hospice', 'look', ['chapel', 'refuge'], [{}]],
  ['cellar-shelves', 'look', ['cheese', 'carvings'], [{}]],
] as const)
  test(`every look of the ${id} is as solid and as lit as the others`, () => {
    for (const set of also) {
      const first = shape(id, { ...set, [field]: looks[0] });
      for (const look of looks.slice(1))
        assert.deepEqual(shape(id, { ...set, [field]: look }), first, `${look} ${JSON.stringify(set)}`);
    }
  });

test('winter trim leaves the fort walks, lamps and climbing routes unchanged', () => {
  for (const id of ['castle-turret', 'castle-wall', 'castle-gate']) {
    const snow = id === 'castle-wall' ? { trim: 'alpine' } : { winter: true };
    assert.deepEqual(shape(id, snow), shape(id), id);
    assert.deepEqual(world(id, snow).ladders, world(id).ladders, id);
  }
});

/**
 * The solid box with a bell's voice, and whether a ball flying level at its middle from 20 m off in each direction
 * meets nothing else first.
 */
function bell(id: string, set: Record<string, unknown> = {}) {
  const w = world(id, set);
  const b = w.boxes.find(q => q.voice === 'bell');
  assert.ok(b && !b.deco, 'it has a bell paint can hit');
  const x = (b.x0 + b.x1) / 2;
  const y = (b.y0 + b.y1) / 2;
  const z = (b.z0 + b.z1) / 2;
  const open = ([i, j]: [number, number]) =>
    !w.boxes.some(
      q =>
        q !== b &&
        !q.deco &&
        !q.see &&
        y > q.y0 &&
        y < q.y1 &&
        (i
          ? z > q.z0 &&
            z < q.z1 &&
            Math.max(q.x0, Math.min(x, x + i * 20)) < Math.min(q.x1, Math.max(x, x + i * 20)) &&
            (i > 0 ? q.x1 > b.x1 : q.x0 < b.x0)
          : x > q.x0 &&
            x < q.x1 &&
            Math.max(q.z0, Math.min(z, z + j * 20)) < Math.min(q.z1, Math.max(z, z + j * 20)) &&
            (j > 0 ? q.z1 > b.z1 : q.z0 < b.z0)),
    );
  return {
    y,
    open: (
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as [number, number][]
    ).every(open),
  };
}
test('the hospice bell hangs about 16 m up, open on every side, so paint from the yard or over the fort wall rings it', () => {
  const { y, open } = bell('hospice');
  assert.ok(y > 15 && y < 17, `its middle is ${y} up`);
  assert.ok(open);
});
test('the refuge has no bell to ring', () =>
  assert.ok(!world('hospice', { look: 'refuge' }).boxes.some(b => b.voice === 'bell')));
test('the wayside chapel bell is open on every side', () => assert.ok(bell('wayside-chapel').open));
test('the hay barn ladder reaches the loft floor', () => {
  const w = world('hay-barn');
  const l = w.ladders[0];
  assert.ok(l, 'it has a ladder');
  assert.ok(
    w.boxes.some(b => !b.deco && !b.off && Math.abs(b.y1 - l.y1) < 1e-9 && b.x0 < l.x0 && b.x1 >= l.x0 - 0.3),
    'there is floor at its top',
  );
});
