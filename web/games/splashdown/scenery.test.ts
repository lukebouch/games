// Check the finished maps. The ground at a prop's origin can be level while its other end hangs over a cliff.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Kit, spin } from '../../engine/kit.ts';
import { extent } from '../../scripts/splashdown-island/bare.ts';
import { kitOptions, standing, type Level } from '../../engine/level.ts';
import { type Box, cast } from '../../engine/world.ts';
import { CINDER, ISLAND, MAPS } from './maps.ts';
import { pieceOf } from './pieces/index.ts';
import { cleared } from './visitors/grounds.ts';

const beach = new Set(['beach-huts', 'beach-umbrella', 'giant-nest', 'outrigger', 'canoe']);
const grounded = new Set([
  ...beach,
  'steamer-wreck',
  'thatch-hut',
  'standing-stones',
  'totem-pole',
  'flying-saucer',
  'obsidian-shards',
  'fir',
  'birch',
  'dwarf-pine',
  'sagebrush',
  'twisted-tree',
  'street-lamp',
  'lantern-line',
  'stone-turtle',
  'park-house',
  'graves',
  'railway-station',
  'ore-train',
  'park-sign',
  'fish-auction',
  'zip-landing',
  'backstop',
  'vegetable-patch',
  'station-wagon',
  'school-bus',
  'barrel-store',
  'midway-planter',
]);

// Keep the boxes of the pieces under test after placement and rotation.
function* build(index: number, wanted: Set<string>) {
  const source = JSON.parse(readFileSync(new URL(`levels/${MAPS[index].file}.json`, import.meta.url), 'utf8')) as Level;
  const level = index === ISLAND ? cleared(source) : source;
  const k = new Kit(kitOptions(level));
  for (const p of level.pieces.toSorted((a, b) => pieceOf(a.piece).phase - pieceOf(b.piece).phase)) {
    const piece = pieceOf(p.piece);
    const y = standing(k, p, piece);
    const start = k.boxes.length;
    k.placed(p.x, y, p.z, p.turn ?? 0, () => piece.build(k, p.set));
    if (wanted.has(p.piece)) yield { k, p, y, boxes: k.boxes.slice(start) };
  }
}

const epsilon = 1e-6;
for (const [index, map] of MAPS.entries()) {
  test(`${map.name} has solid ground under buildings, lamps and beach furniture`, () => {
    const parts = [...build(index, grounded)];
    // Close the cave roofs. These and the jetties can also carry buildings.
    const w = parts[0].k.done();
    const problems = new Set<string>();
    for (const { k, p, y, boxes } of parts) {
      const name = `${p.piece} at ${p.x}, ${p.z}`;
      if (beach.has(p.piece) && y < 0) problems.add(`${name} under water`);
      for (const b of boxes) {
        if (b.deco || b.hide || b.y0 > y + epsilon || b.y1 < y) continue;
        for (let x = Math.floor(b.x0 + epsilon); x < b.x1 - epsilon; x++) {
          for (let z = Math.floor(b.z0 + epsilon); z < b.z1 - epsilon; z++) {
            // surface() still describes the hill at an open cave mouth.
            const h = k.height(x, z);
            if (h < b.y0 - epsilon) {
              const u = (Math.max(x, b.x0) + Math.min(x + 1, b.x1)) / 2;
              const v = (Math.max(z, b.z0) + Math.min(z + 1, b.z1)) / 2;
              if (!cast(w, u, b.y0 - epsilon, v, 0, -1, 0, 0.001)) problems.add(`${name} above ground`);
            }
            if (beach.has(p.piece) && h > y + epsilon) problems.add(`${name} buried`);
          }
        }
      }
    }
    assert.deepEqual([...problems], []);
  });
}

const decks = new Set([
  'boat-dock',
  'stilt-house',
  'plank-walk',
  'rim-bridge',
  'basalt-bridge',
  'log-bridge',
  'park-covered-bridge',
]);
for (const [index, map] of MAPS.entries()) {
  test(`${map.name} keeps banks below the boards and within a step of every bridge and dock`, () => {
    const parts = [...build(index, decks)];
    const w = parts[0].k.done();
    // Even a sliver of a board across another one at the same level can flicker when seen from the shore.
    const boards = parts
      .filter(({ p }) => p.piece === 'plank-walk' || p.piece === 'stilt-house')
      .flatMap(({ y, boxes }) => boxes.filter(b => !b.hide && b.y0 <= y && b.y1 >= y && b.y1 < y + 0.1))
      .map(extent);
    for (const [i, b] of boards.entries()) {
      for (let j = 0; j < i; j++) {
        const a = boards[j];
        if (Math.abs(a.y1 - b.y1) > epsilon) continue;
        const dx = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
        const dz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
        assert.ok(dx < epsilon || dz < epsilon, `overlapping planks at ${b.x0}, ${b.z0}`);
      }
    }
    for (const { k, p, y, boxes } of parts) {
      const name = `${p.piece} at ${p.x}, ${p.z}`;
      // A winding walkway has several slabs. Check even the last fraction of a cell at either edge.
      for (const b of boxes) {
        if (b.deco || b.hide || b.y0 >= y || b.y1 !== y || b.x1 - b.x0 < 1 || b.z1 - b.z0 < 1) continue;
        for (let x = Math.floor(b.x0 + epsilon); x < b.x1 - epsilon; x++) {
          for (let z = Math.floor(b.z0 + epsilon); z < b.z1 - epsilon; z++) {
            assert.ok(k.height(x, z) < y, `ground through ${name} at ${x}, ${z}`);
          }
        }
      }
      if (p.piece === 'rim-bridge') assert.ok(k.height(p.x, p.z) < y - 3, `filled notch at ${name}`);
      const dock = p.piece === 'boat-dock';
      if (!dock && !p.piece.endsWith('-bridge')) continue;
      const half = Number(p.set?.l) / 2;
      for (const end of dock ? [-1] : [-1, 1]) {
        const d = end * (half + 0.15);
        const [dx, dz] = spin(dock ? 0 : d, dock ? d : 0, p.turn ?? 0);
        // A cave roof can carry the road even if the cave floor is a long way down.
        const hit = cast(w, p.x + dx, y + 1, p.z + dz, 0, -1, 0, 1.51);
        assert.ok(hit && Math.abs(hit.y - y) <= 0.51, `missing approach to ${name} at end ${end}`);
      }
    }
  });
}

