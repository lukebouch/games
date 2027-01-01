// What a change needs is told from these names, so a file of the server's that they miss would leave an old server
// running.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { installed, serverFiles } from '../release.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

test('every file Node loads to run the server is among its files, and what only browsers use is not', async () => {
  const traced = await serverFiles(); // throws if it can't be sure, which would make every deploy replace the server
  const rig = `import { registerHooks } from 'node:module';
    registerHooks({ load(url, context, next) { console.log('LOADED ' + url); return next(url, context); } });
    setTimeout(() => process.exit(0), 200).unref();`;
  const run = `await import(${JSON.stringify(pathToFileURL(join(root, 'shared/server/main.ts')).href)}); process.exit(0);`;
  const { stdout } = await promisify(execFile)(
    process.execPath,
    ['--import', 'data:text/javascript,' + encodeURIComponent(rig), '--input-type=module', '-e', run],
    { env: { ...process.env, PORT: '0', LOG_DIR: '' }, maxBuffer: 1 << 26 },
  );
  const loaded = stdout
    .split('\n')
    .filter(l => l.startsWith('LOADED file:'))
    .map(l => fileURLToPath(l.slice(7).split('?')[0]))
    .filter(f => !f.includes('node_modules'));
  assert.ok(loaded.length > 50, `only ${loaded.length} loaded`);
  assert.deepEqual(
    loaded.filter(f => !traced.includes(f)),
    [],
  );
  const has = (f: string) => traced.includes(join(root, f));
  for (const f of [
    'shared/protocol.ts',
    'shared/server/thread.ts',
    'games/boom-party/rules.ts',
    'games/paintball/physics.ts',
    'engine/world.ts',
    'games/paintball/levels/old-town.json',
  ])
    assert.ok(has(f), f);
  for (const f of [
    'shared/client/main.tsx',
    'games/boom-party/client.ts',
    'engine/scene.ts',
    'shared/client/style.css',
  ])
    assert.ok(!has(f), f);
});

test('only packages the server installs count as its own', () => {
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8'));
  const names = installed(lock).map(([n]) => n);
  for (const n of ['ws', 'fastify', 'zod']) assert.ok(names.includes('node_modules/' + n), n);
  for (const n of ['three', 'vite']) assert.ok(!names.includes('node_modules/' + n), n);
});
