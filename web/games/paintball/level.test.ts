import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from './rules.ts';
import { Kit } from '../../engine/kit.ts';
import { pieceOf } from './pieces/index.ts';
import { buildLevel } from './level.ts';
import { type Level } from '../../engine/level.ts';
import { faults as find } from '../../engine/faults.ts';
import { catalogue } from './pieces/index.ts';
import { judge, type Check } from './judge.ts';
import { MAPS, worldOf } from './maps/index.ts';
import { FILES } from './maps/files.ts';
import { fits } from '../../engine/body.ts';
import { newBody, step } from './physics.ts';
import { IDLE, tidy } from '../../engine/control.ts';
import { baseAt, isLarge, sees, wadeDepth } from '../../engine/world.ts';
import { readFileSync } from 'node:fs';

const faults = (l: Parameters<typeof find>[0]) => find(l, catalogue);

const bare = (...pieces: Level['pieces']): Level => ({
  name: 't',
  w: 40,
  d: 40,
  pieces: [{ piece: 'hill-zone', x: 15, z: 15 }, ...pieces],
});

MAPS.forEach(({ name, level }) => test(`${name} plays properly`, () => assert.deepEqual(judge(level), [])));

test('every spawn has solid footing, headroom and a clear run forward out of the base or into the field', () => {
  for (const i of MAPS.keys()) {
    const w = worldOf(i);
    for (const { x, y, z, yaw, side } of [...w.spawns, ...w.scattered.map(s => ({ ...s, side: G.SOLO }))]) {
      const where = `${w.name} spawn at ${x}, ${y}, ${z}`;
      assert.ok(fits(w, x, y, z), 'blocked ' + where);
      assert.ok(!fits(w, x, y - 0.02, z), 'floating ' + where);
      const team = side !== G.SOLO;
      const b = newBody(x, y, z, side);
      const forward = tidy({ ...IDLE, fwd: 1, yaw });
      for (let t = 0; t < (team ? 60 : 40); t++) step(w, b, forward);
      assert.ok(Math.hypot(b.x - x, b.z - z) >= (team ? 4 : 1.8), 'stuck at ' + where);
      if (team) assert.ok(!baseAt(w, b.x, b.y, b.z), 'still inside ' + where);
    }
  }
});

test('both flags have the same cover from the raised shrine walk on Lantern Express', () => {
  const i = MAPS.findIndex(m => m.name === 'Lantern Express');
  const w = worldOf(i);
  const [red, blue] = w.stands;
  const walk = MAPS[i].level.pieces.find(p => p.piece === 'shrine-walk')!;
  assert.ok(!sees(w, red.x, red.y + G.EYE, red.z, blue.x, blue.y + G.EYE, blue.z));
  // Even a branch on a turned cherry tree can screen just one side.
  for (let x = -16; x <= 16; x += 0.5) {
    for (let z = walk.z - 2.5; z <= walk.z + 2.5; z += 0.5) {
      if (!fits(w, x, 3.5, z)) continue;
      const left = sees(w, x, 3.5 + G.EYE, z, red.x, red.y + G.EYE, red.z);
      const right = sees(w, -x, 3.5 + G.EYE, z, blue.x, blue.y + G.EYE, blue.z);
      assert.equal(left, right, `uneven view at ${x}, ${z}`);
    }
  }
});

test('a level that plays badly is judged so, with where', () => {
  const of = (l: Level, check: Check) => judge(l).filter(p => p.check === check);
  assert.deepEqual(
    of(bare(), 'spawns').map(p => p.text),
    ['The red side has 0 spawns and needs at least 8.', 'The blue side has 0 spawns and needs at least 8.'],
  );
  const near = of(
    bare({ piece: 'team-spawn', x: 10, z: 10 }, { piece: 'team-spawn', x: -15, z: -15, set: { team: 'blue' } }),
    'hill',
  );
  assert.match(near.map(p => p.text).join(), /red side has 7.1 m to go to the hill on average and blue 42.4 m/);
  assert.deepEqual(near.find(p => /nearest/.test(p.text))?.at, { x: 10, y: 0, z: 10 });
  const [lost] = of(bare({ piece: 'team-spawn', x: 10, z: 10 }, { piece: 'room', x: -10, z: -5 }), 'reach');
  assert.ok(lost && lost.at!.y < -1 && Math.abs(lost.at!.x + 10) < 3 && Math.abs(lost.at!.z + 5) < 3, lost?.text);
  assert.match(
    of(
      bare({ piece: 'team-spawn', x: 10, z: 10 }, { piece: 'team-spawn', x: -10, z: -10, set: { team: 'blue' } }),
      'sight',
    )[0].text,
    /can see each other/,
  );
});

