import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bake } from './bake.ts';
import { type Daylight, DENSITY, FIELDS, fieldParts, layout } from './daylight.ts';
import { FILES } from './maps/files.ts';
import { worldOf } from './maps/index.ts';
import { byDay } from './night.ts';

for (const file of FIELDS) test(file + ' daylight matches the live field', () => {
  const data: Daylight = JSON.parse(readFileSync(new URL(`./maps/light/daylight-${file}.json`, import.meta.url), 'utf8'));
  const w = byDay(worldOf(FILES.indexOf(file))), it = bake(w, true);
  let r = it.next();
  while (!r.done) r = it.next();
  const { solid, near, mid } = fieldParts(w, r.value);
  const parts = [...solid, ...near, ...mid];
  assert.equal(data.layout, layout(parts), `Run npm run daylight -- ${file}`);
  assert.equal(Buffer.from(data.surfaces, 'base64').length, parts.reduce((n, g) => n + g.getAttribute('position').count * 3, 0));
  assert.equal(Buffer.from(data.ground, 'base64').length, w.w * w.d * DENSITY ** 2 * 4);
});
