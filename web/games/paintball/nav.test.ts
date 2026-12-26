import test from 'node:test';
import assert from 'node:assert/strict';
import * as N from '../../engine/nav.ts';
import * as P from './physics.ts';
import * as K from './protocol.ts';
import { Kit, win } from '../../engine/kit.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { testYard } from './maps/test-yard.ts';
import * as G from './rules.ts';
import { MAP_NAMES } from './rules.ts';
import type { World } from '../../engine/world.ts';

const make = (f: (k: Kit) => void): World => {
  const k = new Kit({ name: 't', w: 24, d: 24 });
  k.zone(0, 0, 0, 2, 2);
  k.spawn(0, -10, -10);
  f(k);
  return k.done();
};

test('everything in the test yard can be walked to and left again', () => {
  const r = N.check(testYard());
  assert.deepEqual(N.problems(r), []);
  assert.equal(r.fraction, 1);
  assert.deepEqual([...new Set(r.areas.map(a => a.level))].sort(), ['ground', 'under', 'up']);
});

test('it notices a platform nobody can reach, a pit nobody can leave, a bad ladder and bad spawns', () => {
  const find = (f: (k: Kit) => void) => N.problems(N.check(make(f))).join('\n');
  assert.equal(
    find(() => {}),
    '',
  );
  assert.match(
    find(k => k.box(3, 2, 3, '#fff', 4, 0, 4)),
    /unreachable: \(4\.\d, 2\.00/,
  );
  assert.equal(
    find(k => k.off(3, 2, 3, '#fff', 4, 0, 4)),
    '',
  );
  assert.match(
    find(k => k.dig(2, 2, 6, 6, -2)),
    /trap: \(4\.\d, -2\.00/,
  );
  assert.match(
    find(k => {
      k.box(3, 1.1, 3, '#fff', -4, 0, 4);
      k.dig(0, 2, 4, 6, -3);
      k.roof(1, 2, 4, 6);
    }),
    /trap/,
  );
  assert.match(
    find(k => {
      k.box(4, 4, 4, '#fff', 4, 0, 4);
      k.ladder(2, 4, 0, 4, 'w');
      k.box(1, 1, 4, '#fff', 1.4, 3, 4);
    }),
    /ladder 0/,
  );
  assert.match(
    find(k => k.spawn(1, 5, 5, 0, 3)),
    /in the air/,
  );
  assert.match(
    find(k => {
      k.box(2, 2, 2, '#fff', 5, 0, 5);
      k.spawn(1, 5, 5);
    }),
    /inside something/,
  );
  assert.match(
    find(k => k.house(4, 4, 7, 7, { n: [win()], s: [win()], inner: false })),
    /unreachable/,
  );
});

test('a step up past the corner of a drop is gone round square, not across the drop', () => {
  // Two decks, one a step higher than the other, that meet along x = 0 as far as z = 0. Beyond that the lower one ends.
  const w = make(k => {
    k.box(5, 2, 4, '#fff', 2.5, 0, -2);
    k.box(4, 2.55, 9, '#fff', -2, 0, 0.5);
    k.box(2, 1, 2, '#fff', 6, 0, -2);
  });
  const n = N.buildNav(w);
  for (const [a, b] of [
    [
      [0.5, 2, -0.5],
      [-1.5, 2.55, 3],
    ],
    [
      [1.5, 2, -1.5],
      [-0.5, 2.55, 2],
    ],
    [
      [-0.5, 2.55, 2.5],
      [2, 2, -1],
    ],
    [
      [-1, 2.55, 1],
      [1, 2, -0.5],
    ],
  ] as const) {
    const at = P.newBody(a[0], a[1], a[2]);
    const feet = new N.Walker(n);
    let least = Infinity;
    assert.ok(feet.go(at, b[0], b[1], b[2]));
    for (let i = 0; i < 400 && !feet.arrived; i++) {
      P.step(w, at, feet.control(at));
      least = Math.min(least, at.y);
    }
    assert.ok(feet.arrived && least > 1.9, `from ${a} to ${b}: down to ${least}`);
  }
  const one = (i: number) => Array.from({ length: n.first[i + 1] - n.first[i] }, (_, e) => n.to[n.first[i] + e]);
  for (let i = 0; i < n.x.length; i++) {
    if (n.x[i] > 0.2 && Math.abs(n.y[i] - 2) < 0.01) {
      for (const q of one(i)) {
        if (Math.abs(n.y[q] - 2.55) < 0.01)
          assert.ok(
            n.x[i] === n.x[q] || n.z[i] === n.z[q] || (n.z[q] < 0.3 && n.z[i] < 0.3),
            `${n.x[i]},${n.z[i]} to ${n.x[q]},${n.z[q]}`,
          );
      }
    }
  }
});
test('jumps and crouching count, up to their limits', () => {
  const lost = (f: (k: Kit) => void) => N.check(make(f)).unreachable.length;
  assert.equal(
    lost(k => k.box(3, 1.1, 3, '#fff', 4, 0, 4)),
    0,
  );
  assert.equal(
    lost(k => k.box(3, 1.2, 3, '#fff', 4, 0, 4)),
    1,
  );
  for (const [gap, n] of [
    [1.25, 0],
    [1.1, 1],
  ])
    assert.equal(
      lost(k => {
        k.dig(-1, -12, 12, 12, -1);
        k.dig(-2, -12, -1, 12, -0.5);
        k.off(1, 3, 24, '#fff', 2, -1 + gap, 0);
      }),
      n,
    );
});

test('a walker gets anywhere in the yard with real physics, up stairs and ladders and through crawl spaces', () => {
  const w = testYard();
  const nav = N.buildNav(w);
  const walker = new N.Walker(nav);
  const s = w.spawns[0];
  const b = P.newBody(s.x, s.y, s.z);
  const spots: [number, number, number][] = [
    [-12.5, 6, 0],
    [2, 4.3, 7.5],
    [14, 4.3, 7.5],
    [8, 4.3, 16],
    [28, 3.3, 24],
    [-25, 6, 8],
    [-25, 3, 22],
    [-21, -3, -14],
    [22, -3, -20],
    [-2, 0, -18],
    [-8, -3, -10],
    [10, -1, 23],
    [-14, 3, 22],
    [16, 0, 1],
    [-28, 6, -4],
  ];
  let seed = 11;
  const rnd = (n: number) => (seed = (seed * 16807) % 2147483647) % n;
  const up = [...nav.x.keys()].filter(i => !nav.off[i] && (nav.y[i] > 2 || nav.y[i] < -1 || nav.low[i]));
  const nodes = [...spots.map(p => N.nodeAt(nav, ...p)), ...Array.from({ length: 80 }, () => up[rnd(up.length)])];
  for (const [i, to] of nodes.entries()) {
    const name = `${i}: ${nav.x[to]}, ${nav.y[to]}, ${nav.z[to]}`;
    if (i < spots.length) assert.ok(Math.abs(nav.y[to] - spots[i][1]) < 0.3, name);
    assert.ok(walker.goTo(b, to), `no way to ${name}`);
    for (let t = 0; t < 3600 && !walker.arrived; t++) P.step(w, b, walker.control(b));
    assert.ok(walker.arrived, `stuck at ${b.x}, ${b.y}, ${b.z} going to ${name}`);
  }
});

test('a walker can look elsewhere on the way', () => {
  const w = testYard();
  const nav = N.buildNav(w);
  const walker = new N.Walker(nav);
  const s = w.spawns[0];
  const b = P.newBody(s.x, s.y, s.z);
  assert.ok(walker.go(b, 8, 4.3, 16));
  for (let t = 0; t < 3600 && !walker.arrived; t++) {
    const k = walker.control(b, t / 50);
    P.step(w, b, k);
  }
  assert.ok(walker.arrived);
});

test('every map is listed in order, and is built once', () => {
  assert.deepEqual(
    MAPS.map(m => m.name),
    MAP_NAMES,
  );
  MAPS.forEach((m, i) => {
    assert.equal(worldOf(i).name, m.name);
    assert.equal(worldOf(i), worldOf(i));
  });
});

test('a pond made of strips side by side is wet all over, so a way goes round it rather than along a seam', () => {
  const w = make(k => {
    k.dig(-6, -6, 6, 6, -1);
    for (let z = -6; z < 6; z++) k.water(-6, z, 6, z + 1, -0.6);
  });
  const nav = N.buildNav(w);
  for (const z of [-3, 0, 3]) assert.equal(nav.wet[N.nodeAt(nav, 0, -1, z)], 1, `dry at the seam z ${z}`);
  const way = N.path(nav, N.nodeAt(nav, -9, 0, 0), N.nodeAt(nav, 9, 0, 0))!;
  assert.ok(
    way.every(p => p.y > -0.5),
    'wades',
  );
});

test('on foot a way goes straight where it can, keeps off walls, and a walker on it takes no zigzags', () => {
  const w = make(k => k.box(1, 3, 8, '#fff', 0, 0, -2));
  const nav = N.buildNav(w);
  // Across open ground: one way, straight there, at any angle.
  const open = N.path(nav, N.nodeAt(nav, -8, 0, 4), N.nodeAt(nav, 7, 0, 9))!;
  assert.equal(open.length, 1);
  // Round the end of a wall: a couple of turns, and never brushing it.
  const round = N.path(nav, N.nodeAt(nav, -4, 0, -4), N.nodeAt(nav, 4, 0, -4))!;
  assert.ok(round.length <= 4, `${round.length} ways`);
  const gap = (x: number, z: number) => Math.hypot(Math.max(0, Math.abs(x) - 0.5), Math.max(0, -6 - z, z - 2));
  for (const p of round) assert.ok(gap(p.x, p.z) > G.HALF + 0.2, `brushes the wall at ${p.x}, ${p.z}`);
  const walker = new N.Walker(nav);
  const b = P.newBody(-4, 0, -4);
  assert.ok(walker.go(b, 4, 0, -4));
  let went = 0;
  for (let t = 0; t < 1200 && !walker.arrived; t++) {
    const x = b.x;
    const z = b.z;
    P.step(w, b, walker.control(b));
    went += Math.hypot(b.x - x, b.z - z);
  }
  assert.ok(walker.arrived);
  // Round the near end of the wall, with room to spare.
  const best = 2 * Math.hypot(4, 2 + G.HALF);
  assert.ok(went < best * 1.2, `walked ${went.toFixed(1)} m where ${best.toFixed(1)} would do`);
});

test('an elevator carries you up while you jump and down while you crouch, stops at its floors, and a walker takes it', () => {
  // A 2 m shaft at the middle with a floor 3 up on its east, open to it.
  const w = make(k => {
    k.box(11, 0.2, 24, '#fff', 6.5, 2.8, 0);
    k.lift(-1, -1, 1, 1, [0, 3]);
  });
  const b = P.newBody(0, 0, 0);
  const go = (b0: number, n = 60) => {
    for (let t = 0; t < n; t++) P.step(w, b, { ...K.IDLE, b: b0 });
  };
  go(K.JUMP);
  assert.equal(b.y, 3, 'up');
  assert.ok(b.ground, 'stands');
  go(K.CROUCH, 20);
  assert.ok(b.y > 0 && b.y < 3 && !b.ground, `down ${b.y}`);
  // Let go between floors and it settles at the nearest.
  go(0);
  assert.ok([0, 3].includes(b.y), String(b.y));
  const walker = new N.Walker(N.buildNav(w));
  const r = P.newBody(-10, 0, -10);
  assert.ok(walker.go(r, 6, 3, 0), 'a way');
  assert.ok(
    walker.ways.some(q => q.by === 'lift'),
    'by lift',
  );
  for (let t = 0; t < 60 * 20 && !walker.arrived; t++) P.step(w, r, walker.control(r));
  assert.ok(walker.arrived && Math.abs(r.y - 3) < 0.01 && r.x > 2, `${r.x}, ${r.y}, ${r.z}`);
});

test('one space for searches does for search after search, and a search that looks through too much gives up', () => {
  const n = N.buildNav(testYard());
  const s = N.scratch(n);
  const drain = <T>(it: Generator<void, T>): T => {
    for (;;) {
      const r = it.next();
      if (r.done) return r.value;
    }
  };
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const any = () => Math.floor(rnd() * n.x.length);
  for (let i = 0; i < 30; i++) {
    const a = any();
    const b = any();
    assert.deepEqual(drain(N.pathSteps(n, a, b, s)), N.path(n, a, b));
  }
  const a = N.nodeAt(n, 12, 0, -24);
  const b = N.nodeAt(n, -12, 0, 24);
  assert.ok(drain(N.pathSteps(n, a, b, s)));
  assert.equal(drain(N.pathSteps(n, a, b, s, -1, 50)), null);
});

test('a lift with many stops keeps every link when the navigation buffers grow', () => {
  const stops = Array.from({ length: 12 }, (_, i) => 3 * i);
  const n = N.buildNav(
    make(k => k.lift(-12, -12, 12, 12, stops)),
    2,
  );
  assert.ok(n.to.length > 8 * n.x.length);
  for (const links of [n.to, n.kind, n.cost, n.via, n.duck]) assert.equal(links.length, n.first[n.x.length]);
  for (const i of [0, n.x.length - 1]) {
    const targets = n.to.subarray(n.first[i], n.first[i + 1]);
    const floors = [...targets].filter(j => n.x[j] === n.x[i] && n.z[j] === n.z[i]).map(j => n.y[j]);
    assert.deepEqual(
      floors,
      stops.filter(y => y !== n.y[i]),
    );
  }
});
