// MAP=island|cinder|parrot node scripts/splashdown-visit.ts <folder> <plan.mjs>
// Run npm run build first. Plays Splashdown in a real browser against the real server, alone, and goes wherever a plan
// says, to look at something or try it out. The plan's default export is an async function that is given `t`:
// await t.put(120, null, 40)            feet at x, y, z in metres, standing still, `null` being the ground or the bed
// there
//   await t.give('scuba', 'fins', 'jets') whatever gear.ts KINDS has, put straight on or in hand
// await t.turn(1.2, -0.3)               looks that way: yaw, 0 being north and growing to the left, and pitch, in
// radians
//   await t.press('KeyG')  await t.hold('KeyW', 2000)  await t.down('Space')  await t.up('Space')
//   await t.wait(500)  await t.shot('name')  console.log(await t.rate())
// await t.hear('name', 8000)            records what is heard for that many milliseconds, as a .webm. MUSIC and EFFECTS
// say how loud each is, 0 to 100
// await t.server('return b.breath')     runs code in the match itself, `m` being the Splashdown, `p` your Player and
// `b` its body, and gives back what it returns, as JSON
// PIECES is a JSON file of more pieces to put on the island for the visit, as in levels/island.json, and SIZE is how
// big the window is. ROBOTS=1 to 3 fills the match, DAY is which of twists/days.ts DAYS it is, an ordinary one if left
// out, SKY which of skies/days.ts DAYS, a clear noon if left out, and TOWN is who is visiting the island and where,
// three numbers each as in visitors/town.ts, such as 0,1,2. DRESS is which places are not as usual and how, by the
// names of their states in dress/places.ts, such as frozen,tea, or none, and is dealt as in any match if left out.
// LIGHTING is Auto, Low, Medium, High or Ultra. KEPT is a JSON file of what is on the device beforehand, by its key:
// {"splashdown:hat": 0}.
// WITH=touch plays on a phone's screen, turned sideways, and WITH=pad has a controller that a plan works by `await
// t.pad([0, 0, 0, 0], ['LB'], 100)`: the sticks, what is held, and for how long.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { map, chosen } from './splashdown-map.ts';
import { chromium, type Page } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const [folder, plan] = process.argv.slice(2);
if (!folder || !plan) {
  console.error('Say which folder the pictures go in, and which plan to follow.');
  process.exit(1);
}
const out = resolve(folder);
const port = String(21000 + (process.pid % 9000));
const [width, height] = (process.env.SIZE ?? '1280x800').split('x').map(Number);
const robots = Number(process.env.ROBOTS ?? 0);
mkdirSync(out, { recursive: true });
const file = join(root, `games/splashdown/levels/${chosen.file}.json`);
const level = JSON.parse(readFileSync(file, 'utf8'));
if (process.env.PIECES) level.pieces.push(...JSON.parse(readFileSync(process.env.PIECES, 'utf8')));
const text = JSON.stringify(level);
const here = (f: string) => JSON.stringify(new URL(`../${f}`, import.meta.url).href);
/**
 * Only in this script's own server: another island, no long wait at the start, and an ear for what the plan wants done.
 */
const PATCH =
  'data:text/javascript,' +
  encodeURIComponent(`
  import { registerHooks } from 'node:module';
  import { readFileSync } from 'node:fs';
  const changed = ${JSON.stringify(process.env.PIECES ? resolve(process.env.PIECES) : '')};
  registerHooks({ load(url, context, next) {
    if (!changed || !url.endsWith('splashdown/levels/${chosen.file}.json')) return next(url, context);
    const l = JSON.parse(readFileSync(new URL(url), 'utf8')); l.pieces.push(...JSON.parse(readFileSync(changed, 'utf8')));
    return { format: 'json', source: JSON.stringify(l), shortCircuit: true };
  } });
  const { Splashdown, splashdown } = await import(${here('games/splashdown/match.ts')}), gear = await import(${here('games/splashdown/gear.ts')}), { pocket } = await import(${here('games/splashdown/arms/pocket.ts')}), world = await import(${here('engine/world.ts')}), P = await import(${here('games/splashdown/fight/guns.ts')});
  const { SETTINGS } = await import(${here('games/splashdown/rules.ts')}); SETTINGS.twist.value = ${Number(process.env.DAY ?? 0)}; SETTINGS.sky.value = ${Number(process.env.SKY ?? 3)}; if (${robots}) SETTINGS.fill.value = ${robots};
  const { named } = await import(${here('games/splashdown/dress/deal.ts')}), town = ${JSON.stringify(process.env.TOWN ? process.env.TOWN.split(',').map(Number) : null)}, dress = ${JSON.stringify(process.env.DRESS?.split(',') ?? null)};
  if (town || dress) splashdown.start = ctx => new Splashdown(ctx, undefined, undefined, town ?? undefined, dress ? named(dress) : undefined);
  let match = null; const todo = [], tick = Splashdown.prototype.tick, Async = (async () => {}).constructor;
  Splashdown.prototype.tick = function () {
    match = this; tick.call(this);
    const p = this.find(1); if (!p) return;
    if (this.phase.is('ready')) this.phase.left = Math.min(this.phase.left, 30);
    // Nobody splats them, and the ring keeps off, so that a visit lasts as long as it needs to.
    if (this.phase.is('play')) { this.phase.left = Math.max(this.phase.left, 27000); p.shield = 600; }
    // Code that cannot even be read fails like code that throws, or the match would stop there and the plan wait for good.
    for (const { id, code } of todo.splice(0)) (async () => new Async('m', 'p', 'b', 'gear', 'world', 'P', 'pocket', code)(this, p, p.body, gear, world, P, pocket))().then(value => process.send({ id, value: value ?? null }), e => process.send({ id, error: String(e?.stack ?? e) }));
  };
  process.on('message', q => todo.push(q));`);
