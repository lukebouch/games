// node scripts/moving-day-visit.ts --out /tmp/job [--build] [--watch] [--size 390x844]
//   [--house 0 --time 2 --robots 3 --notes 0] [--seconds 25 --shots 5,20] [--hold]
// --hold adds up to two shots per highlight as they happen in the live match.
// Without --build Vite serves the source. Omit --seconds for a whole job through the invoice.
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium, type Browser, type Locator, type Page } from '@playwright/test';
import { createServer as vite, type ViteDevServer } from 'vite';
import { Views } from '../shared/client/views.ts';
import { READY, SETTINGS, type View } from '../games/moving-day/rules.ts';
import { HOUSES } from '../games/moving-day/houses/index.ts';
import { spec } from '../games/moving-day/items.ts';
import { think } from '../games/moving-day/robot.ts';
import type { Control, Mover } from '../games/moving-day/physics.ts';

const { values: args } = parseArgs({ options: {
  out: { type: 'string' }, build: { type: 'boolean' }, watch: { type: 'boolean' }, hold: { type: 'boolean' },
  size: { type: 'string', default: '1000x700' }, seconds: { type: 'string' }, shots: { type: 'string', default: '5,20,60' },
  house: { type: 'string', default: '0' }, time: { type: 'string', default: '2' },
  robots: { type: 'string', default: '3' }, notes: { type: 'string', default: '0' },
} });
if (!args.out) throw new Error('Give a screenshot folder with --out');
const root = fileURLToPath(new URL('..', import.meta.url)), out = resolve(args.out);
const [width, height] = args.size.split('x').map(Number), phone = Math.min(width, height) <= 420;
const duration = Number(args.seconds ?? Number(args.time) * 60 + 10);
const shots = args.shots.split(',').map(Number).sort((a, b) => a - b);
if (!/^\d+x\d+$/.test(args.size) || !width || !height || !Number.isFinite(duration) || duration <= 0 ||
    shots.some(n => !Number.isFinite(n) || n < 0)) throw new Error('Expected --size WIDTHxHEIGHT and times in seconds');
const keys = Object.keys(SETTINGS) as (keyof typeof SETTINGS)[];
for (const k of keys) if (!SETTINGS[k].options.some(([v]) => String(v) === args[k])) throw new Error('Bad --' + k);
mkdirSync(out, { recursive: true });

async function freePort() {
  const s = createServer();
  s.listen(0);
  await once(s, 'listening');
  const a = s.address();
  await new Promise<void>(done => s.close(() => done()));
  if (!a || typeof a === 'string') throw new Error('No TCP port');
  return a.port;
}

let child: ChildProcess | undefined, dev: ViteDevServer | undefined, browser: Browser | undefined;
let stopping: Promise<unknown> | undefined;
function close() {
  return stopping ??= (async () => {
    for (const page of pages) { page.removeAllListeners('pageerror'); page.removeAllListeners('console'); }
    const server = child;
    const stopped = server && server.exitCode === null && server.signalCode === null ? once(server, 'exit') : undefined;
    server?.kill();
    const force = setTimeout(() => server?.kill('SIGKILL'), 5500);
    await Promise.allSettled([browser?.close(), dev?.close(), stopped]);
    clearTimeout(force);
  })();
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.once(signal, () => {
  void close().finally(() => process.exit(1));
});
process.on('exit', () => child?.kill());

async function serve() {
  if (args.build) {
    child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { cwd: root, stdio: 'inherit' });
    const [code] = await once(child, 'exit');
    if (code !== 0) throw new Error('Build failed');
  }
  const port = await freePort(), url = 'http://localhost:' + port;
  process.env.PORT = String(port);
  child = spawn(process.execPath, ['shared/server/main.ts'], {
    cwd: root, env: { ...process.env, TUNNEL_HOST: '', LOG_DIR: '' }, stdio: ['ignore', 'ignore', 'inherit'],
  });
  for (let n = 0; ; n++) {
    if (child.exitCode !== null || child.signalCode !== null || n >= 200) throw new Error('Server failed to start');
    try { const r = await fetch(url); await r.body?.cancel(); break; } catch { await wait(100); }
  }
  if (args.build) return url;
  dev = await vite({ root: join(root, 'shared/client'), configFile: join(root, 'vite.config.ts'), logLevel: 'error',
    server: { port: await freePort(), strictPort: true, hmr: false, watch: null } });
  await dev.listen();
  return dev.resolvedUrls!.local[0].replace(/\/$/, '');
}

