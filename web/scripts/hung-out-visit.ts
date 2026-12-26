// node scripts/hung-out-visit.ts <folder> <plan.mjs>
// Plays Hung Out to Dry in a real browser against the real server, alone or with robots, and does whatever a plan says,
// to look at something or try it out. Needs no build: it serves the source as it is. The plan's default export is an
// async function that is given `t`:
// await t.put(0, 60, 400, 0)            your plane there, in metres, facing a yaw: 0 is north, and it grows to the
// left. It flies on from there
//   await t.carry(12)                     that much laundry on your line. t.carry(8, 1) puts it on the first robot's
// await t.rival(0, 20, 60, 380, 0)      the first robot there, and so on. t.still(true) has robots fly straight and
// level, not think
//   await t.freeze(true)                  nothing in the match moves until t.freeze(false)
// await t.view(0, 60, 400, 0, -0.1)     looks from there instead of from behind the plane, by yaw and pitch. t.view()
// goes back
//   await t.press('KeyQ')  await t.hold('KeyA', 800)  await t.down('ShiftLeft')  await t.up('ShiftLeft')
//   await t.wait(500)  await t.shot('name')  console.log(await t.rate(), await t.stats())
//   await t.film('name', 4000)            a picture 10 times a second, side by side in one, to see something move
// await t.hear('name', 8000)            records what is heard for that many milliseconds, as a .webm. MUSIC and EFFECTS
// say how loud each is, 0 to 100
// await t.server('return s.score')      runs code in the match itself, `m` being the match, `s` your seat, `b` its
// body, and `G`, `L` and `P` the rules, land and physics, and gives back what it returns, as JSON
// ROBOTS is how many there are, none if left out, MODE=1 has teams, MINUTES is how long the match is, READY=1 keeps the
// countdown, SIZE is how big the window is, WITH=touch plays on a phone turned sideways, WITH=tall on one held upright,
// STILL=1 asks for less motion, WATCH=1 looks on as a spectator, DPR is how many pixels to each, and BROWSER is webkit
// or firefox instead of Chrome, once Playwright has installed it.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, firefox, webkit, type Locator, type Page } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const [folder, plan] = process.argv.slice(2);
const env = process.env;
if (!folder || !plan) {
  console.error('Say which folder the pictures go in, and which plan to follow.');
  process.exit(1);
}
const out = resolve(folder);
const port = 21000 + (process.pid % 9000);
const front = port + 9000;
const [width, height] = (env.SIZE ?? '1280x720').split('x').map(Number);
mkdirSync(out, { recursive: true });
/**
 * Only a few visits at once on one machine, as each is a browser, a server and a build of its own. The rest wait their
 * turn.
 */
const SLOTS = 3;
const queue = join(tmpdir(), 'hung-out-visits');
mkdirSync(queue, { recursive: true });
const alive = (f: string) => {
  try {
    process.kill(Number(readFileSync(f, 'utf8')), 0);
    return true;
  } catch {
    return false;
  }
};
for (let i = 0, slot = ''; !slot; i++) {
  const f = join(queue, String(i % SLOTS));
  try {
    writeFileSync(f, String(process.pid), { flag: 'wx' });
    slot = f;
    process.on('exit', () => rmSync(slot, { force: true }));
  } catch {
    if (!alive(f)) rmSync(f, { force: true });
    else if (i % SLOTS === SLOTS - 1) await new Promise(r => setTimeout(r, 300));
  }
}
const here = (f: string) => JSON.stringify(new URL(`../games/hung-out-to-dry/${f}`, import.meta.url).href);
/** Only in this script's own server: settings from outside, no countdown, and an ear for what the plan wants done. */
const PATCH =
  'data:text/javascript,' +
  encodeURIComponent(`
  const { HungOutToDryMatch: M } = await import(${here('match.ts')}), G = await import(${here('rules.ts')}), L = await import(${here('land.ts')}), P = await import(${here('physics.ts')});
  G.SETTINGS.robots.value = ${Number(env.ROBOTS ?? 0)}; G.SETTINGS.mode.value = ${Number(env.MODE ?? 0)}; G.SETTINGS.minutes.value = ${Number(env.MINUTES ?? 5)};
  const todo = [], tick = M.prototype.tick, Async = (async () => {}).constructor;
  M.prototype.tick = function () {
    if (!${!!env.READY} && this.phase.is('ready')) this.phase.left = Math.min(this.phase.left, 0.05);
    if (!this.frozen) tick.call(this);
    const s = this.seats.find(1) ?? this.seats.list[0];
    if (!s) return;
    for (const { id, code } of todo.splice(0)) (async () => new Async('m', 's', 'b', 'G', 'L', 'P', code)(this, s, s.b, G, L, P))().then(value => process.send({ id, value: value ?? null }), e => process.send({ id, error: String(e?.stack ?? e) }));
  };
  process.on('message', q => todo.push(q));
  process.on('disconnect', () => process.exit()); // the visit is gone, however it ended`);
