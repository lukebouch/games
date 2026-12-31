// The nav keeps ways that are the same once (engine/nav/sets.ts). Here every way about every map is written out in full
// as well, and it has to say the same, in the same order, as that settles which of two equally good ways a robot takes.
// The nav keeps ways that are the same once (engine/nav/sets.ts). Here every way it was given is written out in full as
// well, and it has to say the same, in the same order, as that settles which of two equally good ways a robot takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../engine/kit.ts';
import { buildNav, guideOf, nodeAt, path, type Nav } from '../../engine/nav.ts';
import { drain, LEAP, WALK } from '../../engine/nav/graph.ts';
import { regionSteps } from '../../engine/nav/regions.ts';
import { LEVEL, Sets } from '../../engine/nav/sets.ts';
import { checkRing, checkTrips, Plain } from '../../engine/nav/testing.ts';
import { groundAt, type World } from '../../engine/world.ts';
import { MAPS as LEVELS, worldOf } from './maps/index.ts';
import { testYard } from './maps/test-yard.ts';
import { fieldFor, ringFor } from './ring.ts';
import * as G from './rules.ts';

/** A square field with its ground as high as `high` says at each metre. */
const ground = (size: number, high: (i: number, k: number) => number) => {
  const k = new Kit({ name: 't', w: size, d: size });
  k.zone(0, 0, 0, 2, 2);
  k.spawn(0, 0, 0);
  const w = k.done();
  for (let c = 0; c < size * size; c++) w.terrain.h[c] = high(c % size, Math.floor(c / size));
  return w;
};
const small = (f: (k: Kit) => void) => {
  const k = new Kit({ name: 't', w: 24, d: 24 });
  k.zone(0, 0, 0, 2, 2);
  k.spawn(0, -10, -10);
  f(k);
  return k.done();
};
const MAPS: Record<string, () => World> = {
  'the test yard': testYard,
  'level ground with a pond': () =>
    small(k => {
      k.dig(-6, -6, 6, 6, -1);
      k.water(-6, -6, 6, 6, -0.4);
    }),
  'an elevator, a ladder and steps': () =>
    small(k => {
      k.box(9, 0.2, 24, '#fff', 7.5, 2.8, 0);
      k.lift(1, -1, 3, 1, [0, 3]);
      k.ladder(3, 8, 0, 3, 'w');
      for (let i = 0; i < 6; i++) k.box(2, 0.5 * (i + 1), 1, '#fff', -6, 0, -4 + i);
      k.off(4, 1.3, 0.3, '#fff', -8, 0, 8);
    }),
};

for (const [name, world] of Object.entries(MAPS)) {
  test(`the ways about ${name} are those that were found, in order, and robots take the same ones`, () => {
    const plain = new Plain(world());
    assert.equal(plain.wrongIn(plain.nav), 0);
    const found = checkTrips(plain, plain.nav, 60);
    assert.ok(found > 20, `${found} ways`);
    checkRing(plain, 3, 5);
  });
}
for (const [id, { name }] of LEVELS.entries()) {
  test(`robots find the same ways about ${name} as if each were written out in full`, () => {
    const plain = new Plain(fieldFor(worldOf(id), id % 2 ? G.ELIMINATION : G.TEAM_BATTLE));
    assert.equal(plain.wrongIn(plain.nav), 0);
    const found = checkTrips(plain, plain.nav, 40, 40, id + 3);
    assert.ok(found > 10, `${found} ways`);
    const { x, z } = ringFor(plain.nav.world, 5, () => ((id * 7) % 16) / 16);
    checkRing(plain, x, z);
  });
}

// As many as fit in 16 bits, and one more.
for (const many of [65_536, 65_537]) {
  test(`places keep their ways when there are ${many} sets of them`, () => {
    const sets = new Sets(many * 2);
    // Each twice, a long way apart.
    for (let place = 0; place < many * 2; place++) {
      const i = place % many;
      sets.add((i % 1000) - 500, i % 300, WALK, 0.5);
      sets.add(-40_000, 300, LEAP, i);
      sets.seal(place);
    }
    const { set, first, over, what, cost } = drain(sets.done());
    assert.equal(first.length - 1, many);
    assert.equal(set instanceof Uint16Array, many === 65_536);
    let wrong = 0;
    for (let place = 0; place < many * 2; place++) {
      const i = place % many;
      const e = first[set[place]];
      const near = over[e] === (i % 1000) - 500 && what[e] >> LEVEL === i % 300 && cost[e] === 0.5;
      const far = over[e + 1] === -40_000 && what[e + 1] >> LEVEL === 300 && cost[e + 1] === i;
      if (!near || !far || first[set[place] + 1] !== e + 2) wrong++;
    }
    assert.equal(wrong, 0);
  });

  test(`places keep how high they are when there are ${many} heights`, () => {
    const size = 262;
    const under = ground(size, (i, k) => {
      const inside = i > 1 && k > 1 && i < size - 2 && k < size - 2;
      const nth = (k - 2) * (size - 4) + i - 2;
      return inside && nth < many ? nth * 1e-5 : 0;
    });
    const { nav } = guideOf(under, Infinity)!;
    const numbers = (n: Nav) => (n as unknown as { yi: Uint16Array | Int32Array }).yi;
    assert.equal(numbers(nav) instanceof Uint16Array, many === 65_536);
    // The highest of what they reach over.
    const plain = (i: number) => {
      let y = 0;
      for (const x of [nav.x(i) - 0.299, nav.x(i) + 0.299]) {
        for (const z of [nav.z(i) - 0.299, nav.z(i) + 0.299]) y = Math.max(y, groundAt(under, x, z));
      }
      return y;
    };
    const floor = { x0: -3, y0: 0.4, z0: -3, x1: 3, y1: 0.6, z1: 3 };
    const over = guideOf({ ...under, under, floors: [floor] }, Infinity)!;
    // The floor's is one more, so even the first needs more room then.
    assert.ok(numbers(over.nav) instanceof Int32Array);
    let wrong = 0;
    let laid = 0;
    for (let i = 0; i < nav.count; i++) {
      const on = Math.abs(nav.x(i)) < 3 && Math.abs(nav.z(i)) < 3;
      if (on) laid++;
      if (nav.y(i) !== plain(i) || over.nav.y(i) !== (on ? 0.6 : plain(i))) wrong++;
    }
    assert.equal(wrong, 0);
    assert.ok(laid > 100);
  });
}
test('robots know their way about a field of more than 65,536 regions', () => {
  // Every other metre is a pit of its own.
  const nav = buildNav(ground(380, (i, k) => ((i + k) % 2 ? 3 : 0)));
  const { count, regionOf, rep } = drain(regionSteps(nav));
  assert.ok(count > 65_536 && regionOf instanceof Int32Array, `${count}`);
  let wrong = 0;
  for (let r = 0; r < count; r++) if (regionOf[rep[r]] !== r) wrong++;
  for (let i = 0; i < nav.count; i++) if (nav.y(rep[regionOf[i]]) !== nav.y(i)) wrong++;
  assert.equal(wrong, 0);
});

