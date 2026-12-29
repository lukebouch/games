import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bake } from '../../engine/bake.ts';
import { type Daylight, DENSITY, fieldParts, layout } from '../../engine/daylight.ts';
import { FILES } from './maps/files.ts';
import { worldOf } from './maps/index.ts';
import { byDay } from '../../engine/lamps.ts';
import { finish } from './testing.ts';

for (const [id, file] of FILES.entries()) {
  test(file + ' daylight matches the live field', () => {
    const data: Daylight = JSON.parse(
      readFileSync(new URL(`./maps/light/daylight-${file}.json`, import.meta.url), 'utf8'),
    );
    const w = byDay(worldOf(id));
    const { solid, near, mid } = fieldParts(w, finish(bake(w, true)));
    const parts = [...solid, ...near, ...mid];
    assert.equal(data.layout, layout(parts), `Run npm run daylight -- ${file}`);
    assert.equal(
      Buffer.from(data.surfaces, 'base64').length,
      parts.reduce((n, g) => n + g.getAttribute('position').count * 3, 0),
    );
    assert.equal(Buffer.from(data.ground, 'base64').length, w.w * w.d * DENSITY ** 2 * 4);
  });
}
