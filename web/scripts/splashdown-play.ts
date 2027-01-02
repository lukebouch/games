// node scripts/splashdown-play.ts <folder>
// Run npm run build first. DAY=8 plays on that day of skies/days.ts, and LOW=1 with Low lighting. With TOUR=1 it goes
// round every place instead, says how many frames a second each is drawn at, and rides the Comet. Plays Splashdown for
// about a minute in a real browser against the real server, and saves a picture of each part: the plane, the way down,
// the landing and the map.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = process.argv[2] ?? join(root, 'node_modules/.cache/splashdown');
const port = String(21000 + (process.pid % 9000));
mkdirSync(out, { recursive: true });
/**
 * Partway down the first player is put low over the meadow, and a while after landing beside some guns, as flying and
 * walking there blind would take luck. Only in this script's own server.
 */
const BESIDE =
  'data:text/javascript,' +
  encodeURIComponent(`
  const { Splashdown } = await import(${JSON.stringify(new URL('../games/splashdown/match.ts', import.meta.url).href)});
  const { LOOT } = await import(${JSON.stringify(new URL('../games/splashdown/places.ts', import.meta.url).href)});
  const { groundAt } = await import(${JSON.stringify(new URL('../engine/world.ts', import.meta.url).href)});
  if (${process.env.DAY ?? -1} >= 0) (await import(${JSON.stringify(new URL('../games/splashdown/rules.ts', import.meta.url).href)})).SETTINGS.sky.value = ${process.env.DAY ?? -1};
  globalThis.stop = { n: 0 };
  process.on('message', m => { globalThis.stop = m; });
  const tick = Splashdown.prototype.tick, put = new WeakSet();
  Splashdown.prototype.tick = function () {
    tick.call(this);
    const p = this.players.find(p => p.id === 1), b = p?.body;
    if (b?.air?.open && b.y < 40 && !this.over) { this.over = true; b.x = 40; b.z = -60; }
    // Nobody splats them once down, so that all of it gets its picture.
    if (b?.ground && !b.aboard) p.shield = 600;
    if (!b?.ground && !b?.ride || b.aboard || b.air || !${!!process.env.TOUR} && (this.down = (this.down ?? 0) + 1) < 420) return;
    if (${!!process.env.TOUR}) {
      this.phase.left = Math.max(this.phase.left, 25000); p.shield = 600;
      if ((this.toured ??= 0) >= globalThis.stop.n || b.ride) return;
      const to = globalThis.stop.at ?? (() => { const c = this.world.coaster[0]; return [c.x + 1, c.y - 10, c.z + 4]; })();
      this.toured = globalThis.stop.n;
      b.x = to[0]; b.z = to[2]; b.vx = b.vz = b.vy = 0;
      b.y = to[1] ?? groundAt(this.world, to[0], to[2]) + 0.1; return;
    }
    if (put.has(this)) return;
    put.add(this);
    const [x, y, z] = LOOT[${process.env.SPOT ?? 9}];
    ['rifle', 'paint', 'goldSniper', 'radar', 'sentry'].forEach((kind, i) => this.finds.lay(kind, [x + (i - 2) * 1.7, y, z - 1.5]));
    for (const kind of ['machine', 'climbers', 'boots']) this.finds.lay(kind, [x, y, z + 3]);
    b.x = x; b.y = y; b.z = z + 3; b.vx = b.vz = 0;
  };`);
