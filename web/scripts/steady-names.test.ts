// After a deploy, browsers fetch only the files with a new name. So a change must rename only the files it is in, and a
// name must never be used again for something else, as browsers keep what they have for a year.
import assert from 'node:assert/strict';
import { constants, cpSync, mkdtempSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build, type Rolldown } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
type Built = { names: Map<string, string>; plain: Map<string, string>; pages: Map<string, string> };
/**
 * The page as built, by file, with `more` at the end of one of its modules: `plain` is what browsers without import maps
 * get instead. Nothing is written.
 */
async function built({ at = root, module = '', more = '', steady = true } = {}): Promise<Built> {
  const made = (await build({
    configFile: join(at, 'vite.config.ts'),
    logLevel: 'error',
    build: { write: false, outDir: join(tmpdir(), 'steady-names'), chunkImportMap: steady },
    plugins: [
      {
        name: 'change',
        enforce: 'pre',
        transform: (code, id) => (module && id === join(at, module) ? code + more : undefined),
      },
    ],
  })) as Rolldown.RolldownOutput;
  const of = (which: RegExp) =>
    new Map(
      made.output
        .filter(f => which.test(f.fileName))
        .map(f => [f.fileName, f.type === 'chunk' ? f.code : String(f.source)]),
    );
  return {
    names: of(/^assets\/(?!.*\.[0-9a-f]{12}\.js$).*\.(js|css)$/),
    plain: of(/^assets\/.*\.[0-9a-f]{12}\.js$/),
    pages: of(/\.html$/),
  };
}
/** Every script or stylesheet that a script names. */
const named = (code: string) => [...code.matchAll(/["'`]\.\/([\w.-]+\.(?:js|css))["'`]/g)].map(m => 'assets/' + m[1]);

test('a change renames only the files it is in, and no name is used again for something else', async () => {
  const was = await built();
  assert.ok(was.names.size > 50, `only ${was.names.size} files`);
  for (const [module, more, renamed] of [
    // What nearly every other chunk imports from.
    ['shared/client/main.tsx', '\nglobalThis.changed = 1;', /^assets\/index-[^.]*\.js$/],
    ['games/splashdown/client.ts', '\nglobalThis.changed = 1;', /^assets\/splashdown-[^.]*\.js$/],
    // Those who load a game also load its CSS, and so say something else than before once it has more of it.
    ['games/boom-party/client.ts', "\nimport '../night-shift/style.css';", null],
  ] as const) {
    const now = await built({ module, more });
    const fresh = [...now.names.keys()].filter(f => !was.names.has(f));
    if (renamed) {
      assert.equal(fresh.length, 1, `${module}: ${fresh}`);
      assert.match(fresh[0], renamed);
    } else assert.ok(fresh.length > 0, module);
    for (const kind of ['names', 'plain'] as const) {
      for (const [f, text] of now[kind])
        assert.ok(!was[kind].has(f) || was[kind].get(f) === text, `${module}: ${f} is not what it was`);
    }
  }
});

test('the folder it is built in makes no difference', async () => {
  const at = join(realpathSync(mkdtempSync(join(tmpdir(), 'elsewhere-'))), 'some/app');
  const cwd = process.cwd();
  try {
    // What the Dockerfile copies.
    for (const f of [
      'package.json',
      'package-lock.json',
      'vite.config.ts',
      'release.ts',
      'tsconfig.json',
      'Dockerfile',
    ])
      cpSync(join(root, f), join(at, f));
    for (const d of ['shared', 'kit', 'engine', 'games'])
      cpSync(join(root, d), join(at, d), { recursive: true, mode: constants.COPYFILE_FICLONE });
    symlinkSync(join(root, 'node_modules'), join(at, 'node_modules'));
    const here = await built();
    process.chdir(at);
    const there = await built({ at });
    assert.deepEqual([...there.names.keys()], [...here.names.keys()]);
    for (const [f, text] of there.names) assert.ok(text === here.names.get(f), `${f} differs`);
  } finally {
    process.chdir(cwd);
    rmSync(join(at, '../..'), { recursive: true, force: true });
  }
});

test('browsers that cannot go by the map get scripts that name each other by file, and nothing twice', async () => {
  const { names, plain, pages } = await built();
  const scripts = [...names.keys()].filter(f => f.endsWith('.js'));
  assert.equal(plain.size, scripts.length);
  const set = [...plain.keys()][0].match(/\.([0-9a-f]{12})\.js$/)![1];
  for (const f of scripts) assert.ok(plain.has(f.replace(/js$/, `${set}.js`)), f);
  let some = 0;
  for (const [f, code] of plain) {
    for (const n of named(code)) {
      some++;
      // A script of the set by another name would run beside itself.
      assert.ok(n.endsWith('.js') ? plain.has(n) : names.has(n), `${f} names ${n}`);
    }
  }
  assert.ok(some > 100, `only ${some} named`);
  for (const [page, html] of pages) {
    const entry = html.match(/<script type="module"[^>]* src="([^"]+)"/)!;
    const start = html.match(/<script type="module">([^]*?)<\/script>/)!;
    assert.ok(html.indexOf('type="importmap"') < start.index! && start.index! < entry.index!, page);
    assert.ok(start[1].includes(`assets/${basename(entry[1], '.js')}.${set}.js")`), page);
  }
  // It is shown at any depth under /admin, by servers that know nothing of the map.
  assert.doesNotMatch(pages.get('admin.html')!.replaceAll('="./assets/', '="/assets/'), /"\.\/assets\//);
});

test('without chunkImportMap it is the build it always was', async () => {
  const { names, plain, pages } = await built({ steady: false });
  assert.equal(plain.size, 0);
  for (const html of pages.values()) assert.doesNotMatch(html, /importmap|import\.meta/);
  const all = [...names].flatMap(([f, code]) => named(code).map(n => [f, n]));
  assert.ok(all.length > 100, `only ${all.length} named`);
  for (const [f, n] of all) assert.ok(names.has(n), `${f} names ${n}`);
});