/** A strip with a step in the ground at each end, that is `w` metres from one to the other. */
const strip = (w: number, d: number) => {
  const k = new Kit({ name: 't', w, d });
  k.zone(0, 0, 0, 2, 2);
  k.spawn(0, 0, 0);
  for (const end of [-1, 1])
    k.box(
      w > d ? 0.5 : 2,
      0.4,
      d > w ? 0.5 : 2,
      '#fff',
      w > d ? end * (w / 2 - 3) : 0,
      0,
      d > w ? end * (d / 2 - 3) : 0,
    );
  return k.done();
};
// A grid two to the metre: columns past 16 bits signed and unsigned, along each axis.
for (const long of [16_384, 16_386, 32_768, 32_770]) {
  test(`robots know their way about a field ${long} metres long, whichever way it lies`, () => {
    for (const w of [strip(long, 4), strip(4, long)]) {
      const plain = new Plain(w);
      const { nav } = plain;
      const last = nav.count - 1;
      const lastColumn = [nav.nx - 1, nav.nz - 1];
      assert.deepEqual([nav.columnOf(last), nav.columnOf(0)], [nav.nx * nav.nz - 1, 0]);
      assert.ok(Math.max(...lastColumn) > long * 2 - 8);
      assert.deepEqual([nav.x(last), nav.z(last)], [-nav.x(0), -nav.z(0)]);
      assert.equal(plain.wrongIn(nav), 0);
      assert.ok(checkTrips(plain, nav, 20, 30) > 10);
    }
  });
}
test('robots know their way about a tower of 260 floors', () => {
  const stops = [0, 254, 255, 256, 257, 260].map(floor => floor * 2.5);
  const plain = new Plain(
    small(k => {
      for (let i = 1; i <= 260; i++) k.box(2, 0.2, 1, '#fff', 3, i * 2.5 - 0.2, 0);
      k.lift(0, -1, 2, 1, stops);
    }),
  );
  const { nav } = plain;
  assert.equal(plain.wrongIn(nav), 0);
  for (const y of stops.slice(1)) {
    const way = path(nav, nodeAt(nav, -3, 0, 0), nodeAt(nav, 3.5, y, 0));
    assert.deepEqual([way?.at(-1)!.y, way?.some(w => w.by === 'lift')], [y, true]);
  }
});

test('a floor laid for one match lifts places onto it for that match alone', () => {
  const under = small(k => {
    k.dig(-6, -6, 6, 6, -1);
    k.water(-6, -6, 6, 6, -0.4);
  });
  const map = guideOf(under, Infinity)!;
  const floor = { x0: -3, y0: 0.4, z0: -3, x1: 3, y1: 0.6, z1: 3 };
  const w = small(k => {
    k.dig(-6, -6, 6, 6, -1);
    k.water(-6, -6, 6, 6, -0.4);
    k.box(6, 0.2, 6, '#fff', 0, 0.4, 0);
  });
  const over = guideOf({ ...w, under, floors: [floor] }, Infinity)!;
  const node = nodeAt(map.nav, 0, -1, 0);
  assert.deepEqual([map.nav.y(node), map.nav.wet[node]], [-1, 1]);
  assert.deepEqual([over.nav.y(node), over.nav.wet[node], over.nav.shut![node]], [0.6, 0, 0]);
  const beside = nodeAt(map.nav, 5, -1, 0);
  assert.deepEqual([over.nav.y(beside), over.nav.wet[beside]], [-1, 1]);
  assert.equal(
    over.nav.to(over.nav.columnOf(node), over.nav.first(node)),
    map.nav.to(map.nav.columnOf(node), map.nav.first(node)),
  );
});