test('a broken level is judged, not thrown at', () => {
  assert.deepEqual(judge({ ...bare(), pieces: [] }), [{ check: 'written', text: 'It has 0 hills and needs one.' }]);
  assert.deepEqual(judge(bare({ piece: 'spaceship', x: 3, z: 4 })), [
    { check: 'written', text: 'There is no piece called spaceship.', at: { x: 3, y: 0, z: 4 } },
  ]);
  for (const l of [{ name: 't', w: 40, d: 40 }, { ...bare(), w: NaN }, null] as unknown as Level[])
    assert.ok(judge(l).length);
});

test('faults in a level are found', () => {
  assert.deepEqual(faults(bare()), []);
  assert.match(faults(bare({ piece: 'spaceship', x: 0, z: 0 })).join(), /no piece called spaceship/);
  assert.match(faults(bare({ piece: 'crate', x: 0, z: 0, set: { colour: 1 } })).join(), /has no colour/);
  assert.match(faults(bare({ piece: 'crate', x: 0, z: 0, set: { s: 99 } })).join(), /can't have s 99/);
  assert.match(faults(bare({ piece: 'room', x: 0.5, z: 0 })).join(), /whole metres/);
  assert.match(faults(bare({ piece: 'crate', x: 30, z: 0 })).join(), /off the map/);
  assert.match(faults({ ...bare(), pieces: [] }).join(), /0 hills/);
});

test('what order the pieces are listed in does not matter to what is dug', () => {
  const l = [
    { piece: 'tunnel', x: 0, z: 0 },
    { piece: 'ramp', x: 7, z: 0, turn: 3 },
    { piece: 'roof-opening', x: -4, z: 0 },
    { piece: 'pond', x: 0, z: 14 },
  ];
  const [a, b] = [l, [...l].reverse()].map(p => buildLevel(bare(...p)));
  assert.deepEqual(a.terrain.h, b.terrain.h);
  assert.deepEqual(a.terrain.cap, b.terrain.cap);
  assert.equal(a.boxes.filter(q => q.y1 === 0).length, b.boxes.filter(q => q.y1 === 0).length);
});

test('a piece turned a quarter four times is itself again, and half round it is mirrored', () => {
  const make = (piece: string, turn: number) => buildLevel(bare({ piece, x: 0, z: 0, turn }));
  for (const piece of ['castle-turret', 'mill', 'house-with-cellar', 'ramp', 'spawn-base']) {
    const [a, b] = [0, 2].map(t => make(piece, t));
    const key = (s: number) => (q: { x0: number; x1: number; y0: number; z0: number; z1: number }) =>
      [s > 0 ? q.x0 : -q.x1, q.y0, s > 0 ? q.z0 : -q.z1].map(v => v.toFixed(5).replace('-0.00000', '0.00000')).join();
    assert.deepEqual(a.ladders.map(key(1)).sort(), b.ladders.map(key(-1)).sort());
    assert.deepEqual([...a.terrain.h], [...b.terrain.h].reverse(), piece);
    assert.equal(a.boxes.length, b.boxes.length);
  }
  const k = new Kit({ name: 't', w: 20, d: 20 });
  for (let t = 0; t < 4; t++) k.placed(0, 0, 0, t, () => k.spawn(0, 0, -5, 0));
  assert.deepEqual(
    k.spawns.map(s => [s.x, s.z, Math.round(-Math.sin(s.yaw)) + 0, Math.round(-Math.cos(s.yaw)) + 0]),
    [
      [0, -5, 0, -1],
      [5, 0, 1, 0],
      [0, 5, 0, 1],
      [-5, 0, -1, 0],
    ],
  );
});

test('a tunnel under a creek keeps the bed over it, with headroom', () => {
  const w = buildLevel(
    bare({ piece: 'creek', x: 0, z: 0 }, { piece: 'tunnel', x: 0, z: 0, turn: 1, set: { depth: 4, l: 20 } }),
  );
  const bed = w.boxes.filter(b => !b.deco && b.x0 < 0.5 && b.x1 > 0.5 && b.z0 < 0.5 && b.z1 > 0.5 && b.y1 < -0.3);
  assert.ok(Math.max(...bed.map(b => b.y1)) === -1.3 && Math.min(...bed.map(b => b.y0)) > -4 + G.TALL);
});

const hills = (...pieces: Level['pieces']) => buildLevel({ ...bare(...pieces), w: 80, d: 80 });
test('hills can be walked up anywhere, meet the fence level, and stand in steps', () => {
  const w = hills(
    { piece: 'hill', x: 0, z: 0, set: { h: 16, w: 50, d: 40 } },
    { piece: 'hill', x: 38, z: 0, set: { h: 10 } },
    { piece: 'level-ground', x: -20, z: 10, set: { h: 9, skirt: 1 } },
  );
  const { h, lie } = w.terrain;
  assert.deepEqual(h, lie);
  for (let k = 0; k < 80; k++) {
    for (let i = 0; i < 80; i++) {
      const c = k * 80 + i;
      assert.equal((h[c] * 2) % 1, 0);
      if (i < 79) assert.ok(Math.abs(h[c] - h[c + 1]) <= 0.5);
      if (k < 79) assert.ok(Math.abs(h[c] - h[c + 80]) <= 0.5);
      if (!i || !k || i === 79 || k === 79) assert.equal(h[c], 0);
    }
  }
  assert.ok(Math.max(...h) > 8);
  assert.equal(w.ceiling, G.CEILING + Math.max(...h));
});
test('a lagoon has walkable shores and water only over the submerged bed, even between overlapping islands', () => {
  const w = hills({
    piece: 'lagoon',
    x: 0,
    z: 0,
    turn: 1,
    set: {
      w: 80,
      d: 80,
      islands: [
        [-8, 0, 14, 2],
        [8, 0, 12, 0],
      ],
    },
  });
  const { h } = w.terrain;
  assert.equal(h[32 * 80 + 40], 2);
  assert.equal(h[48 * 80 + 40], 0);
  assert.equal(h[0], -1.3);
  for (let z = 0; z < 80; z++) {
    for (let x = 0; x < 80; x++) {
      const i = z * 80 + x;
      const y = h[i];
      if (x) assert.ok(Math.abs(h[i - 1] - y) <= 0.5);
      if (z) assert.ok(Math.abs(h[i - 80] - y) <= 0.5);
      assert.equal(wadeDepth(w, x - 39.5, y, z - 39.5), Math.max(0, -0.6 - y));
    }
  }
});
test('a valley cuts through hills whatever order they are listed in, and what is put on a hill stands on it', () => {
  const l = [
    { piece: 'hill', x: 0, z: 0, set: { h: 8 } },
    { piece: 'valley', x: 0, z: 0, set: { w: 8 } },
    { piece: 'crate', x: 0, z: 12 },
  ];
  const [a, b] = [l, [...l].reverse()].map(p => hills(...p));
  assert.deepEqual(a.terrain.h, b.terrain.h);
  assert.equal(a.terrain.lie![40 * 80 + 40], 0);
  const c = a.boxes.find(q => q.off && Math.abs(q.x0 + 0.7) < 1e-9)!;
  assert.ok(c.y0 > 0.5 && c.y0 === a.terrain.lie![52 * 80 + 40]);
});
test('a tunnel through a hill has a roof where there is room for one, and is open where it comes out', () => {
  const w = hills(
    { piece: 'hill', x: 0, z: 0, set: { w: 50, d: 40, h: 8 } },
    { piece: 'tunnel', x: 0, z: 0, y: -4, set: { l: 60 } },
  );
  const over = (x: number) =>
    w.boxes.filter(b => !b.deco && b.x0 <= x && b.x1 >= x && b.z0 <= 0.5 && b.z1 >= 0.5 && b.y1 > 1.5);
  assert.ok(over(0.5).length && Math.min(...over(0.5).map(b => b.y0)) > 1 + G.TALL);
  for (let x = -29.5; x < 30; x++) {
    for (const b of over(x)) assert.ok(b.y0 > 1 + G.TALL, `${x}: ${b.y0}`);
  }
  assert.equal(w.terrain.h[40 * 80 + 40], 1);
  assert.equal(w.terrain.h[40 * 80 + 12], w.terrain.lie![40 * 80 + 12]);
});
test('y is from the ground under a piece, so it goes up and down with the land', () => {
  const crateTop = (h: number, y?: number) =>
    Math.max(
      ...hills(
        { piece: 'hill', x: 0, z: 0, set: { w: 60, d: 60, h, top: 0.5 } },
        { piece: 'crate', x: 0, z: 0, ...(y === undefined ? {} : { y }) },
      )
        .boxes.filter(b => !b.deco && b.x0 <= 0 && b.x1 >= 0 && b.z0 <= 0 && b.z1 >= 0)
        .map(b => b.y1),
    );
  assert.equal(crateTop(8) - crateTop(3), 5);
  assert.equal(crateTop(8, 2) - crateTop(8), 2);
  assert.equal(crateTop(3, 2) - crateTop(3), 2);
});
test('the base of a turned hedge follows the low edge of its footprint without changing cover height', () => {
  const k = new Kit({ name: 'slope', w: 20, d: 20 });
  k.dig(-4, -4, 4, 4, 1);
  k.dig(0, 2, 1, 3, 0.5);
  const hedge = (turn: number, y: number) => {
    const start = k.boxes.length;
    k.placed(0.5, y, 0.25, turn, () => pieceOf('hedge').build(k, { w: 4 }));
    const b = k.boxes.slice(start).find(b => !b.deco)!;
    return [b.y0, b.y1];
  };
  assert.deepEqual(hedge(0, 1), [1, 3]);
  assert.deepEqual(hedge(1, 1), [0.5, 3]);
  assert.deepEqual(hedge(3, 4), [4, 6]);
  k.room(-1, -1, 1, 1, { top: 1, lamp: false });
  assert.deepEqual(hedge(1, 1), [0.65, 3], 'the footing stops at the tunnel ceiling');
});
test('loose details sample the actual spot on a slope after an off-grid turn', () => {
  const k = new Kit({ name: 'petals', w: 20, d: 20 });
  k.dig(0, 0, 1, 1, 1);
  k.placed(0.5, 1, 0.5, 1, () => {
    assert.equal(k.surface(0.4, 0.2, 'point'), 0);
    assert.equal(k.surface(0.6, 0.2, 'point'), -1);
  });
});
test('sculpted ground rises where it is dabbed up, and only there, never steeper than can be walked', () => {
  const w = hills({
    piece: 'sculpt',
    x: 0,
    z: 0,
    set: {
      dabs: [
        [-10, 0, 14, 3],
        [-10, 0, 14, 2],
        [10, 0, 6, -2],
      ],
    },
  });
  const { lie } = w.terrain;
  const at = (x: number, z: number) => lie![(z + 40) * 80 + x + 40];
  assert.equal(at(-10, 0), 5);
  assert.equal(at(10, 0), 0);
  assert.equal(at(-10, 16), 0);
  assert.ok(at(-6, 0) > 0 && at(-6, 0) < 5);
});
test('a room under a hill is no taller for it', () => {
  // Dug from the foot of the hill, 8 m under its top.
  const ceiling = (y: number, ...l: Level['pieces']) => {
    const w = hills(...l, { piece: 'room', x: 0, z: 0, y });
    return Math.min(
      ...w.boxes.filter(b => !b.deco && b.x0 <= 0.5 && b.x1 >= 0.5 && b.z0 <= 0.5 && b.z1 >= 0.5).map(b => b.y0),
    );
  };
  assert.equal(ceiling(-8, { piece: 'hill', x: 0, z: 0, set: { h: 8 } }), ceiling(0));
});

test('the maps for large teams are those big enough to be', () => {
  assert.deepEqual(
    MAPS.flatMap((m, i) => (isLarge(m.level) ? [i] : [])),
    G.LARGE,
  );
});

test('the browser fetches each map as the level of the same place', () => {
  assert.deepEqual(
    MAPS.map(m => m.level),
    FILES.map(f => JSON.parse(readFileSync(new URL(`levels/${f}.json`, import.meta.url), 'utf8'))),
  );
});