const server = spawn(process.execPath, ['--import', PATCH, 'shared/server/main.ts'], {
  cwd: root,
  env: { ...process.env, PORT: port, TUNNEL_HOST: '' },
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
const browser = await chromium.launch({
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--mute-audio',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});

/**
 * A controller with nothing held, for `t.pad` to work, and its buttons by the names shared/client/pad.ts has for them.
 */
const FAKE_PAD = `(() => {
  const pad = { id: 'Fake Xbox controller', index: 0, connected: true, mapping: 'standard', timestamp: 0, vibrationActuator: null, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  window.fakePad = (axes, held) => { pad.axes = axes; pad.buttons.forEach((b, i) => { b.pressed = b.touched = held.includes(i); b.value = +b.pressed; }); };
  navigator.getGamepads = () => [pad, null, null, null];
})()`;
const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'view', 'menu', 'L3', 'R3', 'up', 'down', 'left', 'right'];
/** Radians the view turns for each pixel the mouse goes (paintball/input.ts BASE). */
const TURN = 0.0022;
function visit(page: Page) {
  const wait = (ms: number) => page.waitForTimeout(ms);
  const look = { yaw: 0, pitch: 0 };
  const ask = (code: string) =>
    new Promise<unknown>((done, failed) => {
      const id = ++asked;
      waiting.set(id, [done, failed]);
      server.send({ id, code });
    });
  const nudge = async (yaw: number, pitch: number) => {
    let x = -yaw / TURN;
    let y = -pitch / TURN;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x), Math.abs(y)) / 220));
    x /= n;
    y /= n;
    for (let i = 0; i < n; i++) {
      await page.evaluate(
        ([a, b]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: a, movementY: b, bubbles: true })),
        [x, y],
      );
      await wait(20);
    }
  };
  return {
    page,
    wait,
    server: ask,
    async put(x: number, y: number | null, z: number) {
      await ask(
        `for (const k of ['aboard', 'air', 'laid', 'ride', 'rail', 'drive', 'seat', 'swim', 'line', 'glide', 'breath', 'perch']) delete b[k]; b.x = ${x}; b.z = ${z}; b.y = ${y ?? `world.groundAt(m.world, ${x}, ${z}) + 0.05`}; b.vx = b.vy = b.vz = 0; b.ground = false;`,
      );
      await wait(500);
    },
    async give(...kinds: string[]) {
      await ask(
        `for (const kind of ${JSON.stringify(kinds)}) { const gun = gear.GUN_OF[kind]; if (gun !== undefined) p.weapon.bag = [...P.bagOf(p.weapon).filter(h => h.gun !== gun), gear.gunWith(gun, gear.isGold(kind))].slice(-gear.SLOTS); else if (gear.isPocketed(kind)) pocket(p, kind, gear.POCKET[kind].most); else if (kind === 'smock') m.finds.smocks.add(p.id); else b[kind] = true; }`,
      );
      await wait(300);
    },
    /** By the server's word for where they look now, so it is right whatever has turned them since. */
    async turn(yaw: number, pitch = 0) {
      Object.assign(look, await ask('return { yaw: p.yaw, pitch: p.pitch }'));
      const d = yaw - look.yaw;
      await nudge(Math.atan2(Math.sin(d), Math.cos(d)), pitch - look.pitch);
      await wait(150);
    },
    async press(key: string) {
      await page.keyboard.press(key, { delay: 60 });
      await wait(120);
    },
    async hold(key: string, ms: number) {
      await page.keyboard.down(key);
      await wait(ms);
      await page.keyboard.up(key);
    },
    down: (key: string) => page.keyboard.down(key),
    up: (key: string) => page.keyboard.up(key),
    async pad(axes: [number, number, number, number], held: string[], ms: number) {
      const set = (a: number[], h: number[]) =>
        page.evaluate(
          ([a, h]) => (window as unknown as { fakePad(a: number[], h: number[]): void }).fakePad(a, h),
          [a, h],
        );
      await set(
        axes,
        held.map(b => BUTTONS.indexOf(b)),
      );
      await wait(ms);
      await set([0, 0, 0, 0], []);
      await wait(150);
    },
    async shot(name: string) {
      const path = join(out, `${name}.png`);
      await page.screenshot({ path });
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
    rate: (ms = 1500) =>
      page.evaluate(
        ms =>
          new Promise<{ fps: number; slowest: number }>((done, fail) => {
            // Now and then this browser stops drawing for good, though the game in it goes on.
            setTimeout(() => fail(new Error('The browser has stopped drawing. Run this visit again.')), ms * 4 + 5000);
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
  const by = process.env.WITH;
  const page = await browser.newPage(
    by === 'touch'
      ? {
          viewport: process.env.SIZE ? { width, height } : { width: 844, height: 390 },
          hasTouch: true,
          isMobile: true,
          deviceScaleFactor: 2,
        }
      : { viewport: { width, height } },
  );
  if (by === 'pad') await page.addInitScript(FAKE_PAD);
  // Keeps hold of whatever goes to the speakers, for `hear`.
  await page.addInitScript(() => {
    const connect = AudioNode.prototype.connect as (...a: unknown[]) => unknown;
    AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) {
      if (a[0] instanceof AudioDestinationNode) (window as any).heard = this;
      return connect.apply(this, a);
    } as never;
  });
  page.on('pageerror', e => {
    failed = true;
    console.log('PAGE ERROR', e.stack);
  });
  page.on('console', m => {
    if (m.type() === 'error') console.log('console:', m.text());
  });
  const { MUSIC, EFFECTS } = process.env;
  if (MUSIC || EFFECTS)
    await page.addInitScript(
      v => localStorage.setItem('volume:splashdown', v),
      JSON.stringify({ music: Number(MUSIC ?? 50), effects: Number(EFFECTS ?? 50) }),
    );
  if (process.env.KEPT)
    await page.addInitScript(
      all => {
        for (const [k, v] of Object.entries(all)) {
          if (localStorage.getItem(k) === null) localStorage.setItem(k, JSON.stringify(v));
        }
      },
      JSON.parse(readFileSync(process.env.KEPT, 'utf8')) as Record<string, unknown>,
    );
  if (process.env.LIGHTING)
    await page.addInitScript(v => localStorage.setItem('paintball:lighting', v), JSON.stringify(process.env.LIGHTING));
  if (process.env.PIECES)
    await page.route(new RegExp('/' + chosen.file + '[^/]*[.]json$'), r =>
      r.fulfill({ contentType: 'application/json', body: text }),
    );
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`http://localhost:${port}/`);
      break;
    } catch {
      await new Promise(r => setTimeout(r, 200));
    }
  }
  await page.goto(`http://localhost:${port}/`);
  await page.locator('#name').fill('Ada');
  await page.locator('#create').click();
  await page
    .locator('#shelf button')
    .filter({ has: page.getByText('Splashdown', { exact: true }) })
    .click({ timeout: 10_000 });
  if (map) {
    await page.locator('#gear').click();
    for (let i = 0; i < map; i++) await page.getByRole('button', { name: 'Next map' }).click();
    await page.locator('#showcase').getByText(chosen.name, { exact: true }).waitFor();
    await page.locator('#closerules').click();
  }
  await page.locator('#start').click();
  const go = page.locator('#stage').getByRole('button', { name: /to play$/ });
  await go.waitFor({ timeout: 60_000 });
  void (by === 'touch' ? go.tap({ timeout: 4000 }) : go.click()).catch(() => {});
  /* A tap may wait for ever on a page this busy, though it has been felt. */ await go.waitFor({
    state: 'hidden',
    timeout: 30_000,
  });
  await page.waitForTimeout(1500);
  const t = visit(page);
  if (!robots) await t.server('for (const q of m.players) if (q !== p && q.alive) { q.alive = false; }');
  const { default: follow } = (await import(pathToFileURL(resolve(plan)).href)) as {
    default: (t: Visit) => Promise<void>;
  };
  await follow(t);
} catch (e) {
  failed = true;
  console.log(e);
  for (const c of browser.contexts()) {
    for (const p of c.pages()) await p.screenshot({ path: join(out, 'stuck.png') }).catch(() => {});
  }
} finally {
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
