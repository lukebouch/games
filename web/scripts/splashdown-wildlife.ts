// node scripts/splashdown-wildlife.ts, or node scripts/splashdown-wildlife.ts bison parade details dens legends steeds
// sea gulls for only those pictures
// Draws every animal and legend on Splashdown's island at everything it does with games/splashdown/wildlife/page.ts, to
// look at after changing one. The pictures go in node_modules/.cache/splashdown, or a folder in it with to=animals.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const said = (what: string) => process.argv.find(a => a.startsWith(what + '='))?.slice(what.length + 1);
const out = join(root, 'node_modules/.cache/splashdown', said('to') ?? '');
mkdirSync(out, { recursive: true });
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
});
await vite.listen();
const browser = await chromium.launch({
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 820 } });
  page.on('pageerror', e => console.error(e));
  // Shaders that don't compile only say so here.
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('WebSocket')) console.error(m.text().slice(0, 2000));
  });
  const url = vite.resolvedUrls!.local[0] + 'splashdown-wildlife';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/wildlife/page.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.wildlife', null, { timeout: 60_000 });
  console.log('Boxes near, a way off and far:', JSON.stringify(await page.evaluate(() => window.wildlife!.counts())));
  console.log('and the legends:', JSON.stringify(await page.evaluate(() => window.wildlife!.weights())));
  const only = process.argv.slice(2).filter(a => !a.includes('='));
  const save = async (name: string) => {
    const path = join(out, `wildlife-${name}.png`);
    await page.locator('canvas').screenshot({ path });
    console.log(path);
  };
  const names = (await page.evaluate(() => window.wildlife!.names)).filter(n => !only.length || only.includes(n));
  // Three to a picture.
  for (let i = 0; i < names.length; i += 3) {
    const some = names.slice(i, i + 3);
    const path = join(out, `wildlife-${some.join('-')}.png`);
    writeFileSync(
      path,
      Buffer.from((await page.evaluate(n => window.wildlife!.board(n), some)).split(',')[1], 'base64'),
    );
    console.log(path);
  }
  for (const name of ['parade', 'dens', 'sea', 'steeds', 'gulls'] as const) {
    if (!only.length || only.includes(name)) {
      await page.evaluate(n => window.wildlife![n](), name);
      await save(name);
    }
  }
  if (!only.length || only.includes('steeds')) {
    await page.evaluate(() => window.wildlife!.steeds(false));
    await save('steeds-2');
  }
  // `legends` for all of them, or `legend0` to `legend5` for one at everything it does.
  if (!only.length || only.includes('legends')) {
    await page.evaluate(() => window.wildlife!.legends());
    await save('legends');
  }
  for (let i = 0; i < 6; i++) {
    if (!only.length || only.includes(`legend${i}`) || only.includes('legends')) {
      await page.evaluate(i => window.wildlife!.legend(i), i);
      await save(`legend${i}`);
    }
  }
  if (!only.length || only.includes('details')) {
    for (const [i, names] of [
      ['bison', 'bear', 'elk', 'deer', 'fox'],
      ['goose', 'pelican', 'macaw', 'seal', 'crab'],
    ].entries()) {
      await page.evaluate(n => window.wildlife!.details(n as never), names);
      await save(`details-${i + 1}`);
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
