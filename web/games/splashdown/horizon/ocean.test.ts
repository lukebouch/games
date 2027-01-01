import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gzipSync } from 'node:zlib';
import { facing, farOf } from '../../../engine/far/far.ts';
import { countryOf } from '../../../engine/land.ts';
import { surroundings } from '../../../engine/surroundings.ts';
import { finish } from '../../../kit/steps.ts';
import { island } from '../island.ts';
import { MAPS } from '../maps.ts';
import profiles from './coasts.json' with { type: 'json' };
import { LANES, WHALES, along } from './routes.ts';

test('the open sea continues around every corner of all three maps', () => {
  for (const [map, { name }] of MAPS.entries()) {
    const w = island(map);
    const coast = countryOf(w)!;
    for (const east of [-1, 1])
      for (const south of [-1, 1]) {
        for (let i = 0.5; i < 16; i++)
          for (let j = 0.5; j < 16; j++) {
            const x = east * (w.w / 2 + i);
            const z = south * (w.d / 2 + j);
            assert.ok(coast.block(x, z, 1) < coast.ground.water, `${name} has land at ${x}, ${z}`);
          }
      }
  }
});

test('every shore sees the other two in their true positions, facing the same way', () => {
  for (const [map, here] of MAPS.entries()) {
    const land = island(map).backdrop!.land!;
    const { origin, seen } = surroundings.parse(land).far!;
    assert.deepEqual(origin, { x: here.x, z: here.z });
    const coasts = seen.filter(f => f.kind === 'coast');
    assert.equal(coasts.length, MAPS.length - 1);
    for (const there of MAPS) {
      if (there === here) continue;
      const coast = coasts.find(f => f.x === there.x && f.z === there.z);
      assert.ok(coast, here.name + ' to ' + there.name);
      assert.equal(facing(coast), 0);
      assert.equal(coast.cells, profiles[there.file].cells);
    }
    const first = coasts[0];
    for (const cells of ['bad data', 'AA==', 'AP8A/wD/AP8=']) {
      const broken = { ...first, cells, cols: 2 };
      assert.ok(!surroundings.safeParse({ ...land, far: { ...land.far, seen: [broken] } }).success);
    }
  }
});

test('all three profiles stay small, and the two in view fit the original horizon budget', () => {
  const bytes = gzipSync(JSON.stringify(profiles)).length;
  assert.ok(bytes < 25 * 1024, bytes + ' bytes compressed');
  for (const [map, here] of MAPS.entries()) {
    const land = island(map).backdrop!.land!;
    const sun = [-0.4, 0.72, 0.57] as const;
    const full = finish(farOf(land, sun));
    const coasts = land.far!.seen.filter(f => f.kind === 'coast');
    const only = finish(farOf({ ...land, far: { ...land.far!, seen: coasts } }, sun));
    const count = (meshes: typeof full) => meshes.reduce((n, m) => n + m.pos.length / 12, 0);
    assert.ok(full.length <= 8);
    assert.ok(count(full) < 125_000, here.name + ': ' + count(full) + ' horizon faces');
    assert.ok(count(only) < 16_000, here.name + ': ' + count(only) + ' faces for both neighbours');
  }
});

test('both ends of every ship and all the whales clear every playable map', () => {
  for (const [i, map] of MAPS.entries()) {
    const { w, d } = island(i);
    const off = (x: number, z: number) => Math.max(Math.abs(x - map.x) - w / 2, Math.abs(z - map.z) - d / 2);
    const at = { x: 0, z: 0, yaw: 0 };
    for (const l of LANES) {
      if (l.y) continue;
      for (let s = 0; s < l.way.length; s += 4) {
        along(l.way, s, at);
        for (const k of [-l.long / 2, 0, l.long / 2]) {
          const dist = off(at.x + Math.sin(at.yaw) * k, at.z + Math.cos(at.yaw) * k);
          assert.ok(dist > 20, l.kind + ' at ' + map.name);
        }
      }
    }
    for (const w of WHALES) assert.ok(off(w.x, w.z) > 20, 'whale at ' + map.name);
  }
});
