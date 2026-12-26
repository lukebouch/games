// node scripts/splashdown-pals.ts, or node scripts/splashdown-pals.ts dog acts-fox gaits parade scenes for only those
// pictures
// Draws the small animals that go along with people, in every coat and at everything they do, and the scenes they wait
// in, with games/splashdown/pals/page.ts, to look at after changing one. The pictures go in
// node_modules/.cache/splashdown, or a folder in it with to=animals.
import { mkdirSync } from 'node:fs';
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
  const url = vite.resolvedUrls!.local[0] + 'splashdown-pals';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;overflow:hidden"><script type="module" src="/@fs${join(root, 'games/splashdown/pals/page.ts')}"></script>`,
    }),
  );
  await page.goto(url);
  await page.waitForFunction('!!window.pals', null, { timeout: 60_000 });
  console.log('Boxes near, a way off and far:', (await page.evaluate(() => window.pals!.counts())).join(', '));
  const only = process.argv.slice(2).filter(a => !a.includes('='));
  const names = ['dog', 'duck', 'parrot', 'fox', 'raccoon', 'piglet', 'kid', 'crab'];
  const save = async (name: string) => {
    const path = join(out, `pals-${name}.png`);
    await page.locator('canvas').screenshot({ path });
    console.log(path);
  };
  const asked = (...of: string[]) => !only.length || of.some(o => only.includes(o));
  for (const [i, name] of names.entries()) {
    if (asked(name, 'coats')) {
      await page.evaluate(i => window.pals!.coats(i), i);
      await save(name);
    }
    if (asked(`acts-${name}`, 'acts')) {
      await page.evaluate(i => window.pals!.acts(i), i);
      await save(`acts-${name}`);
    }
  }
  // A walk, a trot, a gallop, a tight turn, and up a flight of steps.
  for (const [kind, name] of [
    [0, 'dog'],
    [6, 'kid'],
  ] as const) {
    for (const [what, v, turns, up] of [
      ['walk', 1.4, 0, 0],
      ['trot', 3.4, 0, 0],
      ['run', 8, 0, 0],
      ['turn', 1.6, 3.2, 0],
      ['steps', 1.6, 0, 0.2],
    ] as const) {
      if (asked('gaits', `${what}-${name}`)) {
        await page.evaluate(([k, v, t, u]) => window.pals!.gaits(k, v, t, u), [kind, v, turns, up]);
        await save(`${what}-${name}`);
      }
    }
  }
  if (asked('parade')) {
    await page.evaluate(() => window.pals!.parade());
    await save('parade');
  }
  if (asked('faces')) {
    for (const i of [0, 3]) {
      await page.evaluate(i => window.pals!.faces(i), i);
      await save(`faces-${i}`);
    }
  }
  if (asked('scenes')) {
    for (const [i, which] of [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7],
    ].entries()) {
      for (const done of [0, 1]) {
        await page.evaluate(([w, d]) => window.pals!.scenes(w as number[], d as number), [which, done] as const);
        await save(`scenes-${i}${done ? '-after' : ''}`);
      }
    }
  }
} finally {
  await browser.close();
  await vite.close();
}