const errors: string[] = [], pages: Page[] = [];
async function open(b: Browser, url: string) {
  const page = await b.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone });
  pages.push(page);
  page.on('pageerror', e => errors.push(e.stack ?? e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const state = { page, bytes: 0, id: 0, view: undefined as View | undefined, observe: (_v: View) => {} };
  page.on('websocket', ws => {
    const views = new Views(() => {});
    ws.on('framereceived', ({ payload }) => {
      const raw = String(payload);
      if (!raw.startsWith('{')) return;
      const m = JSON.parse(raw);
      if (m.t === 'joined') state.id = m.id;
      if (m.t !== 'view' && m.t !== 'v') return;
      state.bytes += Buffer.byteLength(raw);
      const seen = views.take(m);
      if (seen) { state.view = seen.view as View; state.observe(state.view); }
    });
  });
  await page.goto(url);
  return state;
}
const press = (b: Locator) => phone ? b.tap() : b.click();
async function shot(p: Page, name: string) {
  const path = join(out, name + '.png');
  await p.screenshot({ path });
  console.log(path);
}

async function lessons(p: Page) {
  const pictures = p.locator('#howto li canvas');
  await pictures.first().waitFor({ state: 'attached' });
  await p.evaluate(() => document.fonts.ready.then(() => {}));
  // howto.tsx observes intersections asynchronously. The last draw call in
  // each of these lessons is the caption. Count it to exclude stale frames.
  await pictures.evaluateAll(nodes => {
    for (const cv of nodes as HTMLCanvasElement[]) {
      const g = cv.getContext('2d')!, write = g.fillText.bind(g);
      let frames = 0;
      g.fillText = (...args) => { write(...args); cv.dataset.frames = String(++frames); };
    }
  });
  for (const mode of ['reduce', 'no-preference'] as const) {
    await p.emulateMedia({ reducedMotion: mode });
    for (const [i, cv] of (await pictures.all()).entries()) {
      const before = await cv.evaluate(e => {
        e.scrollIntoView({ block: 'center', behavior: 'instant' });
        return Number(e.dataset.frames ?? 0);
      });
      await p.waitForFunction(({ i, before }) => {
        const c = document.querySelectorAll<HTMLCanvasElement>('#howto li canvas')[i];
        return Number(c.dataset.frames) >= before + 2 && c.getContext('2d')!.getImageData(1, 1, 1, 1).data[3] > 0;
      }, { i, before }, { timeout: 20000 });
      await shot(p, 'lesson-' + (i + 1) + (mode === 'reduce' ? '-still' : '-moving'));
    }
  }
  await p.locator('#howto h2').first().evaluate(e => e.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await shot(p, 'how-to-play');
}

// Inspect every packet, even when a screenshot takes longer than a view.
function highlights(camera: Awaited<ReturnType<typeof open>>) {
  const pending = new Map<string, number>(), taken = new Map<string, { count: number; time: number }>();
  camera.observe = v => {
    const mark = (key: string) => {
      const old = taken.get(key);
      if (!old || (old.count < 2 && v.time - old.time > 1.4)) pending.set(key, v.time);
    };
    const { items, movers } = v.world;
    for (const e of v.events) {
      if (e.e === 'break' && HOUSES[v.house].panels[e.panel]?.kind === 'window') mark('glass');
      if (e.e === 'flat' || e.e === 'heave' || e.e === 'price' || e.e === 'stuck') mark(e.e);
    }
    if (items.some(i => i.stuck)) mark('stuck');
    if (items.some(i => spec(i).name === 'sofa' && movers.filter(m => m.id < 0 && m.hold === i.id).length >= 2)) mark('sofa');
    if (v.phase === 'away' && v.world.truck.go > .25 && movers.some(m => !m.cab && !m.aboard && Math.hypot(m.vx, m.vy) > 1)) mark('leaving');
  };
  return async () => {
    const time = camera.view?.time ?? 0, names: string[] = [];
    for (const [key, when] of pending) {
      if (time - when > .4) continue;
      const count = (taken.get(key)?.count ?? 0) + 1;
      taken.set(key, { count, time }); names.push(key + '-' + count);
    }
    pending.clear();
    if (!names.length) return;
    await camera.page.evaluate(() => new Promise<void>(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await shot(camera.page, names.join('_'));
  };
}

// Count WebGL submissions on the street canvas, including the shadow pass.
async function measure(p: Page) {
  await p.evaluate(() => {
    const gl = WebGL2RenderingContext.prototype, frames: number[] = [];
    let calls = 0, last = 0, active = true;
    for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'] as const) {
      const draw = gl[k];
      gl[k] = function (this: WebGL2RenderingContext, ...a: number[]) {
        if (active && this.canvas instanceof HTMLCanvasElement && this.canvas.matches('.md-street')) calls++;
        Reflect.apply(draw, this, a);
      };
    }
    function frame(now: number) {
      if (!active) return;
      if (last) frames.push(now - last);
      last = now;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    (window as any).finishVisit = () => {
      active = false;
      frames.sort((a, b) => a - b);
      const n = frames.length;
      return { frames: n, meanMs: n ? frames.reduce((a, b) => a + b, 0) / n : null,
        p95Ms: frames[Math.ceil(.95 * n) - 1] ?? null, drawCallsPerFrame: calls && n ? calls / n : null };
    };
  });
}

// Slide a real touch point on the stick. Lift it to use one of the buttons.
async function thumb(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const r = (await page.locator('.kit-stick').boundingBox())!;
  const x = r.x + r.width / 2, y = r.y + r.height * .65;
  let down = false;
  return async (c: Control) => {
    const button = c.grab ? 'Grab' : c.heave ? 'Heave' : c.turn ? 'Turn' : '';
    if (button || !(c.dx || c.dy)) {
      if (down) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      down = false;
      if (button) {
        const b = page.getByRole('button', { name: button, exact: true });
        if (await b.isVisible()) await b.tap();
      }
      return;
    }
    if (!down) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    down = true;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + 50 * c.dx, y: y + 50 * c.dy }] });
  };
}