const server = spawn(process.execPath, ['--import', PATCH, 'shared/server/main.ts'], {
  cwd: root,
  env: { ...env, PORT: String(port), TUNNEL_HOST: '' },
  stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
});
let asked = 0;
const waiting = new Map<number, [(v: unknown) => void, (e: Error) => void]>();
server.on('message', (m: { id: number; value?: unknown; error?: string }) => {
  const w = waiting.get(m.id);
  waiting.delete(m.id);
  if (m.error) w?.[1](new Error(m.error));
  else w?.[0](m.value);
});
process.env.PORT = String(port);
const cacheDir = join(root, `node_modules/.cache/visit-${port}`);
process.on('exit', () => rmSync(cacheDir, { recursive: true, force: true }));
const dev = await createServer({
  root: join(root, 'shared/client'),
  configFile: join(root, 'vite.config.ts'),
  logLevel: 'silent',
  cacheDir,
  server: { port: front, strictPort: true, hmr: false, watch: null },
});
await dev.listen();
const kind = env.BROWSER;
const browser = kind
  ? await (kind === 'webkit' ? webkit : firefox).launch()
  : await chromium.launch({
      args: [
        '--ignore-gpu-blocklist',
        '--enable-unsafe-swiftshader',
        '--mute-audio',
        '--autoplay-policy=no-user-gesture-required',
        ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
      ],
    });

