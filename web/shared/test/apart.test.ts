// Games are apart: none knows of another, and what they are built on knows of none of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const code = (dir: string) => globSync(`${dir}/**/*.{ts,css}`, { cwd: root }).map(f => f.split(sep).join('/'));
const GAMES = globSync('games/*/manifest.ts', { cwd: root }).map(f => f.split(sep)[1]);
/** The files that one brings in or reads, however it does, from the top of the project. */
function wants(file: string): string[] {
  const text = readFileSync(join(root, file), 'utf8');
  return [...text.matchAll(/(?:from|import|import\(|URL\(|@import)\s*\(?["'`](\.{1,2}\/[^"'`$]*)/g)].map(m =>
    normalize(join(dirname(file), m[1]))
      .split(sep)
      .join('/'),
  );
}
const gameOf = (file: string) => /^games\/([^/]+)\//.exec(file)?.[1];

test('no game brings in anything of another', () => {
  assert.ok(GAMES.includes('paintball') && GAMES.includes('splashdown'));
  for (const game of GAMES) {
    for (const f of code(`games/${game}`)) {
      for (const w of wants(f)) {
        const other = gameOf(w);
        assert.ok(other === undefined || other === game, `${f} brings in ${w}`);
      }
    }
  }
});
test('the engine brings in nothing of any game, and is written for none of them', () => {
  const files = code('engine');
  assert.ok(files.length > 50);
  for (const f of files) {
    for (const w of wants(f)) {
      assert.ok(!w.startsWith('games/'), `${f} brings in ${w}`);
      assert.ok(existsSync(join(root, w)), `${f} brings in ${w}, which isn't there`);
    }
    const said = /paintball|splashdown/i.exec(readFileSync(join(root, f), 'utf8'));
    assert.equal(said, null, `${f} speaks of ${said?.[0]}`);
  }
});
test('Paintball and Splashdown never speak of each other, but for where Splashdown finds what was once chosen for both', () => {
  for (const [game, other] of [
    ['paintball', /splashdown/i],
    ['splashdown', /paintball/i],
  ] as const) {
    for (const f of code(`games/${game}`)) {
      if (f !== 'games/splashdown/screen/saved.ts') assert.ok(!other.test(readFileSync(join(root, f), 'utf8')), f);
    }
  }
});
