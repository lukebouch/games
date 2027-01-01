// Works out what a build is, so that scripts/deploy.sh can tell what a change needs: new files for browsers, a new
// server, or both.
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
export const short = (parts: Iterable<string | Uint8Array>) => {
  const hash = createHash('sha256');
  for (const p of parts) hash.update(createHash('sha256').update(p).digest());
  return hash.digest('hex').slice(0, 12);
};
export async function filesIn(dir: string) {
  return (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter(f => f.isFile())
    .map(f => join(f.parentPath, f.name))
    .sort();
}
/**
 * The server finds the built page from its own place. Anything else it finds that way would be a file nobody here knows
 * of.
 */
const KNOWN = "new URL('../../dist/', import.meta.url)";
/** The threads that rooms can run on are started from a file of their own, which is therefore one of the server's too. */
const THREAD = "new URL('./thread.ts', import.meta.url)";

/** Every file of ours that Node loads to run the server, as its imports say. */
export async function serverFiles(entry = join(root, 'shared/server/main.ts')) {
  const thread = join(root, 'shared/server/thread.ts');
  let ids: string[] = [];
  await build({
    configFile: false,
    root,
    logLevel: 'silent',
    publicDir: false,
    // Node drops only `import type`, so an import that turns out to be types alone still loads its file.
    oxc: { typescript: { onlyRemoveTypeImports: true } },
    ssr: { external: true },
    build: {
      ssr: true,
      write: false,
      minify: false,
      target: 'esnext',
      rolldownOptions: { input: [entry, thread] },
    },
    plugins: [
      {
        name: 'server-files',
        buildEnd() {
          ids = [...this.getModuleIds()];
        },
      },
    ],
  });
  const files = ids
    .map(id => id.split('?')[0])
    .filter(id => id.startsWith(root) && !id.includes('node_modules'))
    .sort();
  if (!files.includes(entry) || !files.includes(thread)) throw new Error('its first file is missing');
  for (const f of files) {
    if (/\.[jt]sx?$/.test(f)) {
      const text = (await readFile(f, 'utf8')).replaceAll(KNOWN, '').replaceAll(THREAD, '');
      if (/import\.meta|createRequire|\bimport\((?!\s*['"])/.test(text))
        throw new Error(`${relative(root, f)} may load files its imports don't name`);
    }
  }
  return files;
}
/** What of package-lock.json is installed on the server. */
export function installed(lock: { packages: Record<string, { dev?: boolean }> }) {
  return Object.entries(lock.packages)
    .filter(([name, p]) => name && !p.dev)
    .sort(([a], [b]) => (a < b ? -1 : 1));
}
/**
 * The same for as long as a running server needn't be replaced. If that can't be told, any change to anything replaces
 * it.
 */
export async function serverId() {
  const files = await serverFiles().catch(async e => {
    console.warn(`Every change will need a new server: ${e.message}.`);
    return (await Promise.all(['shared', 'kit', 'engine', 'games'].map(d => filesIn(join(root, d))))).flat();
  });
  const { dependencies, type } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const packages = installed(JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8')));
  return short([
    JSON.stringify({ dependencies, type, packages }),
    ...(
      await Promise.all([join(root, 'Dockerfile'), ...files].map(async f => [relative(root, f), await readFile(f)]))
    ).flat(),
  ]);
}
