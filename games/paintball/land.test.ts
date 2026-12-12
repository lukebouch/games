import test from 'node:test';
import assert from 'node:assert/strict';
import { bake } from './bake.ts';
import { Kit } from './kit.ts';
import { countryOf, vistaOf } from './land.ts';
import { buildLevel, type Level } from './level.ts';
import { faults } from './faults.ts';
import { PLACES, type Surroundings } from './surroundings.ts';

const bare = (surroundings: Surroundings | undefined, w = 126, d = 110): Level => ({ name: 't', w, d, surroundings, pieces: [{ piece: 'hill-zone', x: 0, z: 0 }] });
const run = <T>(g: Generator<number, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

for (const id of Object.keys(PLACES) as Surroundings[]) for (const [w, d] of [[126, 110], [128, 112], [40, 60], [200, 90]]) test(`${id} keeps off a map of ${w} by ${d}, and meets it level`, () => {
  const world = buildLevel(bare(id, w, d)), c = countryOf(world)!, v = run(vistaOf(world));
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
test('a flush trim and the wall behind it draw just one surface, including over a step', () => {
  const k = new Kit({ name: 't', w: 20, d: 20 });
  k.zone(6, 0, 6, 3, 3);
  k.dig(-2, -1, -1, 0, 2, '#00f');
  k.deco(1, 1, 0.2, '#0f0', 0, 1, -0.1);
  k.box(4, 2, 1, '#f00', 0, 0, -0.5);
  k.barrier(4, 2, 1, 0, 0, -0.5);
  const { pos, nor, col } = run(bake(k.done()));
  // Look inside the quads, away from the tiny lap along their edges.
  function colours(x: number, y: number, z: number, axis: number) {
    const out = [];
    for (let i = 0; i < pos.length / 3; i += 4) {
      if (nor[i * 4 + axis] !== 127) continue;
      if ([x, y, z].every((v, j) => {
        const a = pos[i * 3 + j], b = pos[i * 3 + j + 6];
        return v >= Math.min(a, b) && v <= Math.max(a, b);
      })) out.push([...col.slice(i * 4, i * 4 + 3)]);
    }
    return out;
  }
  assert.deepEqual(colours(0.21, 1.37, 0, 2), [[0, 65535, 0]]);
  assert.deepEqual(colours(1.23, 1.37, 0, 2), [[65535, 0, 0]]);
  assert.deepEqual(colours(-1.33, 2, -0.43, 1), [[0, 0, 65535]]);
  assert.deepEqual(colours(-1.33, 1.81, 0, 2), [[0, 0, 65535]]);
});
test('surroundings change nothing that is played on', () => {
  const [a, b] = [undefined, 'alpine' as const].map(s => buildLevel(bare(s)));
  assert.deepEqual(a.terrain, b.terrain); assert.deepEqual(a.boxes.filter(q => !q.deco), b.boxes.filter(q => !q.deco));
});
test('a creek that leaves the map runs on beyond it', () => {
  const l = bare('valley'); l.pieces.push({ piece: 'creek', x: 0, z: 0, set: { course: [[-63, 0], [63, 0]] } });
  const c = countryOf(buildLevel(l))!;
  for (const x of [63.5, 70, 100]) for (const s of [-1, 1]) { let low = 9; for (let z = -20; z <= 20; z++) low = Math.min(low, c.height(s * x, z)); assert.ok(low < -0.6, `${s * x}: ${low}`); }
});
test('they are checked', () => {
  assert.match(faults({ ...bare('valley'), surroundings: 'moon' as Surroundings }).join(), /no surroundings called moon/);
  assert.ok(buildLevel({ ...bare('valley'), surroundings: 'moon' as Surroundings }));
});