function visit(page: Page) {
  const wait = (ms: number) => page.waitForTimeout(ms);
  // A match that is over and gone never answers.
  const ask = (code: string) =>
    new Promise<unknown>((done, failed) => {
      const id = ++asked;
      const late = setTimeout(() => {
        waiting.delete(id);
        failed(new Error("The match didn't answer. Is it still going?"));
      }, 8000);
      waiting.set(id, [
        v => {
          clearTimeout(late);
          done(v);
        },
        e => {
          clearTimeout(late);
          failed(e);
        },
      ]);
      server.send({ id, code });
    });
  const seat = (i: number) => (i ? `m.seats.list.filter(q => q.id < 0)[${i - 1}]` : 's');
  const place = (who: string, x: number, y: number, z: number, yaw: number) =>
    ask(
      `const q = ${who}, n = q.kinds.length; q.out = 0; q.b = P.newBody(${x}, ${y}, ${z}, ${yaw}); q.b.n = n; q.life++; q.trail.reset(); for (let d = 90; d >= 0; d--) q.trail.push(${x} + Math.sin(${yaw}) * d, ${y}, ${z} + Math.cos(${yaw}) * d); q.trail.hang(q.b.x, q.b.y, q.b.z, n, q.hang); m.fresh = true;`,
    );
  return {
    page,
    wait,
    server: ask,
    put: (x: number, y: number, z: number, yaw = 0) => place('s', x, y, z, yaw),
    rival: (i: number, x: number, y: number, z: number, yaw = 0) => place(seat(i + 1), x, y, z, yaw),
    carry: (n: number, who = 0) =>
      ask(
        `const q = ${seat(who)}; q.kinds = Array.from({ length: ${n} }, (_, i) => (i * 3 + (i >> 1)) % L.KINDS); q.b.n = ${n};`,
      ),
    still: (on: boolean) => ask(`m.seats.connected = ${on} ? (() => true) : Object.getPrototypeOf(m.seats).connected;`),
    freeze: (on: boolean) => ask(`m.frozen = ${on};`),
    view: (...at: number[]) =>
      page.evaluate(at => {
        (globalThis as any).hungOutToDry.from(at.length ? at : null);
      }, at),
    async press(key: string) {
      await page.keyboard.press(key, { delay: 60 });
      await wait(60);
    },
    async hold(key: string, ms: number) {
      await page.keyboard.down(key);
      await wait(ms);
      await page.keyboard.up(key);
    },
    down: (key: string) => page.keyboard.down(key),
    up: (key: string) => page.keyboard.up(key),
    async shot(name: string) {
      const path = join(out, `${name}.png`);
      await page.screenshot({ path });
      console.log(path);
    },
    /** Read from the canvas in the frame it drew, so it keeps up. Only the game's picture, without what is over it. */
    async film(name: string, ms: number, every = 100, across = 5, wide = 480) {
      const data = await page.evaluate(
        ([ms, every, across, wide]) =>
          new Promise<string>(done => {
            const cv = document.querySelector<HTMLCanvasElement>('#stage canvas')!;
            const n = Math.floor(ms / every);
            const tall = Math.round((wide * cv.height) / cv.width);
            const all = new OffscreenCanvas(wide * across, tall * Math.ceil(n / across));
            const g = all.getContext('2d')!;
            const t0 = performance.now();
            let i = 0;
            const f = () => {
              if (performance.now() - t0 >= i * every) {
                g.drawImage(cv, (i % across) * wide, Math.floor(i / across) * tall, wide, tall);
                i++;
              }
              if (i < n) {
                requestAnimationFrame(f);
                return;
              }
              void all.convertToBlob({ type: 'image/png' }).then(b => {
                const r = new FileReader();
                r.onload = () => done(String(r.result).split(',')[1]);
                r.readAsDataURL(b);
              });
            };
            requestAnimationFrame(f);
          }),
        [ms, every, across, wide] as const,
      );
      const path = join(out, `${name}.png`);
      writeFileSync(path, Buffer.from(data, 'base64'));
      console.log(path);
    },
    async hear(name: string, ms: number) {
      const got = await page.evaluate(
        ms =>
          new Promise<string>((done, failed) => {
            const last = (window as any).heard as AudioNode | undefined;
            if (!last) {
              failed(new Error('There is no sound yet'));
              return;
            }
            const tap = (last.context as AudioContext).createMediaStreamDestination();
            const tape = new MediaRecorder(tap.stream, { audioBitsPerSecond: 256000 });
            last.connect(tap);
            tape.ondataavailable = e => {
              const r = new FileReader();
              r.onload = () => done(String(r.result).split(',')[1]);
              r.readAsDataURL(e.data);
            };
            tape.start();
            setTimeout(() => {
              tape.stop();
              last.disconnect(tap);
            }, ms);
          }),
        ms,
      );
      const path = join(out, `${name}.webm`);
      writeFileSync(path, Buffer.from(got, 'base64'));
      console.log(path);
    },
    stats: () => page.evaluate(() => (globalThis as any).hungOutToDry.stats()),
    rate: (ms = 1500) =>
      page.evaluate(
        ms =>
          new Promise<{ fps: number; slowest: number }>(done => {
            let n = 0;
            let was = performance.now();
            let slowest = 0;
            const t = was;
            const f = () => {
              const now = performance.now();
              n++;
              slowest = Math.max(slowest, now - was);
              was = now;
              if (now - t > ms) done({ fps: Math.round((n * 1000) / (now - t)), slowest: Math.round(slowest) });
              else requestAnimationFrame(f);
            };
            requestAnimationFrame(f);
          }),
        ms,
      ),
  };
}
export type Visit = ReturnType<typeof visit>;
let failed = false;
try {
  const upright = env.WITH === 'tall';
  const phone = upright || env.WITH === 'touch';
  const reducedMotion = env.STILL ? ('reduce' as const) : ('no-preference' as const);
  const scale = Number(env.DPR ?? 0);
  const make = () =>
    browser.newPage(
      phone
        ? {
            viewport: env.SIZE
              ? { width, height }
              : upright
                ? { width: 390, height: 844 }
                : { width: 844, height: 390 },
            hasTouch: true,
            isMobile: true,
            deviceScaleFactor: scale || 2,
            reducedMotion,
          }
        : { viewport: { width, height }, deviceScaleFactor: scale || 1, reducedMotion },
    );
  const page = await make();
  const { MUSIC, EFFECTS } = env;
  page.setDefaultTimeout(8000);
  const ready = async (p: Page) => {
    // Keeps hold of whatever goes to the speakers, for `hear`.
    await p.addInitScript(() => {
      const connect = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
      AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
        if (a[0] instanceof AudioDestinationNode) (window as any).heard = this;
        return connect.apply(this, a);
      } as never;
    });
    p.on('pageerror', e => {
      failed = true;
      console.log('PAGE ERROR', e.stack);
    });
    p.on('console', m => {
      if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text(), m.location().url);
    });
    if (MUSIC || EFFECTS)
      await p.addInitScript(
        v => localStorage.setItem('volume:hung-out-to-dry', v),
        JSON.stringify({ music: Number(MUSIC ?? 50), effects: Number(EFFECTS ?? 50) }),
      );
  };
  await ready(page);
  for (let i = 0; i < 200; i++) {
    try {
      await fetch(`http://localhost:${port}/`);
      break;
    } catch {
      await new Promise(r => setTimeout(r, 100));
    }
  }
  await page.goto(`http://localhost:${front}/`);
  await page.locator('#name').fill('Ada');
  const press = (b: Locator) => (phone ? b.tap() : b.click());
  await press(page.locator('#create'));
  await press(page.locator('#shelf button').filter({ has: page.getByText('Hung Out to Dry', { exact: true }) }));
  let see = page;
  if (env.WATCH) {
    const code = await page.locator('#code').textContent();
    see = await make();
    await ready(see);
    await see.goto(`http://localhost:${front}/?watch#${code}`);
    await press(see.locator('#enter'));
  }
  await page.waitForTimeout(300);
  await press(page.locator('#start'));
  await see.waitForFunction(() => !!(globalThis as any).hungOutToDry, null, { timeout: 60_000 });
  await see.waitForFunction(
    () => {
      const c = document.querySelector('.hd-load');
      return !c || (c as HTMLElement).hidden || !c.clientHeight;
    },
    null,
    { timeout: 60_000 },
  );
  if (!env.READY) await see.waitForTimeout(400);
  const { default: follow } = (await import(pathToFileURL(resolve(plan)).href)) as {
    default: (t: Visit) => Promise<void>;
  };
  await follow(visit(see));
} catch (e) {
  failed = true;
  console.log(e);
  for (const c of browser.contexts()) {
    for (const [i, p] of c.pages().entries()) await p.screenshot({ path: join(out, `stuck-${i}.png`) }).catch(() => {});
  }
} finally {
  await browser.close();
  server.kill();
  await dev.close();
}
process.exit(failed ? 1 : 0);
