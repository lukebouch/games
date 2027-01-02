// Puts a built page on Cloudflare. scripts/deploy.sh runs it in a container of its own (Dockerfile), with the page from
// releases/. It needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, except to prepare.
//   prepare <page>            only gathers public/, for `npm run dev`
//   upload <page>             uploads it without showing it to anyone, and prints the version's id last
//   activate <version>        shows an uploaded version to everyone
//   create <page> [staging]   the first time, when there is no Worker to upload a version of
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
/** The most Cloudflare takes in one file. */
const MOST = 25 * 1024 * 1024;
const PAGES = ['index.html', 'privacy.html', 'steam-deck.sh'];

/**
 * Copies what visitors may have, by name, and gives back which build it is. The admin page stays on the game server,
 * and Cloudflare compresses files itself.
 */
export function prepare(from: string, to: string) {
  const { build } = JSON.parse(readFileSync(join(from, 'release.json'), 'utf8'));
  if (!/^[a-f0-9]{12}$/.test(build)) throw new Error(`${from} doesn't say which build it is`);
  const assets = readdirSync(join(from, 'assets')).filter(f => /^[\w-]+(\.[\w-]+)*$/.test(f) && !/\.(br|gz)$/.test(f));
  const files = [...PAGES, ...assets.map(f => join('assets', f))];
  for (const f of files) if (statSync(join(from, f)).size > MOST) throw new Error(`${f} is over 25 MiB`);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(join(to, 'assets'), { recursive: true });
  for (const f of files) cpSync(join(from, f), join(to, f));
  cpSync(join(here, '_headers'), join(to, '_headers'));
  return build as string;
}

function wrangler(args: string[], env: Record<string, string> = {}) {
  // What it says goes to stderr, as stdout is for the version's id.
  const { status } = spawnSync(process.execPath, [join(here, 'node_modules/wrangler/bin/wrangler.js'), ...args], {
    cwd: here,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', ...env },
    stdio: ['ignore', 2, 2],
  });
  if (status !== 0) process.exit(status || 1);
}

function upload(page: string) {
  const build = prepare(page, join(here, 'public'));
  const said = join(mkdtempSync(join(tmpdir(), 'edge-')), 'said');
  wrangler(['versions', 'upload', '--env=', '--tag', build, '--message', `Page ${build}`], {
    WRANGLER_OUTPUT_FILE_PATH: said,
  });
  const lines = readFileSync(said, 'utf8').trim().split('\n');
  const id = lines.map(l => JSON.parse(l)).find(l => l.type === 'version-upload')?.version_id;
  if (!id) throw new Error("wrangler didn't say which version it uploaded");
  console.log(id);
}

if (import.meta.main) {
  const [what, which, where] = process.argv.slice(2);
  if (what === 'prepare' && which) prepare(which, join(here, 'public'));
  else if (what === 'upload' && which) upload(which);
  else if (what === 'activate' && which) wrangler(['versions', 'deploy', `${which}@100%`, '--env=', '--yes']);
  else if (what === 'create' && which && (!where || where === 'staging')) {
    prepare(which, join(here, 'public'));
    wrangler(['deploy', `--env=${where ?? ''}`]);
  } else {
    console.error('usage: publish.ts prepare|upload <page> | activate <version> | create <page> [staging]');
    process.exit(1);
  }
}
