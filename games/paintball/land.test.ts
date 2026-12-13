import test from 'node:test';
import assert from 'node:assert/strict';
import { bake, sunny } from './bake.ts';
import { Kit } from './kit.ts';
import { countryOf, vistaOf } from './land.ts';
import { buildLevel, type Level } from './level.ts';
import { faults } from './faults.ts';
import type { Surroundings } from './surroundings.ts';
import { MAPS } from './maps/index.ts';
import { throughLeaves } from './night.ts';

const bare = (surroundings: Surroundings | undefined, w = 126, d = 110): Level => ({ name: 't', w, d, surroundings, pieces: [{ piece: 'hill-zone', x: 0, z: 0 }] });
const run = <T>(g: Generator<number, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

const valley = MAPS.find(m => m.level.surroundings?.base === 'valley')!.level.surroundings!;
const canyon: Surroundings = { ...valley, base: 'canyon', water: -13, wild: 'cactus', features: [
  { kind: 'mesa', x: 80, z: -160, w: 100, d: 65, h: 54 },
  { kind: 'river', w: 13, course: [[-500, -100], [500, -100]] },
  { kind: 'viaduct', x: 50, z: -100, l: 120, h: 5, turn: 1 },
] };

// Only the authored scenery here. A creek cut through the fence is tested separately.
for (const { name, w, d, surroundings } of [...MAPS.map(m => m.level), { ...bare(canyon, 40, 60), name: 'Canyon' }]) test(`${name} scenery keeps off the field and meets it level`, () => {
  const world = buildLevel(bare(surroundings, w, d)), c = countryOf(world)!, v = run(vistaOf(world));
  for (let x = -w / 2; x <= w / 2; x++) for (const s of [-1, 1]) assert.equal(c.block(x, s * (d / 2 + 0.5), 1), 0);
  for (let z = -d / 2; z <= d / 2; z++) for (const s of [-1, 1]) assert.equal(c.block(s * (w / 2 + 0.5), z, 1), 0);
  for (const p of v.parts) for (let i = 0; i < p.pos.length; i += 3) {
    assert.ok(Number.isFinite(p.pos[i + 1]));
    assert.ok(Math.abs(p.pos[i]) >= w / 2 - 0.01 || Math.abs(p.pos[i + 2]) >= d / 2 - 0.01, `${p.pos.slice(i, i + 3)} is on the map`);
  }
  const triangles = v.parts.reduce((n, p) => n + p.idx.length / 3, 0);
  assert.ok(triangles < 700_000, `${triangles} triangles`);
});
test('a level without surroundings has the flat meadow', () => {
  const w = buildLevel(bare(undefined));
  assert.equal(countryOf(w), null);
  assert.equal(run(bake(w)).vista.parts.length, 0);
});
test('a wall shades opposite sides at sunrise and sunset', () => {
  const field = (azimuth: number) => buildLevel({
    ...bare(undefined, 24, 24), palette: { azimuth, elevation: 30 },
    pieces: [{ piece: 'hill-zone', x: 4, z: 4 }, { piece: 'wall', x: 0, z: 0, turn: 1, set: { holes: [] } }],
  });
  for (const [angle, east] of [[90, 1], [270, -1]]) {
    const w = field(angle);
    assert.ok(sunny(w, east, 1, 0));
    assert.ok(!sunny(w, -east, 1, 0));
    assert.ok(sunny(w, -east * 5, 1, 0));
  }
});
test('seasonal trees keep their solid shape and the same view through their leaves', () => {
  const make = (wild: Surroundings['wild']) => buildLevel({
    ...bare({ ...valley, wild }, 24, 24),
    pieces: [{ piece: 'hill-zone', x: 4, z: 4 }, { piece: 'tree', x: 0, z: 0, set: { k: 1 } }],
  });
  const solid = (w: ReturnType<typeof make>) => w.boxes.filter(b => !b.deco).map(b => [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1]);
  const green = make('leafy');
  for (const w of [make('autumn'), make('snow-pine')]) {
    assert.deepEqual(solid(w), solid(green));
    assert.ok(!throughLeaves(w, -3, 1, 0, 3, 1, 0));
    for (const y of [3, 4, 5]) assert.ok(throughLeaves(w, -3, y, 0, 3, y, 0));
  }
});
function bakedColours(k: Kit) {
  const { pos, nor, col } = run(bake(k.done()));
  // Look inside the quads, away from the tiny lap along their edges.
  return function (x: number, y: number, z: number, axis: number) {
    const out = [];
    for (let i = 0; i < pos.length / 3; i += 4) {
      if (nor[i * 4 + axis] !== 127) continue;
      if ([x, y, z].every((v, j) => {
        const a = pos[i * 3 + j], b = pos[i * 3 + j + 6];
        return v >= Math.min(a, b) && v <= Math.max(a, b);
      })) out.push([...col.slice(i * 4, i * 4 + 3)]);
    }
    return out;
  };
}

test('masonry lines up across a split in the wall and leaves the doorway clear', () => {
  const k = new Kit({ name: 't', w: 20, d: 20 });
  k.zone(6, 0, 6, 3, 3);
  k.wall('z', -0.2, 0, 8, 3, [[0, 1.7, 0, 2.3]], '#aca699', 0, 0.4, '#fff', 'stone');
  const colours = bakedColours(k);
  assert.deepEqual(colours(0, 1.5, 0, 0), []);
  // The lintel ends at -1. The same stone crosses the join at -0.85 above it.
  const left = colours(0, 2.59, -0.97, 0);
  assert.equal(left.length, 1);
  assert.deepEqual(colours(0, 2.59, -0.73, 0), left);
  assert.notDeepEqual(colours(0, 2.59, -1.4, 0), left);
});

test('a flush trim and the wall behind it draw just one surface, including over a step', () => {
  const k = new Kit({ name: 't', w: 20, d: 20 });
  k.zone(6, 0, 6, 3, 3);
  k.dig(-2, -1, -1, 0, 2, '#00f');
  k.deco(1, 1, 0.2, '#0f0', 0, 1, -0.1);
  k.box(4, 2, 1, '#f00', 0, 0, -0.5);
  k.barrier(4, 2, 1, 0, 0, -0.5);
  const colours = bakedColours(k);
  assert.deepEqual(colours(0.21, 1.37, 0, 2), [[0, 65535, 0]]);
  assert.deepEqual(colours(1.23, 1.37, 0, 2), [[65535, 0, 0]]);
  assert.deepEqual(colours(-1.33, 2, -0.43, 1), [[0, 0, 65535]]);
  assert.deepEqual(colours(-1.33, 1.81, 0, 2), [[0, 0, 65535]]);
});
test('surroundings change nothing that is played on', () => {
  const [a, b] = [undefined, valley].map(s => buildLevel(bare(s)));
  assert.deepEqual(a.terrain, b.terrain); assert.deepEqual(a.boxes.filter(q => !q.deco), b.boxes.filter(q => !q.deco));
});
test('a creek that leaves the map runs on beyond it', () => {
  const l = bare(valley); l.pieces.push({ piece: 'creek', x: 0, z: 0, set: { course: [[-63, 0], [63, 0]] } });
  const c = countryOf(buildLevel(l))!;
  for (const x of [63.5, 70, 100]) for (const s of [-1, 1]) { let low = 9; for (let z = -20; z <= 20; z++) low = Math.min(low, c.height(s * x, z)); assert.ok(low < -0.6, `${s * x}: ${low}`); }
});
test('landmarks are local to the level and transform as a unit in map coordinates', () => {
  const make = (h: number) => buildLevel(bare({
    ...valley, base: 'city', thick: 0,
    models: { beacon: { blocks: [[3, 1, 0, 4, h, 2, '#ffaa55', true]] } },
    features: [{ kind: 'landmark', model: 'beacon', x: 100, z: 20, y: 5, turn: 1, scale: 2 }],
  }, 160, 80));
  for (const h of [4, 8]) {
    const v = run(vistaOf(make(h)));
    const corners = new Set<string>();
    for (const { light, pos } of v.parts) for (let i = 0; i < pos.length / 3; i++) {
      if (light[4 * i + 3] === 0) corners.add(pos.slice(i * 3, i * 3 + 3).join());
    }
    assert.deepEqual(corners, new Set([98, 102].flatMap(x => [7, 7 + h * 2].flatMap(y => [22, 30].map(z => [x, y, z].join())))));
  }
});
test('the judge reports bad scenery before drawing it', () => {
  const check = (changes: object) => faults(bare({ ...valley, ...changes })).join();
  assert.match(check({ base: 'moon' }), /surroundings.base/);
  assert.match(check({ features: [{ kind: 'river', w: 3, course: [[1, 2]] }] }), /features.0.course/);
  assert.match(check({ features: [{ kind: 'landmark', model: 'missing', x: 0, z: 80 }] }), /no model called missing/);
  assert.match(check({ models: { hut: { blocks: [[1, 0, 0, -2, 1, 2, '#ffaa55']] } } }), /models.hut.blocks/);
});
