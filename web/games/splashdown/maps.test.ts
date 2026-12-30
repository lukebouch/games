import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartOf } from './chart.ts';
import { island } from './island.ts';
import { MAPS, CINDER, PARROT, ISLAND } from './maps.ts';
import { standsOf } from './parklife/stand.ts';
import { hasRailway } from './railway/line.ts';
import { defaults } from './rules.ts';
import { namesOf, stock } from './stock.ts';
import { seeded, setup } from './testing.ts';
import { REGIONS, regionsOf } from './sound/regions.ts';
import { GRASS, ROCK, SAND, WOODS, landOf } from './wildlife/land.ts';
import { waterAt } from '../../engine/world.ts';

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
