// node scripts/splashdown-island/neighbours.mjs [cinder|parrot]
// Build the named maps (by default both), survey their playable ground and refresh the profiles seen from the others.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { buildLevel } from '../../engine/level.ts';
import { charted } from '../../games/splashdown/chart.ts';
import { ISLAND, MAPS } from '../../games/splashdown/maps.ts';
import { standsOf } from '../../games/splashdown/parklife/stand.ts';
import { catalogue } from '../../games/splashdown/pieces/index.ts';
import { parks } from './lookouts.mjs';
import { clearings, finds, survey } from './survey.mjs';

export function populate({ level, places }) {
  assert(
    places.some(p => !p.sea),
    'No places ashore',
  );
  assert.equal(new Set(places.map(p => p.name)).size, places.length);
  const chart = { places: places.map(({ name, x, z, r, sea, like }) => ({ name, x, z, r, sea, like })) };
  const w = charted(buildLevel(level, catalogue), { ...level, chart: { ...chart, loot: [], clearings: [] } });
  const surveyOf = survey(w);
  chart.loot = finds(surveyOf.floors, places);
  chart.clearings = clearings(w, surveyOf, chart.loot);
  assert(chart.loot.length >= 200 && chart.clearings.length >= 32);
  chart.park = parks(w, surveyOf.floors, chart);
  charted(w, { ...level, chart });
  assert(standsOf(w).every(Boolean), 'An activity is blocked');
  console.log(
    '  supply drops:',
    chart.clearings.length,
    'activities:',
    Object.entries(chart.park)
      .map(([k, v]) => k + ' ' + v.length)
      .join(', '),
  );
  return { ...level, chart };
}

if (import.meta.main) {
  const maps = MAPS.filter((_, i) => i !== ISLAND);
  const which = process.argv.slice(2);
  for (const name of which)
    assert(
      maps.some(m => m.file === name),
      'Unknown map: ' + name,
    );
  for (const { file, name } of maps) {
    if (which.length && !which.includes(file)) continue;
    const { make } = await import(`./${file}.mjs`);
    console.log(name);
    const level = populate(make());
    assert.equal(level.name, name);
    writeFileSync(new URL(`../../games/splashdown/levels/${file}.json`, import.meta.url), JSON.stringify(level) + '\n');
  }
  await import('./coasts.mjs');
}
