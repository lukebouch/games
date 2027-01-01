import { parseArgs } from 'node:util';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { names, type Scenario } from './balance/play.ts';
import type { Row } from './balance/analyze.ts';
import { report } from './balance/report.ts';
import { readResults, type Results } from './balance/results.ts';

const { values: v } = parseArgs({
  options: {
    game: { type: 'string' },
    players: { type: 'string' },
    seed: { type: 'string' },
    runs: { type: 'string' },
    seconds: { type: 'string' },
    out: { type: 'string' },
    set: { type: 'string', multiple: true },
    against: { type: 'string' },
    help: { type: 'boolean' },
    from: { type: 'string' },
  },
});
if (v.help) {
  console.log(
    'npm run balance -- [--game ' +
      names.join('|') +
      '] [--players 2,4] [--seed 1] [--runs 1] [--seconds 1200] [--set key=number] [--out directory] [--against results.json]',
  );
  console.log('npm run balance -- --from results.json|trials.jsonl [--against results.json] [--out directory]');
  process.exit();
}
const out = v.out ?? 'logs/balance-' + Date.now();
const load = (path: string) => readResults(readFileSync(path, 'utf8'), path.endsWith('.jsonl'));
const baseline = v.against === undefined ? undefined : load(v.against);

function publish({ rows, revision }: Results) {
  const title = revision + (baseline ? ' vs ' + baseline.revision : '');
  const summary = report(rows, baseline?.rows, title);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'report.txt'), summary.text, { flag: 'wx' });
  writeFileSync(join(out, 'report.html'), summary.html, { flag: 'wx' });
  console.log(out, '\n' + summary.text);
}

if (v.from !== undefined) {
  if ([v.game, v.players, v.seed, v.runs, v.seconds, v.set].some(x => x !== undefined)) {
    throw Error('Use --from only with --out and --against');
  }
  publish(load(v.from));
} else {
  simulate();
}

function integer(value: string, min: number, max: number) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw Error('Expected ' + min + ' to ' + max + ', got ' + value);
  return n;
}
function simulate() {
  const games = v.game ? [v.game] : names;
  if (games.some(g => !names.includes(g))) throw Error('Unknown game');
  if (!v.game && v.set) throw Error('Use --game with --set');
  const set = Object.fromEntries(
    (v.set ?? []).map(pair => {
      const [k, n, ...rest] = pair.split('=');
      if (!n || rest.length || !Number.isFinite(+n) || ['fill', 'robots'].includes(k))
        throw Error('Use key=number and --players for roster size');
      return [k, +n];
    }),
  );
  const seconds = integer(v.seconds ?? '1200', 1, 3600);
  const runs = integer(v.runs ?? '1', 1, 1000);
  const seed = integer(v.seed ?? '1', 0, 2 ** 32 - runs);
  const plan: Scenario[] = [];
  for (const game of games) {
    const counts =
      v.players?.split(',') ?? (game === 'splashdown' ? ['8'] : game === 'night-shift' ? ['2', '4'] : ['4']);
    for (const count of new Set(counts.map(c => integer(c, game === 'night-shift' ? 1 : 2, 24)))) {
      if (plan.length + runs > 1000) throw Error('At most 1000 trials per batch');
      for (let i = 0; i < runs; i++) plan.push({ game, players: count, seconds, seed: seed + i, set });
    }
  }
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const revision = git('rev-parse', 'HEAD') + (git('status', '--porcelain') ? '+dirty' : '');
  mkdirSync(out, { recursive: true });
  const manifest = { version: 1, revision, node: process.version };
  const checkpoint = join(out, 'trials.jsonl');
  writeFileSync(checkpoint, JSON.stringify({ ...manifest, plan }) + '\n', { flag: 'wx' });
  const rows: Row[] = [];
  const examples = new Set<string>();
  for (const s of plan) {
    console.error('[' + (rows.length + 1) + '/' + plan.length + ']', s.game, s.players, 'players, seed', s.seed);
    let data: string;
    try {
      data = execFileSync(
        process.execPath,
        [
          '--max-old-space-size=1536',
          fileURLToPath(new URL('./balance/worker.ts', import.meta.url)),
          JSON.stringify(s),
        ],
        { encoding: 'utf8', timeout: 600_000, maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] },
      );
    } catch (cause) {
      appendFileSync(checkpoint, JSON.stringify({ ...s, status: 'failed', error: String(cause) }) + '\n');
      throw new Error('Trial failed. Earlier matches are saved in ' + checkpoint, { cause });
    }
    const row: Row = JSON.parse(data);
    const group = JSON.stringify([s.game, s.players, row.settings]);
    if (examples.has(group)) {
      row.heat = {};
      row.trails = {};
    }
    examples.add(group);
    appendFileSync(checkpoint, JSON.stringify(row) + '\n');
    rows.push(row);
  }
  writeFileSync(join(out, 'results.json'), JSON.stringify({ ...manifest, rows }), { flag: 'wx' });
  publish({ ...manifest, rows });
}
