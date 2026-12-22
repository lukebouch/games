// node scripts/splashdown-island/build.mjs
// Makes the whole island afresh and puts it in the game: the land and all that stands on it, the treasure, the loot, the show grounds, where supply drops land, where there are things to do in the park, the way the railway goes, and then its tests. Run it after changing the island, or any piece that stands on it.
// About three quarters of a minute. With `draft` after it, it stops before the game's own files are written.
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = file => fileURLToPath(new URL(file, import.meta.url)), web = at('../../'), draft = file => at(`../../node_modules/.cache/splashdown/draft/${file}`);
/** Runs one of the scripts, and says what it said once it is done. */
const run = (file, ...flags) => new Promise((done, no) => {
  const from = Date.now(), go = spawn(process.execPath, [...flags, file.startsWith('games') ? file : at(file)], { cwd: web, env: { ...process.env, FORCE_COLOR: '0' } }); let said = '';
  for (const s of [go.stdout, go.stderr]) s.on('data', d => said += d);
  go.on('error', no);
  go.on('close', code => { console.log(`---- ${file}, ${((Date.now() - from) / 1000).toFixed(0)} s\n${said.split('\n').map(l => l.slice(0, 400)).join('\n').trim()}`); if (code) no(new Error(`${file} failed, so nothing after it was done`)); else done(said); });
});
try {
  await run('land.mjs');
  await run('land-hoard.mjs');
  await Promise.all([run('land-loot.mjs'), run('land-check.mjs', '--expose-gc')]);
  if (!process.argv.includes('draft')) {
    copyFileSync(draft('island.json'), at('../../games/splashdown/levels/island.json')); copyFileSync(draft('places.ts'), at('../../games/splashdown/places.ts')); mkdirSync(at('../../games/splashdown/railway/'), { recursive: true }); copyFileSync(draft('railway.ts'), at('../../games/splashdown/railway/route.ts'));
    // The explorer's log calls the secrets what they are called here.
    const log = at('../../games/splashdown/log/secrets.ts'), text = readFileSync(log, 'utf8'), secrets = JSON.parse(readFileSync(at('secrets.json'), 'utf8')), lines = [];
    for (let i = 0; i < secrets.length; i += 5) lines.push(`  ${secrets.slice(i, i + 5).map(s => `{ n: ${s.n}, name: '${s.name.replaceAll("'", '’')}' }`).join(', ')},\n`);
    writeFileSync(log, `${text.slice(0, text.indexOf('= [') + 3)}\n${lines.join('')}];\n`);
    // They read the island in the game, so they have to come after, and drops keep off the show grounds.
    await run('grounds.ts'); await run('clearings.ts'); await run('park.ts');
    await run('games/splashdown/island.test.ts', '--test');
  }
} catch (e) { console.error(e.message); process.exitCode = 1; }
