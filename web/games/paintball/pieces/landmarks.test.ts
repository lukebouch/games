import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Mesh, Vector3 } from 'three';
import { Kit, FLOOR, door, win } from '../../../engine/kit.ts';
import { MAPS, worldOf } from '../maps/index.ts';
import { TALL } from '../../../engine/numbers.ts';
import { animate } from '../../../engine/scenery.ts';
import { groundAt } from '../../../engine/world.ts';
import { pieceOf } from './index.ts';

function build(id: string, set?: Record<string, unknown>) {
  const k = new Kit({ name: id, w: 100, d: 100 });
  pieceOf(id).build(k, set);
  return k;
}

function play(k: Kit) {
  const solids = k.boxes.filter(b => !b.deco).map(({ c: _colour, ...shape }) => shape);
  return { solids, lamps: k.lamps, ladders: k.ladders };
}

test('the regatta lodge keeps the island cabin’s three doors, roof access and night lighting', () => {
  const cabin = build('flat-roof-house', {
    w: 10,
    d: 8,
    s: [door(0, 2.6)],
    n: [win(-2.5), win(2.5)],
    e: [door()],
    west: [door()],
    stair: 'n',
    finish: 'logs',
  });
  const lodge = build('regatta-lodge');
  assert.deepEqual(play(lodge), play(cabin));
  const fish = lodge.boxes.filter(b => b.axle);
  const pivot = fish[0]?.axle;
  assert.ok(pivot?.kind === 'rock' && pivot.axis === 'up');
  assert.ok(fish.every(b => b.deco && b.axle === pivot && b.y0 > FLOOR + TALL));
  assert.ok(
    lodge.boxes.filter(b => !b.axle && b.y1 > FLOOR + TALL).every(b => b.z1 <= -3.7),
    'mast outside the roof walk',
  );
});

test('the mill keeps both roof landings and the sunflower pulley turns in step with the original wheel', () => {
  const gaps = [['w', 2.5, 1.6]];
  const mill = build('mill', { gaps });
  const painted = build('mill', { gaps, flour: true });
  assert.deepEqual(play(painted), play(mill));
  const paddles = (k: Kit) =>
    k.boxes.filter(b => b.axle?.kind === 'wheel' && b.axle.y < FLOOR).map(({ c: _colour, ...shape }) => shape);
  assert.deepEqual(paddles(painted), paddles(mill));
  const flower = painted.boxes.filter(b => b.axle && b.axle.y > FLOOR);
  const pulley = flower[0]?.axle;
  const wheel = paddles(mill)[0].axle;
  assert.ok(pulley?.kind === 'wheel' && wheel?.kind === 'wheel');
  assert.ok(flower.every(b => b.deco && b.axle === pulley && b.x0 >= 5 && b.y1 < 2 * FLOOR));
  const a = new Mesh(new BoxGeometry());
  const b = new Mesh(new BoxGeometry());
  const turn = animate(a, wheel);
  const follow = animate(b, pulley);
  for (const t of [0, 1, 3, 8]) {
    turn(t);
    follow(t);
    assert.ok(a.quaternion.angleTo(b.quaternion) < 1e-6);
  }
  a.geometry.dispose();
  b.geometry.dispose();
});

test('Mill Creek sunflowers grow from dry ground and the sluice meets the head of the race', () => {
  const w = worldOf(MAPS.findIndex(m => m.name === 'Mill Creek'));
  const stems = w.boxes.filter(b => b.c === '#376b36');
  assert.ok(stems.length > 0);
  for (const b of stems) {
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    assert.ok(b.deco && Math.abs(b.y0 - groundAt(w, x, z)) < 0.01);
    assert.ok(!w.water.some(q => q.x0 <= x && x < q.x1 && q.z0 <= z && z < q.z1));
  }
  const race = w.water.find(q => q.flow?.[1] === 1)!;
  const outlets = w.boxes.filter(b => b.c === '#67d5dd');
  assert.equal(outlets.length, 2);
  for (const b of outlets) {
    assert.ok(b.deco && b.x0 > race.x0 && b.x1 < race.x1 && b.z0 < race.z0 && b.z1 > race.z0);
    assert.ok(b.y0 > race.y && b.y1 < race.y + 0.4);
  }
});

test('painted bridge collars stay on the rails clear of players on the deck', () => {
  for (const [l, w] of [
    [6, 2.4],
    [13, 2.6],
    [13, 3],
    [30, 3],
  ]) {
    const plain = play(build('bridge', { l, w }));
    for (const finish of ['mill', 'regatta']) {
      const bridge = build('bridge', { l, w, finish });
      assert.deepEqual(play(bridge), plain);
      for (const b of bridge.boxes.filter(b => b.deco)) {
        assert.ok(b.z0 >= w / 2 - 0.22 || b.z1 <= 0.22 - w / 2);
        assert.ok(b.x0 >= -l / 2 && b.x1 <= l / 2);
      }
    }
  }
});

test('both citrus cart trades and the packing bench have a single solid counter with fruit above it', () => {
  for (const k of [
    build('citrus-cart', { trade: 'ice' }),
    build('citrus-cart', { trade: 'marmalade' }),
    build('packing-bench'),
  ]) {
    const counters = k.boxes.filter(b => b.emit === 'citrus');
    assert.equal(counters.length, 1);
    const counter = counters[0];
    assert.ok(!counter.deco);
    for (const end of [-1, 1]) {
      const fruit = k.boxes.filter(b => b.deco && b.y0 >= counter.y1 && (end * (b.x0 + b.x1)) / 2 >= 0.7 * counter.x1);
      assert.ok(fruit.some(b => b.c === '#ffdc35') && fruit.some(b => b.c === '#ff8518'));
    }
  }
});

test('both faces of the citadel clock show the same time and run clockwise', () => {
  const hands = build('high-citadel').boxes.filter(b => b.axle?.kind === 'clock');
  for (const period of [60, 720]) {
    const pair = hands.filter(b => b.axle?.kind === 'clock' && b.axle.period === period);
    assert.equal(pair.length, 2);
    const starts = pair.map(b => {
      const m = b.axle!;
      assert.ok(b.deco && b.y0 > 3.3 && b.y1 < 9.4, 'between doorway and gallery window');
      const direction = new Vector3((b.x0 + b.x1) / 2 - m.x, (b.y0 + b.y1) / 2 - m.y, 0).normalize();
      const mesh = new Mesh(new BoxGeometry());
      const pose = animate(mesh, m);
      const read = (time: number) => {
        pose(time);
        const v = direction.clone().applyQuaternion(mesh.quaternion);
        v.x *= Math.sign(m.z); // east is right when looking at the south face
        return v;
      };
      const start = read(0);
      const quarter = read(period / 4);
      assert.ok(quarter.distanceTo(new Vector3(start.y, -start.x, 0)) < 1e-6);
      assert.ok(read(period).distanceTo(start) < 1e-6);
      mesh.geometry.dispose();
      return start;
    });
    assert.ok(starts[0].distanceTo(starts[1]) < 1e-6);
  }
});

test('both castle liveries leave the gate passage, wall walk and lanterns in place', () => {
  for (const w of [2, 4, 6]) {
    const plain = play(build('castle-gate', { w }));
    for (const finish of [{ royal: true }, { portcullis: true }]) {
      const gate = build('castle-gate', { w, ...finish });
      assert.deepEqual(play(gate), plain);
      const edge = w / 2 - 1e-6;
      assert.ok(gate.boxes.every(b => b.x0 >= edge || b.x1 <= -edge || b.y0 >= TALL));
    }
  }
});
