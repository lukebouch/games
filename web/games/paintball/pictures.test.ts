import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { FILES } from './maps/files.ts';

test('every map has its picture for the settings, which `npm run pictures` draws', () => {
  for (const f of FILES)
    assert.ok(
      existsSync(new URL(`./maps/pictures/${f}.webp`, import.meta.url)),
      `maps/pictures/${f}.webp is missing. Run npm run pictures.`,
    );
});