test('Cinder Peak has one deck at each crossing and the lava stays below it', () => {
  const parts = [...build(CINDER, new Set(['basalt-bridge', 'rim-bridge', 'lava-flow']))];
  const lava = parts.filter(({ p }) => p.piece === 'lava-flow').flatMap(({ boxes }) => boxes);
  const roads = parts.filter(({ p }) => p.piece === 'basalt-bridge');
  const ropes = parts.filter(({ p }) => p.piece === 'rim-bridge').flatMap(({ boxes }) => boxes);
  assert.ok(roads.length && lava.length && ropes.length);
  for (const { p, boxes } of roads) {
    const deck = boxes[0];
    const crosses = (b: Box) => b.x0 < deck.x1 && b.x1 > deck.x0 && b.z0 < deck.z1 && b.z1 > deck.z0;
    assert.ok(!ropes.some(crosses), `second bridge at ${p.x}, ${p.z}`);
    assert.ok(!lava.some(b => crosses(b) && b.y1 >= deck.y1), `lava on the road at ${p.x}, ${p.z}`);
  }
});

test('entrances stay open through the walls, siding and furniture', () => {
  // Non-solid decoration can still make an open doorway look closed.
  class Entrances extends Kit {
    doors: { x: number; y: number; z: number; dx: number; dz: number }[] = [];
    override wall(...args: Parameters<Kit['wall']>) {
      const [axis, x, z, , , openings = [], , y = 0, t = 0.4] = args;
      for (const [at, width, bottom, top] of openings) {
        if (bottom > 0.2 || top - bottom < 1.8) continue;
        const along = axis === 'x';
        const half = width / 2 - 0.1;
        const across = t / 2 + 0.09;
        this.doors.push({
          x: x + (along ? at : 0),
          y: y + bottom,
          z: z + (along ? 0 : at),
          dx: along ? half : across,
          dz: along ? across : half,
        });
      }
      super.wall(...args);
    }
  }
  for (const name of [
    'sea-fort',
    'glass-hall',
    'stilt-house',
    'motor-court',
    'gun-battery',
    'gas-station',
    'school-bus',
    'crashed-plane',
    'submarine',
  ]) {
    const k = new Entrances({ name, w: 80, d: 80 });
    k.form(0, () => 0);
    k.placed(0, 0, 0, 0, () => pieceOf(name).build(k));
    assert.ok(k.doors.length, name);
    for (const { x, y, z, dx, dz } of k.doors) {
      const blocked = k.boxes.some(
        b =>
          !b.hide &&
          b.y1 > y + 0.1 &&
          b.y0 < y + 1.8 &&
          b.x0 < x + dx &&
          b.x1 > x - dx &&
          b.z0 < z + dz &&
          b.z1 > z - dz,
      );
      assert.ok(!blocked, `door in ${name} at ${x}, ${y}, ${z}`);
    }
  }
});

test('the parked ore train has a rail under every wheel', () => {
  const parts = [...build(ISLAND, new Set(['ore-train', 'railroad']))];
  const train = parts.find(({ p }) => p.piece === 'ore-train');
  assert.ok(train);
  const rails = parts.filter(({ p }) => p.piece === 'railroad').flatMap(({ boxes }) => boxes);
  // The wheels are made of crossing, tilted bars. At each axle end take the lowest corner of them all.
  const wheels = new Map<string, { x: number; z: number; bottom: number }>();
  for (const b of train.boxes) {
    if (!b.rz || b.y0 > train.y + 1) continue;
    const x = (b.x0 + b.x1) / 2;
    const z = (b.z0 + b.z1) / 2;
    const key = x.toFixed(3) + ',' + z.toFixed(3);
    const span = Math.abs(Math.sin(b.rz)) * (b.x1 - b.x0) + Math.abs(Math.cos(b.rz)) * (b.y1 - b.y0);
    const bottom = (b.y0 + b.y1 - span) / 2;
    if (bottom < (wheels.get(key)?.bottom ?? Infinity)) wheels.set(key, { x, z, bottom });
  }
  assert.ok(wheels.size > 0);
  for (const { x, z, bottom } of wheels.values())
    assert.ok(
      rails.some(b => b.x0 <= x && b.x1 >= x && b.z0 <= z && b.z1 >= z && !b.rz && Math.abs(b.y1 - bottom) < 0.01),
      `wheel off the track at ${x}, ${z}`,
    );
});