// Give the host a robot's directions, through the same controls as a person.
async function player(host: Awaited<ReturnType<typeof open>>) {
  const touch = phone ? await thumb(host.page) : null;
  let body: Mover | undefined, last = 0, down: string[] = [];
  return async () => {
    const v = host.view;
    if (!v || (v.phase !== 'play' && !(args.hold && v.phase === 'away')) || v.time === last) return;
    const w = v.world, m = w.movers.find(q => q.id === host.id)!;
    body = Object.assign(body ?? { ...m }, m);
    const c = think({ ...w, movers: w.movers.map(q => q === m ? body! : q) }, HOUSES[v.house], m.id, v.phase === 'away' ? 0 : v.left, last ? v.time - last : .06);
    last = v.time;
    if (touch) return touch(c);
    const next: string[] = [c.dx > .35 && 'KeyD', c.dx < -.35 && 'KeyA', c.dy > .35 && 'KeyS', c.dy < -.35 && 'KeyW',
      c.grab && 'KeyE', c.heave && 'KeyF', c.turn > 0 && 'KeyR', c.turn < 0 && 'KeyQ'].filter(k => typeof k === 'string');
    for (const k of down) if (!next.includes(k)) await host.page.keyboard.up(k);
    for (const k of next) if (!down.includes(k)) await host.page.keyboard.down(k);
    down = next;
  };
}

try {
  const url = await serve();
  browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])] });
  const host = await open(browser, url), p = host.page;
  await p.locator('#name').fill('Ada');
  await press(p.locator('#create'));
  const card = p.locator('#shelf button').filter({ has: p.getByText('Moving Day', { exact: true }) });
  await card.scrollIntoViewIfNeeded();
  await card.evaluate(async e => {
    await document.fonts.ready;
    await Promise.all([...e.querySelectorAll('img')].map(img => img.decode()));
  });
  await shot(p, 'shelf');
  await press(card);
  await press(p.locator('#gear'));
  const address = SETTINGS.house.options.find(([value]) => value === Number(args.house))![1];
  await press(p.locator('#first button').filter({ has: p.getByText(address, { exact: true }) }));
  for (const k of keys) if (k !== 'house') await p.locator('#rules').getByLabel(SETTINGS[k].label).selectOption(args[k]);
  await press(p.locator('#closerules'));
  await lessons(p);
  const camera = args.watch ? await open(browser, url + '/?watch#' + await p.locator('#code').textContent()) : host;
  const see = camera.page;
  if (args.watch) {
    await press(see.locator('#enter'));
    await see.locator('#howto h2').first().waitFor();
  }
  await press(p.locator('#start'));
  await see.locator('.md-ready').waitFor();
  await shot(see, 'ready');
  await see.locator('.md-clip').waitFor();
  await p.locator('.md-clip').waitFor();
  const play = await player(host), start = performance.now(), initial = camera.bytes;
  const capture = args.hold ? highlights(camera) : undefined;
  await measure(see);
  while (camera.view?.phase !== 'over') {
    const elapsed = (camera.view?.time ?? 0) - READY;
    if (performance.now() - start > (duration + 40) * 1000) throw new Error('No progress from the server');
    await play();
    await capture?.();
    if (shots.length && elapsed >= shots[0] && camera.view?.phase === 'play') await shot(see, 'play-' + shots.shift());
    if (elapsed >= duration) break;
    await wait(60);
  }
  const seconds = (performance.now() - start) / 1000;
  console.log({ ...await see.evaluate(() => (window as any).finishVisit()), seconds, viewBytesPerSecond: (camera.bytes - initial) / seconds });
  if (camera.view?.phase === 'over') {
    await see.locator('.md-invoice').waitFor();
    await see.evaluate(() => Promise.all(document.querySelector('.md-invoice')!.getAnimations({ subtree: true }).map(a => a.finished)).then(() => {}));
    await shot(see, 'over');
  } else await shot(see, 'last');
} finally {
  await close();
  console.log({ errors });
  if (errors.length) process.exitCode = 1;
}
