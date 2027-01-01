import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartOf } from './chart.ts';
import { SET } from './band/company.ts';
import { KINDS } from './band/kinds.ts';
import { ROOM as BAND_ROOM } from './band/places.ts';
import { ROOM, standsOf } from './parklife/stand.ts';
import { island } from './island.ts';
import { grown, rootRadius } from './forage/place.ts';
import { HAT_ROOM } from './wardrobe/homes.ts';
import { ebb, FALL, tidalWater } from './events/keys.ts';
import { MAPS, CINDER, PARROT, ISLAND } from './maps.ts';
import {
  allSeasons,
  bareGround,
  clearCast,
  fitsKite,
  fitsSpring,
  fitsStall,
  offRoad,
} from '../../scripts/splashdown-island/bare.ts';
import { HIGH, layout } from './drops/supply.ts';
import { floats, level } from './parklife/ground.ts';
import { hasRailway } from './railway/line.ts';
import { defaults } from './rules.ts';
import { namesOf, stock } from './stock.ts';
import { seeded, setup } from './testing.ts';
import { REGIONS, regionsOf } from './sound/regions.ts';
import { GRASS, ROCK, SAND, WOODS, landOf } from './wildlife/land.ts';
import { HALF } from '../../engine/numbers.ts';
import { cast, groundAt, waterAt, type World } from '../../engine/world.ts';

test('three rooms keep their own scenery, finds and activities through the opening', () => {
  assert.equal(defaults().map, ISLAND);
  const rooms = MAPS.map((_, map) => setup({ map, fill: 1 }, 1, 5, true));
  for (const [map, { m, go }] of rooms.entries()) {
    const world = island(map);
    const chart = chartOf(m.world);
    assert.equal(m.world.name, MAPS[map].name);
    assert.equal(chart, chartOf(world));
    assert.equal(chart.home, map === ISLAND);
    const regions = regionsOf(m.world);
    assert.equal(regions === REGIONS, map === ISLAND);
    assert.ok(new Set(regions.map(r => r.is)).size >= 6);
    const land = landOf(m.world);
    for (const kind of [GRASS, ROCK, SAND, WOODS]) assert.ok(land.of.includes(kind));
    assert.equal(hasRailway(m.world), map === ISLAND);
    assert.equal(m.view().rails.length > 0, map === ISLAND);
    assert.equal(m.view().loot.length, chart.loot.length);
    assert.ok(chart.loot.length >= 200);
    assert.ok(chart.clearings.length >= 32);
    assert.ok(chart.ashore.length >= 12);
    assert.ok(standsOf(m.world).filter(Boolean).length >= 40);
    go(0.5);
    assert.equal(chartOf(m.world), chart);
  }
  assert.equal(new Set(rooms.map(({ m }) => chartOf(m.world))).size, MAPS.length);
});

// Start under the object so its own collider cannot hold it up. The paving in the drowned ruins and
// Rumble Station is visible but thin enough to have no collision box.
function floorAt(w: World, x: number, y: number, z: number) {
  if (cast(w, x, y - 1e-5, z, 0, -1, 0, 0.02)) return true;
  return w.boxes.some(b => {
    if (!b.deco || b.hide || b.rx || b.rz || Math.abs(b.y1 - y) > 0.001) return false;
    const dx = x - (b.x0 + b.x1) / 2;
    const dz = z - (b.z0 + b.z1) / 2;
    const c = Math.cos(b.ry ?? 0);
    const s = Math.sin(b.ry ?? 0);
    return Math.abs(dx * c - dz * s) <= (b.x1 - b.x0) / 2 && Math.abs(dx * s + dz * c) <= (b.z1 - b.z0) / 2;
  });
}

test('joining after snow, lava or low tide leaves the same equipment on the map', () => {
  const peak = island(CINDER);
  const high = Float64Array.from(peak.terrain.h, y => y + 0.5);
  assert.deepEqual(standsOf({ ...peak, high }), standsOf(peak));

  const keys = island(PARROT);
  const tide = { ...keys, under: keys, ...tidalWater(keys) };
  ebb(tide, -FALL);
  assert.deepEqual(standsOf(tide), standsOf(keys));
  assert.equal(tide.deeps[0].y, keys.deeps![0].y - FALL);
});

