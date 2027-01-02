// node scripts/splashdown-hud.ts <outDir> [names...]
// Pictures of everything there is to read on Splashdown's screen, over a picture of the island, without playing a
// match: BG=<folder> holds one for each day, as <day>.png.
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const [dir, ...only] = process.argv.slice(2);
if (!dir) throw new Error('Say which folder to draw into');
type Scene = Record<string, unknown> & { size?: [number, number] };
const WIDE: [number, number] = [1600, 900];
const LAPTOP: [number, number] = [1024, 600];
const LAND: [number, number] = [844, 390];
const TALL: [number, number] = [390, 780];
const play = {
  mini: true,
  feed: true,
  tags: true,
  say: 'Golden key found',
  state: {
    meters: [
      { label: 'Breath', n: 0.6, c: '#49bccb' },
      { label: 'Soaked', n: 0.2, c: '#ff8a1f', low: true },
    ],
    radio: 'Ranger Radio: a great wave is coming in from the west. Get off the beach.',
    lesson: 'Press Q to swap your Drencher for the Long Shot',
  },
  worn: ['Climbing boots', 'Spring boots'],
};
const robotsWin: Scene = {
  end: true,
  solo: true,
  robots: true,
  v: { phase: 'over' },
  own: { out: 'splat', by: -2 },
};
const down: Scene = {
  mini: true,
  own: { felled: 1, by: -2 },
  state: {
    idle: true,
    ask: 'Crawl to a friend: 24 s left',
    meters: [
      { label: 'Time left', n: 0.8, c: '#ffcf3f' },
      { label: 'Soaked', n: 0.5, c: '#38b6f2' },
    ],
  },
  feed: true,
  fell: true,
};
const SCENES: Record<string, Scene> = {
  play,
  'play-5': { ...play, day: 5 },
  'play-8': { ...play, day: 8 },
  'play-14': { ...play, day: 14 },
  'play-big': { ...play, size: [2560, 1440] },
  'play-laptop': { ...play, size: LAPTOP },
  plain: { tags: true },
  solo: { solo: true, tags: true, mini: true },
  camps: {
    solo: true,
    tags: true,
    mini: true,
    v: {
      camps: [
        { team: 5, name: 'Turnip’s side', left: 9 },
        { team: 2, name: 'Amy’s side', left: 6 },
      ],
    },
    own: { down: 90, by: -2 },
    state: { alive: false, infects: true },
  },
  infected: { tags: true, v: { teams: [14, 10] }, own: { down: 90, by: -2 }, state: { alive: false, infects: true } },
  drop: { state: { idle: true, status: '109 m up · 18 left · The ring closes in 3:08' } },
  hit: { hit: 'out' },
  wet: { hit: 'wet', state: { gap: 26 } },
  ready: { v: { phase: 'ready', left: 3 }, state: { status: 'Clear noon · Pick a place to land' } },
  warn: { mini: true, own: { outside: 420 }, state: { way: 'It is behind you' }, day: 5 },
  out: {
    own: { out: 'splat', by: -2, back: undefined },
    state: { alive: false, cam: true, watch: { id: -2, more: true, turns: 'Be a seagull' } },
    feed: true,
  },
  // Down, beside a friend who is, and what the others are told of it all.
  down,
  help: {
    state: {
      ask: 'Hold E to dry off Turnip',
      meters: [{ label: 'Dried off', n: 0.6, c: '#7fe3ff' }],
    },
    feed: true,
    fell: true,
    tags: true,
  },
  mask: { mask: true, own: { out: 'splat', by: -2 }, state: { alive: false } },
  scope: { state: { scoped: true } },
  spyglass: { state: { scoped: true, wide: true } },
  scores: { state: { scores: true } },
  'scores-solo': { solo: true, state: { scores: true } },
  said: { said: true, sketch: true },
  'land-sketch': { ...play, sketch: true, touch: true, size: LAND },
  menu: { menu: true },
  'menu-slow': { menu: true, slow: true, day: 8 },
  options: { menu: true, options: true, day: 5 },
  load: { load: true },
  'load-8': { load: true, day: 8 },
  map: { map: true },
  'map-5': { map: true, day: 5 },
  'map-8': { map: true, day: 8 },
  'map-14': { map: true, day: 14 },
  aim: { map: true, aim: true },
  end: { end: true, v: { phase: 'over' } },
  'end-solo': { end: true, solo: true, v: { phase: 'over' }, day: 8 },
  'end-robots': robotsWin,
  'end-robots-big': { ...robotsWin, size: [2560, 1440] },
  'end-robots-laptop': { ...robotsWin, size: LAPTOP },
  'end-lost': { end: true, v: { phase: 'over', won: ['Blue'] }, size: LAPTOP },
  ...Object.fromEntries(
    (
      [
        ['land', LAND],
        ['tall', TALL],
      ] as const
    ).flatMap(([n, size]) => [
      [n, { ...play, touch: true, size }],
      [`${n}-map`, { map: true, touch: true, size }],
      [`${n}-menu`, { menu: true, touch: true, size }],
      [`${n}-end`, { end: true, v: { phase: 'over' }, touch: true, size }],
      [`${n}-end-robots`, { ...robotsWin, touch: true, size }],
      [
        `${n}-out`,
        {
          touch: true,
          size,
          own: { out: 'splat', by: -2 },
          state: { alive: false, cam: true, watch: { id: -2, more: true, turns: 'Be a seagull' } },
        },
      ],
      [`${n}-down`, { ...down, touch: true, size }],
      [`${n}-warn`, { touch: true, mini: true, size, own: { outside: 420 }, state: { way: 'It is behind you' } }],
    ]),
  ),
};
const out = resolve(dir);
const wanted = only.length ? only : Object.keys(SCENES);
mkdirSync(out, { recursive: true });
const vite = await createServer({
  configFile: join(root, 'vite.config.ts'),
  server: { port: 0, watch: null, hmr: false },
  logLevel: 'warn',
});
await vite.listen();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', e => console.error(e));
  page.on('console', m => {
    if (!m.text().includes('vite') && !m.text().includes('WebSocket')) console.log(m.text().slice(0, 400));
  });
  const url = vite.resolvedUrls!.local[0] + 'splashdown-hud';
  await page.route(url, r =>
    r.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body><script type="module" src="/@fs${join(root, 'games/splashdown/hud-page.ts')}"></script>`,
    }),
  );
  await page.route('**/bg/*.png', r => {
    const p = join(process.env.BG ?? '', new URL(r.request().url()).pathname.split('/').pop()!);
    return existsSync(p) ? r.fulfill({ contentType: 'image/png', body: readFileSync(p) }) : r.abort();
  });
  await page.goto(url);
  await page.waitForFunction('!!window.put', null, { timeout: 120_000 });
  for (const name of wanted) {
    const s = SCENES[name];
    const [width, height] = s?.size ?? WIDE;
    await page.setViewportSize({ width, height });
    if (name.startsWith('lessons')) await page.evaluate(`lessons(${name.slice(8) || null})`);
    else if (name === 'slots') await page.evaluate('slots()');
    else if (!s) {
      console.log(`No scene called ${name}`);
      continue;
    } else {
      await page.evaluate(s => (globalThis as unknown as { put(s: unknown): Promise<void> }).put(s), {
        ...s,
        ...(process.env.BG ? { bg: `/bg/${(s.day as number | undefined) ?? 3}.png` } : {}),
      });
    }
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${name}.png`) });
  }
  console.log(`${wanted.length} in ${out}`);
} finally {
  await browser.close();
  await vite.close();
}
