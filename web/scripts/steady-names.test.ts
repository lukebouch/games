// After a deploy, browsers fetch only the files with a new name. So a change must rename only the files it is in, and a
// name must never be used again for something else, as browsers keep what they have for a year.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
/** The page as built, by file, with `more` at the end of one of its modules. Nothing is written. */
async function built(module = '', more = '') {
  const made = (await build({
    configFile: join(root, 'vite.config.ts'),
    logLevel: 'error',
    build: { write: false, outDir: join(tmpdir(), 'steady-names') },
    plugins: [
      {
        name: 'change',
        enforce: 'pre',
        transform: (code, id) => (module && id === join(root, module) ? code + more : undefined),
      },
    ],
  })) as Rolldown.RolldownOutput;
  const files = made.output.filter(f => /\.(js|css)$/.test(f.fileName));
  return new Map(files.map(f => [f.fileName, f.type === 'chunk' ? f.code : String(f.source)]));
}

test('a change renames only the files it is in', async () => {
  const was = await built();
  assert.ok(was.size > 50, `only ${was.size} files`);
  for (const [module, name] of [
    // What nearly every other chunk imports from.
    ['shared/client/main.tsx', /^assets\/index-/],
    ['games/splashdown/client.ts', /^assets\/splashdown-/],
  ] as const) {
    const now = await built(module, '\nglobalThis.changed = 1;');
    const fresh = [...now.keys()].filter(f => !was.has(f));
    assert.equal(fresh.length, 1, `${module}: ${fresh}`);
    assert.match(fresh[0], name);
    for (const [f, text] of now) assert.ok(!was.has(f) || was.get(f) === text, `${f} is not what it was`);
  }
});