test('park activities, instruments, hat stands and plants leave each other room', () => {
  // Include the rosehip on a steel pan, the hat stand in the cave mushrooms and the guitar on a pier.
  for (const [map, seed] of [
    [ISLAND, 7],
    [ISLAND, 8],
    [ISLAND, 13],
    [CINDER, 10],
    [CINDER, 14],
    [CINDER, 62],
    [PARROT, 6],
    [PARROT, 51],
  ]) {
    const { m } = setup({ map, fill: 1 }, 1, seed, true);
    const { band, park, stands, forage } = m.view();
    const sites = standsOf(m.world);
    const used: { x: number; z: number; r: number }[] = [];
    for (let i = 0; i < band.set.length; i += SET) {
      used.push({ x: band.set[i + 1] / 100, z: band.set[i + 3] / 100, r: BAND_ROOM[KINDS[band.set[i]]] });
    }
    const clear = (x: number, z: number, r: number) => used.every(p => Math.hypot(p.x - x, p.z - z) >= p.r + r - 0.01);
    for (const n of park) {
      const s = sites[n]!;
      assert.ok(clear(s.x, s.z, ROOM[s.kind]), `instrument at ${s.kind} on ${m.world.name}`);
      used.push({ ...s, r: ROOM[s.kind] });
    }
    used.push(...(m.world.posts ?? []));
    for (let i = 0; i < stands.length; i += 3) {
      assert.ok(clear(stands[i], stands[i + 2], HAT_ROOM), `blocked hat stand on ${m.world.name}`);
      used.push({ x: stands[i], z: stands[i + 2], r: HAT_ROOM });
    }
    for (const g of grown(landOf(m.world), forage)) {
      assert.ok(clear(g.x, g.z, rootRadius(g.kind)), `blocked plant at ${g.x}, ${g.z} on ${m.world.name}`);
    }
  }
});