const TOUR: [name: string, x: number, z: number, y?: number][] = [
  ['peaks', -150, -150],
  ['valley', -153, -80],
  ['grove', -205, 25],
  ['lake', -20, 5],
  ['springs', -90, 75],
  ['canyon', -30, 125],
  ['town', 120, 100],
  ['park', 170, 165],
  ['wheel', 215, 140],
  ['lighthouse', 270, 0],
  ['fort', 28, -190],
  ['gorge', 80, -128],
  ['mill', 178, -132],
  ['temple', -270, -120],
  ['cove', -154, -205],
  ['farm', 0, -20],
  ['gulch', 20, 187],
  ['stilts', -95, 200],
  ['maze', -186, 214],
  ['ice cave', -226, -155],
];
const server = spawn(process.execPath, ['--import', BESIDE, 'shared/server/main.ts'], {
  cwd: root,
  env: { ...process.env, PORT: port, TUNNEL_HOST: '' },
  stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
});
const browser = await chromium.launch({
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--mute-audio',
    ...(process.platform === 'darwin' ? ['--use-angle=metal'] : []),
  ],
});
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const t0 = performance.now();
  if (process.env.LOW) await page.addInitScript(() => localStorage.setItem('splashdown:lighting', '"Low"'));
  const say = (s: string) => console.log(`${((performance.now() - t0) / 1000).toFixed(1)}s ${s}`);
  page.on('pageerror', e => say('PAGE ERROR ' + e.stack));
  page.on('console', m => {
    if (m.type() === 'error') say('console: ' + m.text());
  });
  page.on('response', r => {
    if (r.status() >= 400) say(`${r.status()} ${r.url()}`);
  });
  const shot = async (name: string) => {
    await page.screenshot({ path: join(out, `play-${name}.png`) });
    say(name);
  };
  const rate = (ms: number) =>
    page.evaluate(
      ms =>
        new Promise<{ fps: number; worst: number }>(done => {
          let n = 0;
          let was = performance.now();
          let worst = 0;
          const t = was;
          const f = () => {
            const now = performance.now();
            n++;
            worst = Math.max(worst, now - was);
            was = now;
            if (now - t > ms) done({ fps: (n * 1000) / (now - t), worst });
            else requestAnimationFrame(f);
          };
          requestAnimationFrame(f);
        }),
      ms,
    );
  const press = async (k: string, ms: number) => {
    await page.keyboard.down(k);
    await page.waitForTimeout(ms);
    await page.keyboard.up(k);
  };
  const look = async (dx: number, dy: number) => {
    for (let i = 0; i < 10; i++) {
      await page.mouse.move(640 + (i % 2 ? 1 : 0), 400);
      await page.evaluate(
        ([x, y]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: x, movementY: y, bubbles: true })),
        [dx / 10, dy / 10],
      );
      await page.waitForTimeout(16);
    }
  };
  // The server has to have loaded every game first.
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(`http://localhost:${port}/`);
      break;
    } catch {
      await new Promise(r => setTimeout(r, 200));
    }
  }
  await page.goto(`http://localhost:${port}/`);
  await page.waitForLoadState('networkidle');
  say('loaded');
  await page.locator('#name').fill('Luke');
  await page.locator('#create').click();
  await page
    .locator('#shelf button')
    .filter({ has: page.getByText('Splashdown', { exact: true }) })
    .click({ timeout: 10_000 });
  await page.waitForTimeout(1500);
  await shot('1-lobby');
  await page.locator('#start').click();
  const go = page.locator('#stage').getByRole('button', { name: /to play$/ });
  await go.waitFor({ timeout: 40_000 });
  say('field ready');
  await go.click();
  await page.waitForTimeout(1200);
  await shot('2-plane');
  await page.waitForTimeout(2200);
  await press('KeyA', 500);
  await shot('3-walked');
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(500);
  await shot('3-third-person');
  await page.keyboard.press('KeyV');
  await page.keyboard.press('KeyV');
  await press('KeyD', 300);
  await page.waitForFunction(() => /off the ramp/.test(document.querySelector('.sd-hud')?.textContent ?? ''), null, {
    timeout: 20_000,
  });
  await shot('3-ramp-down');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(1100);
  await shot('4-running');
  await page.waitForFunction(() => /m up/.test(document.querySelector('.sd-hud')?.textContent ?? ''), null, {
    timeout: 20_000,
  });
  await page.keyboard.up('KeyW');
  await shot('4-out');
  await page.waitForTimeout(400);
  await shot('5-opening');
  await look(1430, 0);
  await shot('5-plane-behind');
  await look(-1430, 0);
  await page.waitForTimeout(2500);
  await shot('6-canopy');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(1600);
  await shot('6-bank-right');
  await page.keyboard.up('KeyD');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(2200);
  await shot('6-bank-left');
  await page.keyboard.up('KeyA');
  await page.keyboard.press('KeyV');
  await page.waitForTimeout(900);
  await shot('6-own-eyes');
  await look(0, -500);
  await shot('6-look-up');
  await look(0, 500);
  await page.keyboard.press('KeyV');
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(4000);
  await shot('7-nose-down');
  await page.keyboard.up('KeyW');
  await page.keyboard.down('KeyS');
  await page.waitForTimeout(1500);
  await shot('7-nose-up');
  await page.keyboard.up('KeyS');
  await page
    .waitForFunction(() => /to nose up/.test(document.querySelector('.sd-hud')?.textContent ?? ''), null, {
      timeout: 15_000,
    })
    .catch(() => say('came down before nosing up'));
  await shot('7-low');
  await page.keyboard.down('KeyS');
  await page.waitForFunction(() => !document.querySelector('.sd-hud')?.classList.contains('idle'), null, {
    timeout: 60_000,
  });
  await page.keyboard.up('KeyS');
  await page.waitForTimeout(500);
  await shot('8-landed');
  await page.waitForTimeout(700);
  await shot('8-settling');
  await page.waitForTimeout(1500);
  await shot('8-chute');
  await look(700, 200);
  await shot('8-round');
  await look(-700, -200);
  await page.waitForTimeout(4000);
  if (process.env.TOUR) {
    let n = 0;
    // Feet on the ground, or `y` up. Each is looked at both ways.
    for (const [name, x, z, y] of TOUR) {
      server.send({ n: ++n, at: [x, y, z] });
      await page.waitForTimeout(700);
      for (const side of ['a', 'b']) {
        const r = await rate(700);
        await page.screenshot({ path: join(out, `tour-${name}-${side}.png`) });
        say(`${name} ${side}: ${r.fps.toFixed(0)} frames a second, slowest ${r.worst.toFixed(0)} ms`);
        if (side === 'a') await look(1430, 0);
      }
    }
    server.send({ n: ++n });
    await page.waitForTimeout(500);
    await page.keyboard.down('KeyC');
    for (let i = 0; i < 6; i++) {
      await page.waitForTimeout(4000);
      if (i === 1) await page.keyboard.up('KeyC');
      await page.screenshot({ path: join(out, `tour-comet-${i}.png`) });
    }
    say('rode the Comet');
    await page.keyboard.press('KeyY');
    await page.waitForTimeout(600);
    await shot('11-map');
    throw new Error('Tour done');
  }
  await press('KeyW', 700);
  await shot('9-found');
  await press('KeyW', 900);
  await shot('9-ground');
  for (const n of [1, 2, 3, 4]) {
    await page.keyboard.press(`Digit${n}`);
    await page.waitForTimeout(700);
    await shot(`9-slot-${n}`);
  }
  await page.keyboard.press('Digit1');
  await page.mouse.down();
  await page.waitForTimeout(6000);
  await page.mouse.up();
  await shot('9-empty');
  await page.keyboard.down('Tab');
  await page.waitForTimeout(300);
  await shot('10-tab');
  await page.keyboard.up('Tab');
  await page.keyboard.press('KeyY');
  await page.waitForTimeout(500);
  await shot('11-map');
  await page.keyboard.press('KeyY');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(500);
  await shot('12-menu');
  const fps = await page.evaluate(
    () =>
      new Promise<number>(done => {
        let n = 0;
        const t = performance.now();
        const f = () => {
          n++;
          if (performance.now() - t > 2000) done(n / 2);
          else requestAnimationFrame(f);
        };
        f();
      }),
  );
  say(`${fps.toFixed(0)} frames a second`);
} catch (e) {
  console.log(String(e).slice(0, 400));
  for (const c of browser.contexts()) {
    for (const p of c.pages()) await p.screenshot({ path: join(out, 'play-stuck.png') });
  }
} finally {
  await browser.close();
  server.kill();
}
process.exit(0);
