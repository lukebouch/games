// npm run load-test -- --game paintball --rooms 10 --players 6
// Plays real matches over real WebSockets against a server it starts for itself on this computer, and says how the
// server
// held up. `--help` lists the options, and docs/load-testing.md says how to read the results.
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { dirname, resolve } from 'node:path';
import { games } from '../games/server.ts';
import { HELP, Usage, parse, type Options } from './load-test/options.ts';
import { compare, describe, type Report } from './load-test/report.ts';
import { runOnce } from './load-test/run.ts';

let options: Options | null;
try {
  options = parse(
    process.argv.slice(2),
    games.map(g => g.info),
  );
} catch (e) {
  if (!(e instanceof Usage)) throw e;
  console.error(`${e.message}\nSee npm run load-test -- --help`);
  process.exit(2);
}
if (!options) {
  console.log(HELP);
  process.exit(0);
}

// Leaving takes the server and its folder along: see serve().
for (const on of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
  process.on(on, () => {
    console.error('Stopped.');
    process.exit(130);
  });

const { runs, out, keepGoing, check } = options;
const reports: Report[] = [];
const path = resolve(out);
const computer = {
  cpu: cpus()[0]?.model,
  cores: cpus().length,
  memory: Math.round(totalmem() / 1e6),
  platform: process.platform,
  node: process.version,
};
const save = () => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify({ at: new Date().toISOString(), computer, reports }, null, 1) + '\n');
};
save(); // now, rather than find out after an hour that it can't be written
const over = new Set<string>();
for (const [i, run] of runs.entries()) {
  const sweep = `${run.game} ${run.threads}`;
  if (over.has(sweep)) continue;
  if (runs.length > 1) console.log(`Run ${i + 1} of ${runs.length}`);
  const report = await runOnce(run, console.log);
  reports.push(report);
  save();
  console.log(`\n${describe(report)}\n`);
  if (report.verdict !== 'healthy' && !keepGoing && runs.slice(i + 1).some(r => `${r.game} ${r.threads}` === sweep)) {
    over.add(sweep);
    console.log(`Leaving out more rooms of ${run.game}. --keep-going would go on.\n`);
  }
}
if (runs.length > 1) console.log(`${compare(reports)}\n`);
console.log(`Four times in a row are the middle one, 95 and 99 in 100, and the longest. Results: ${path}`);
process.exitCode = reports.some(r => r.verdict === 'failed' || (check && r.verdict !== 'healthy')) ? 1 : 0;