for (const [map, { name }] of MAPS.entries()) {
  test(name + ' keeps rods, lines and floats clear of buildings and moored boats', () => {
    const w = island(map);
    const clear = clearCast(w);
    for (const [x, y, z, yaw, , out] of chartOf(w).park.RODS) {
      const f = floats(w, { x, y, z, yaw, out });
      assert.ok(f && clear({ x, y, z, yaw }, f), `obstructed cast from ${x}, ${y}, ${z}`);
    }
  });

  test(name + ' keeps camps off the roads and leaves room for the springs and kite stands', () => {
    const w = island(map);
    const park = chartOf(w).park;
    assert.ok(standsOf(w).every(Boolean), 'a site no longer works in play');
    // A stricter check should find another site instead of silently dropping an activity.
    const minimum =
      map === ISLAND
        ? { RODS: 33, VIEWERS: 14, FIRES: 12, SPRINGS: 10, STALLS: 10, KITES: 9 }
        : { RODS: map === CINDER ? 30 : 27, VIEWERS: 12, FIRES: 16, SPRINGS: 8, STALLS: 10, KITES: 10 };
    for (const key of Object.keys(minimum) as (keyof typeof minimum)[]) {
      assert.ok(park[key].length >= minimum[key], `missing sites for ${key}`);
    }
    const { SPRINGS, FIRES, STALLS, KITES } = park;
    for (const [group, radius] of [
      [SPRINGS, 2.6],
      [FIRES, 2.2],
      [STALLS, 1.6],
      [KITES, 1.4],
    ] as const) {
      for (const [x, y, z] of group) {
        assert.ok(offRoad(w, { x, y, z }, radius), `activity in the road at ${x}, ${y}, ${z}`);
      }
    }
    for (const [x, y, z] of SPRINGS) {
      assert.ok(fitsSpring(w, { x, y, z }), `obstructed spring at ${x}, ${y}, ${z}`);
    }
    const bare = bareGround(w, map === ISLAND ? allSeasons(w) : []);
    for (const [x, y, z] of STALLS) {
      assert.ok(fitsStall(w, bare, { x, y, z }), `obstructed lemonade stall at ${x}, ${y}, ${z}`);
    }
    for (const [x, y, z] of KITES) {
      assert.ok(fitsKite(w, bare, { x, y, z }), `obstructed kite stand at ${x}, ${y}, ${z}`);
    }
  });

  test(name + ' leaves room for the moving caps of the bounce mushrooms', () => {
    const w = island(map);
    for (const { x, y, z, kind, is } of w.marks ?? []) {
      if (kind !== 'bounce' || is === 'raft') continue;
      // The cap in rides/models.ts starts 64 cm below the bounce point and extends 2.34 m to each side.
      const obstruction = w.boxes.find(
        b =>
          !b.hide &&
          !b.deco &&
          b.y0 < y + 2 &&
          b.y1 > y - 0.65 &&
          Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1)) < 2.34,
      );
      assert.ok(!obstruction, `something in the cap at ${x}, ${y}, ${z}`);
    }
  });

  test(name + ' has a clear, level floor for solo spawns, pickups and opened supply crates', () => {
    const w = island(map);
    const { loot, clearings } = chartOf(w);
    const bare = bareGround(w, map === ISLAND ? allSeasons(w) : []);
    const supported = ([x, y, z]: readonly [number, number, number], r: number) => {
      assert.ok(level(w, { x, y, z }, r), `uneven floor at ${x}, ${y}, ${z} within ${r} m`);
      assert.ok(bare({ x, y, z }, r), `scenery in the way at ${x}, ${y}, ${z}`);
    };
    for (const { x, y, z } of w.scattered) supported([x, y, z], HALF);
    for (const p of loot) supported(p, 0.65);
    for (const p of clearings) {
      supported(p, 2.2);
      const [x, y, z] = p;
      assert.ok(bare({ x, y, z }, 0.8, HIGH), `blocked supply drop at ${x}, ${y}, ${z}`);
      for (const item of layout([...p])) supported(item, 0.65);
    }
  });

  test(name + ' puts treasure on its floor and leaves room to open chests', () => {
    const w = island(map);
    const bare = bareGround(w, map === ISLAND ? allSeasons(w) : []);
    for (const m of w.marks ?? []) {
      const { kind, x, y, z, yaw } = m;
      if (kind !== 'loot' && kind !== 'chest') continue;
      if (kind === 'loot') {
        for (let i = 0; i < 8; i++) {
          const angle = (i * Math.PI) / 4;
          const u = x + Math.cos(angle) * 0.64;
          const v = z + Math.sin(angle) * 0.64;
          assert.ok(groundAt(w, u, v) <= y + 0.01 && floorAt(w, u, y, v), `unsupported find at ${x}, ${y}, ${z}`);
        }
        assert.ok(bare(m, 0.5, 1.4), `buried find at ${x}, ${y}, ${z}`);
      } else {
        for (const a of [-0.62, 0.62]) {
          for (const b of [-0.37, 0.37]) {
            const u = x + Math.cos(yaw) * a + Math.sin(yaw) * b;
            const v = z - Math.sin(yaw) * a + Math.cos(yaw) * b;
            assert.ok(groundAt(w, u, v) <= y + 0.01, `chest in the bank at ${x}, ${y}, ${z}`);
            assert.ok(floorAt(w, u, y, v), `unsupported chest at ${x}, ${y}, ${z}`);
          }
        }
        // Test both ends, above any floor trim or carpet.
        for (const side of [-0.26, 0.26]) {
          const end = { x: x + Math.cos(yaw) * side, y: y + 0.11, z: z - Math.sin(yaw) * side };
          assert.ok(bare(end, 0.34, 0.68), `scenery in a chest at ${x}, ${y}, ${z}`);
        }
      }
    }
  });
}

for (const map of [CINDER, PARROT]) {
  const here = MAPS[map];
  test(here.name + ' has dry supplies, the finds advertised on its map and views of both neighbours', () => {
    const w = island(map);
    const chart = chartOf(w);
    for (const [x, y, z] of [...chart.loot, ...chart.clearings]) {
      assert.equal(waterAt(w, x, y + 0.05, z), undefined);
    }
    const menu = namesOf(chart);
    const stockpile = stock(Array(chart.loot.length).fill(0), seeded(7), chart);
    for (const [i, p] of chart.places.entries()) {
      if (!menu[i].note) continue;
      assert.ok(!p.sea);
      const n = chart.loot.filter(([x, , z], j) => stockpile[j] && Math.hypot(x - p.x, z - p.z) <= p.r).length;
      assert.ok(n >= 2, p.name + ' has ' + n + ' of its specialty');
    }
    for (const there of MAPS) {
      if (there === here) continue;
      const views = chart.park.VIEWERS.filter(
        ([x, , z, yaw]) => Math.cos(yaw - Math.atan2(x + here.x - there.x, z + here.z - there.z)) > 0.99999,
      );
      assert.ok(views.length >= 3, 'looking from ' + here.name + ' to ' + there.name);
    }
  });
}
