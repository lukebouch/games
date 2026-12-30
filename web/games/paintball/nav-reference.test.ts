// The nav keeps ways that are the same once (engine/nav/sets.ts). Here every way it was given is written out in full as
// well, and it has to say the same, in the same order, as that settles which of two equally good ways a robot takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Kit } from '../../engine/kit.ts';
import { buildNav, guideOf, nodeAt, type Nav } from '../../engine/nav.ts';
import { drain, inAnyBase, LEAP, MOVES, snugOf, WALK } from '../../engine/nav/graph.ts';
import { Heap } from '../../engine/nav/heap.ts';
import { scratch, Search, type Way } from '../../engine/nav/search.ts';
import { levelOf, overOf, Sets } from '../../engine/nav/sets.ts';
import { Ways } from '../../engine/nav/ways.ts';
import type { World } from '../../engine/world.ts';
import { testYard } from './maps/test-yard.ts';

type Out = { to: number; kind: number; cost: number; low: boolean; ladder: number };

/** The nav of a world, and the ways out of each place as they were found, one object each. */
function withReference(w: World): { nav: Nav; ways: Out[][] } {
  const ways: Out[][] = [];
  let out: Out[] = [];
  const open: number[] = [];
  const found = Ways.prototype as unknown as {
    add: (...way: [number, number, number, number, boolean, number?]) => void;
  };
  const { add } = found;
  const { seal, give } = Sets.prototype;
  found.add = function (c, to, kind, cost, low, ladder = -1) {
    out.push({ to, kind, cost, low, ladder });
    add.call(this, c, to, kind, cost, low, ladder);
  };
  Sets.prototype.seal = function (place) {
    ways[place] = out;
    out = [];
    return seal.call(this, place);
  };
  Sets.prototype.give = function (place, set) {
    if (!ways[place]) open.push(place);
    give.call(this, place, set);
  };
  let nav;
  try {
    nav = buildNav(w);
  } finally {
    found.add = add;
    Object.assign(Sets.prototype, { seal, give });
  }
  // Nobody looked round these, as they are on open, level ground: there is a place to walk to on all eight sides.
  for (const place of open) {
    ways[place] = [];
    for (let di = -1; di <= 1; di++) {
      for (let dk = -1; dk <= 1; dk++) {
        if (!di && !dk) continue;
        const to = nodeAt(nav, nav.x(place) + di * nav.cell, nav.y(place), nav.z(place) + dk * nav.cell, 0.1);
        ways[place].push({ to, kind: WALK, cost: nav.cell * Math.hypot(di, dk), low: false, ladder: -1 });
      }
    }
  }
  return { nav, ways };
}

/** The quickest way, looked for as Search does, over ways written out in full. */
function plainWay(nav: Nav, ways: Out[][], from: number, end: number, side: number): Way[] | null {
  const snug = snugOf(nav);
  const shut = nav.world.bases.filter(b => side >= 0 && b.side !== side);
  const left = (i: number) => Math.sqrt((nav.x(i) - nav.x(end)) ** 2 + (nav.z(i) - nav.z(end)) ** 2);
  const far = new Map([[from, 0]]);
  const came = new Map<number, { from: number; way: Out }>();
  const done = new Set<number>();
  const heap = new Heap(16);
  heap.push(from, left(from));
  while (heap.size) {
    const node = heap.pop();
    if (node === end) break;
    if (done.has(node)) continue;
    done.add(node);
    for (const way of ways[node]) {
      if (way.kind === LEAP || done.has(way.to)) continue;
      const cost = far.get(node)! + way.cost + (way.kind === WALK ? 0.07 * snug[way.to] : 0);
      if (cost >= (far.get(way.to) ?? Infinity)) continue;
      if (inAnyBase(shut, nav.x(way.to), nav.y(way.to), nav.z(way.to))) continue;
      far.set(way.to, cost);
      came.set(way.to, { from: node, way });
      heap.push(way.to, cost + left(way.to));
    }
  }
  if (!came.has(end)) return null;
  const out: Way[] = [];
  for (let node = end; node !== from; node = came.get(node)!.from) {
    const { kind, low, ladder } = came.get(node)!.way;
    out.push({ ...nav.at(node), by: MOVES[kind], low, ladder: nav.world.ladders[ladder] ?? null });
  }
  return out.reverse();
}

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
    const { nav, ways } = withReference(world());
    assert.equal(ways.length, nav.count);
    for (let place = 0; place < nav.count; place++) {
      const c = nav.columnOf(place);
      assert.ok(place >= nav.column[c] && place < nav.column[c + 1]);
      const kept = [];
      for (let e = nav.first(place); e < nav.end(place); e++)
        kept.push({
          to: nav.to(c, e),
          kind: nav.kind(e),
          cost: nav.cost(e),
          low: nav.ducks(e),
          ladder: nav.world.ladders.indexOf(nav.ladder(e)!),
        });
      assert.deepEqual(kept, ways[place], `out of place ${place}`);
    }
    let seed = 3;
    const any = () => (seed = (seed * 16807) % 2147483647) % nav.count;
    const space = scratch(nav);
    let found = 0;
    for (let i = 0; i < 60; i++) {
      const [from, to, side] = [any(), any(), (i % 3) - 1];
      if (from === to) continue;
      const way: Way[] = [];
      const end = drain(
        new Search(nav, space, side, Infinity, null).run(from, { node: to, x: nav.x(to), z: nav.z(to) }, way),
      );
      assert.deepEqual(end < 0 ? null : way, plainWay(nav, ways, from, to, side), `from ${from} to ${to}`);
      if (end >= 0) found++;
    }
    assert.ok(found > 20, `${found} ways`);
  });
}

test('places keep their sets when there are more than fit in 16 bits, and a way too far over is an error', () => {
  const places = 70_000;
  const sets = new Sets(places * 2);
  // Each twice, a long way apart.
  for (let place = 0; place < places * 2; place++) {
    const i = place % places;
    sets.add((i % 1000) - 500, i % 256, WALK, 0.5);
    if (i % 3) sets.add(-32768, 255, LEAP, i);
    sets.seal(place);
  }
  const { set, first, way, cost } = drain(sets.done());
  // Those of one way are the same again after 32,000, and as many of the rest as there are.
  assert.ok(set instanceof Int32Array && first.length - 1 > 65536, `${first.length - 1} sets`);
  for (let place = 0; place < places * 2; place += 7) {
    const i = place % places;
    const from: number = first[set[place]];
    assert.equal(set[place], set[i]);
    assert.equal(first[set[place] + 1] - from, i % 3 ? 2 : 1);
    assert.deepEqual([overOf(way[from]), levelOf(way[from]), cost[from]], [(i % 1000) - 500, i % 256, 0.5]);
    if (i % 3) assert.deepEqual([overOf(way[from + 1]), levelOf(way[from + 1]), cost[from + 1]], [-32768, 255, i]);
  }
  assert.throws(() => sets.add(32768, 0, WALK, 1), /too big/);
  assert.throws(() => sets.add(0, 256, WALK, 1), /too big/);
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
