// Drives real browsers against the real server, by what a player can see, and listens in on what the two say to each
// other.
import {
  test as base,
  expect,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Locator,
  type Page,
  type WebSocket,
} from '@playwright/test';
import type { RoomView, Wire } from '../shared/protocol.ts';
import { Views } from '../shared/client/views.ts';
import { wire as paintball } from '../games/paintball/protocol.ts';
import { wire as splashdown } from '../games/splashdown/fight/messages.ts';
import { wire as hungOutToDry } from '../games/hung-out-to-dry/wire.ts';

export { expect };
type Seen = { view: any; own: any };
/** The games whose views travel in another shape: what a guest has seen is as the game's screen is handed it. */
const WIRES: Record<string, Wire> = { paintball, splashdown, 'hung-out-to-dry': hungOutToDry };
/** One person's browser. */
export type Guest = {
  page: Page;
  ctx: BrowserContext;
  name: string;
  /** Their id in the room, 0 until they have one. */
  id: number;
  code: string;
  room: RoomView | null;
  last: Seen | null;
  /**
   * How many views have been made whole from what arrived, as the page makes them (`last` is the latest), and inputs
   * sent.
   */
  views: number;
  inputs: unknown[];
  /** Called with every view. */
  onView: ((s: Seen) => void) | null;
  problems: string[];
  sock: object | null;
  touch: boolean;
};

let houses = 0;
const FAKE_PAD = `(() => {
  const pad = { id: 'Fake Xbox controller', index: 0, connected: true, mapping: 'standard', timestamp: 0, vibrationActuator: null, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
  window.fakePad = { set(axes, held) { pad.axes = axes; pad.buttons.forEach((b, i) => { b.pressed = b.touched = held.includes(i); b.value = +b.pressed; }); } };
  navigator.getGamepads = () => [pad, null, null, null];
})()`;

/** Puts away what the page says of this browser (shared/client/check.tsx), for tests that aren't about it. */
const NO_CHECK = `addEventListener('DOMContentLoaded', () => {
  document.head.append(Object.assign(document.createElement('style'), { textContent: '#check { display: none !important }' }));
})`;

/** Lets a test cut the connection from the inside: `dropAll()`. */
const DROP = `(() => {
  const all = new Set(), Real = WebSocket;
  window.WebSocket = class extends Real { constructor(...a) { super(...a); all.add(this); } };
  window.dropAll = () => { for (const s of all) s.close(); all.clear(); };
})()`;

/** Opens browsers, and at the end of the test closes them and fails it if any of them complained. */
export const test = base.extend<{
  visit: (name?: string, o?: BrowserContextOptions & { pad?: boolean; check?: boolean }) => Promise<Guest>;
}>({
  visit: async ({ browser }: { browser: Browser }, use) => {
    const all: Guest[] = [];
    await use(async (name = 'Guest', { pad, check, ...o } = {}) => {
      if (!o.viewport) delete o.viewport;
      // Its own address, so the server's limits on one house aren't met. 198.18/15 is for testing.
      const n = ++houses + base.info().workerIndex * 5000;
      const ip = `198.${18 + (n >> 16)}.${(n >> 8) & 255}.${n & 255}`;
      const ctx = await browser.newContext({ ...o, extraHTTPHeaders: { 'x-forwarded-for': ip } });
      await ctx.addInitScript(DROP);
      // Without a graphics card it would say so over every test.
      if (!check) await ctx.addInitScript(NO_CHECK);
      if (pad) await ctx.addInitScript(FAKE_PAD);
      const g: Guest = {
        page: await ctx.newPage(),
        ctx,
        name,
        id: 0,
        code: '',
        room: null,
        last: null,
        views: 0,
        inputs: [],
        onView: null,
        problems: [],
        sock: null,
        touch: !!o.hasTouch,
      };
      all.push(g);
      g.page.on('pageerror', e => g.problems.push(`${name}: ${e.stack ?? e}`));
      g.page.on('console', m => {
        if (m.type() === 'error') g.problems.push(`${name}: ${m.text()} (${m.location().url})`);
      });
      let open: WebSocket | null = null;
      g.page.on('websocket', ws => {
        if (ws.url().endsWith('?check')) return; // the page seeing whether it can connect
        // What an old one still has to say is of no interest. But a page can open another
        // beside the one it has, and only moves once that one speaks (Connection.replace).
        const sock = {};
        const beside = !!g.sock && !!open && !open.isClosed();
        const use = () => {
          g.sock = sock;
          open = ws;
        };
        if (!beside) use();
        let spoke = !beside;
        const views = new Views(() => {}); // the page asks for everything itself
        ws.on('framesent', f => {
          const m = JSON.parse(String(f.payload));
          if (m.t === 'input') {
            g.inputs.push(m.data);
            if (g.inputs.length > 600) g.inputs.splice(0, 300);
          }
        });
        ws.on('framereceived', f => {
          if (!spoke) use();
          spoke = true;
          if (g.sock !== sock) return;
          const m = JSON.parse(String(f.payload));
          if (m.t === 'joined' || m.t === 'watching' || m.t === 'waiting' || m.t === 'tv') views.forget();
          if (m.t === 'joined') {
            g.id = m.id;
            g.code = m.code;
          } else if (m.t === 'watching' || m.t === 'waiting') g.code = m.code;
          else if (m.t === 'room') g.room = m.room;
          else if (m.t === 'view' || m.t === 'v') {
            const made = views.take(m);
            const wire = WIRES[g.room?.game ?? ''];
            // A new one: what Views keeps is the base for the next change.
            const seen = made && wire ? { view: wire.unpack(made.view), own: made.own } : made;
            if (seen) {
              g.views++;
              g.last = seen;
              g.onView?.(seen);
            }
          }
        });
      });
      return g;
    });
    for (const g of all) await g.ctx.close();
    expect(all.flatMap(g => g.problems)).toEqual([]);
  },
});

/** Presses something on the page, with a finger if that's what they have. */
export const hit = (g: Guest, at: Locator) => (g.touch ? at.tap() : at.click());
export const screen = (g: Guest) => g.page.locator('body');
/** Waits for what the browser has been told. */
export const told = (g: Guest, is: (g: Guest) => unknown, what: string, timeout = 20_000) =>
  expect.poll(() => !!is(g), { message: `${g.name}: ${what}`, timeout, intervals: [30] }).toBe(true);

export async function create(g: Guest) {
  await g.page.goto('/');
  await g.page.locator('#name').fill(g.name);
  await hit(g, g.page.locator('#create'));
  await expect(screen(g)).toHaveAttribute('data-screen', 'lobby');
  await told(g, () => g.code && g.room, 'told about the room');
  await expect(g.page.locator('#code')).toHaveText(g.code);
  return g.code;
}
export async function join(g: Guest, code: string) {
  await g.page.goto('/#' + code);
  await g.page.locator('#name').fill(g.name);
  await hit(g, g.page.locator('#enter'));
  await told(g, () => g.id && g.room, 'joined');
}
export async function watch(g: Guest, code: string) {
  await g.page.goto('/?watch#' + code);
  await hit(g, g.page.locator('#enter'));
  await told(g, () => g.room, 'watching');
}
export const card = (g: Guest, title: string) =>
  g.page.locator('#shelf button').filter({ has: g.page.getByText(title, { exact: true }) });
/** One of those in playwright.config.ts, as somebody might type it. */
export const GAME_CODE = 'E2E Games';
export async function unlock(g: Guest, code: string) {
  if (await g.page.locator('#havecode').isVisible()) await hit(g, g.page.locator('#havecode'));
  await g.page.locator('#gamecode').fill(code);
  await hit(g, g.page.locator('#codeform .go'));
}
export async function pick(g: Guest, title: string) {
  await expect(g.page.locator('#shelf .cover').first()).toBeVisible(); // drawn, so what isn't there is locked
  if (!(await card(g, title).count())) {
    await unlock(g, GAME_CODE);
    await expect(card(g, title)).toHaveCount(1);
  }
  const fold = g.page.locator('#othersfold');
  if ((await card(g, title).isHidden()) && (await fold.getAttribute('aria-expanded')) === 'false') await hit(g, fold);
  await hit(g, card(g, title));
  await expect(screen(g)).toHaveAttribute('data-phase', 'setup');
}
/** Opens the game's settings, behind the gear beside Start. */
export async function settings(g: Guest) {
  await hit(g, g.page.locator('#gear'));
  await expect(g.page.locator('#rules')).toBeVisible();
}
/** Closes the settings, if they are open, and starts. */
export async function start(host: Guest, everyone: Guest[] = [host]) {
  const n = host.room!.matches;
  if (await host.page.locator('#rules').isVisible()) await hit(host, host.page.locator('#closerules'));
  for (const g of everyone) g.last = null;
  await hit(host, host.page.locator('#start'));
  for (const g of everyone) await told(g, () => g.room!.matches === n + 1 && g.last, 'the match started');
}
/**
 * Both clicks from inside the page. On a CI machine a trip to it and back takes three seconds, by when the button no
 * longer waits for the second.
 */
async function pressTwice(b: Locator) {
  const asked = await b.evaluate(async (e: HTMLElement) => {
    e.click();
    const end = performance.now() + 2500;
    while (e.textContent !== 'End for everyone?' && performance.now() < end) await new Promise(r => setTimeout(r, 10));
    const text = e.textContent;
    if (text === 'End for everyone?') e.click();
    return text;
  });
  expect(asked).toBe('End for everyone?');
}
/** It takes a second click, so nobody does it by mistake. */
export async function endMatch(host: Guest) {
  const b = host.page.locator('#endmatch');
  await expect(async () => {
    // It only waits three seconds for the second click, which a browser that is busy drawing can miss.
    // Pressed without waiting for a moment when nothing on the page is moving, which such a browser may not have.
    if (host.room!.phase === 'match') {
      await expect(b).toBeVisible();
      await pressTwice(b);
    }
    expect((await b.isHidden()) && host.room!.phase).toBe('setup');
  }).toPass({ timeout: process.env.CI ? 120_000 : 40_000, intervals: [400] });
}

/** How many different colors are in a picture of it, roughly. Something blank has one or two. */
export async function colors(at: Locator): Promise<number> {
  const png = (await at.screenshot({ animations: 'allow', timeout: 30_000 })).toString('base64');
  return at.page().evaluate(async data => {
    const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
    const c = new OffscreenCanvas(160, 100).getContext('2d')!;
    c.drawImage(img, 0, 0, 160, 100);
    const d = c.getImageData(0, 0, 160, 100).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4) seen.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
    return seen.size;
  }, png);
}
/**
 * The same of a game that draws with WebGL, read from its canvas in the very frame it drew. Without a graphics card a
 * screenshot of one waits for frames that take a second each, half a minute in all. One that has stopped drawing, or is
 * out of sight, reads as blank. A canvas marked `data-over` that is showing (Paintball's Ultra) draws in place of the
 * one before it. A game in a frame of its own (Last Wizard Standing) is read in that frame's turn to draw.
 */
export const painted = (g: Guest): Promise<number> =>
  g.page.evaluate(
    () =>
      new Promise<number>(done => {
        const inner = document.querySelector<HTMLIFrameElement>('#stage iframe')?.contentWindow;
        (inner ?? window).requestAnimationFrame(() => {
          const over = [...document.querySelectorAll<HTMLCanvasElement>('#stage canvas[data-over]')].find(c =>
            c.checkVisibility(),
          );
          const cv =
            over ??
            inner?.document.querySelector<HTMLCanvasElement>('canvas') ??
            document.querySelector<HTMLCanvasElement>('#stage canvas');
          const r = cv?.getBoundingClientRect();
          const stage = document.getElementById('stage')!;
          if (
            !cv ||
            !r!.width ||
            !r!.height ||
            !cv.checkVisibility({ opacityProperty: true, visibilityProperty: true })
          )
            return done(0);
          const top = document.elementFromPoint(r!.x + r!.width / 2, r!.y + r!.height / 2);
          if (!top || (!stage.contains(top) && !document.getElementById('banner')!.contains(top))) return done(0);
          const c = new OffscreenCanvas(160, 100).getContext('2d')!;
          c.drawImage(cv, 0, 0, 160, 100);
          const d = c.getImageData(0, 0, 160, 100).data;
          const seen = new Set<number>();
          for (let i = 0; i < d.length; i += 4) seen.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
          done(seen.size);
        });
      }),
  );
const WEBGL = ['paintball', 'splashdown', 'hung-out-to-dry', 'jailbreak', 'last-wizard-standing'];
/** The game is on screen: something drawn on a canvas, or a page with things on it. */
export async function drawn(g: Guest) {
  const stage = g.page.locator('#stage');
  await expect(screen(g)).toHaveAttribute('data-screen', 'game');
  // The first frame of one that draws with WebGL can hold the page up for long without a graphics card.
  const webgl = WEBGL.includes((await screen(g).getAttribute('data-game')) ?? '');
  const timeout = webgl ? 60_000 : 30_000;
  await expect
    .poll(
      () =>
        stage.evaluate(s => {
          const frames = [...s.querySelectorAll('iframe')].flatMap(f => [
            ...(f.contentDocument?.querySelectorAll('canvas') ?? []),
          ]);
          const all = [...s.querySelectorAll('canvas'), ...frames].filter(c => c.getClientRects().length);
          return all.length ? all.some(c => c.width > 50 && c.height > 50) : (s.textContent ?? '').trim().length > 40;
        }),
      { message: `${g.name} has something to look at`, timeout: webgl ? timeout : 15_000 },
    )
    .toBe(true);
  await expect
    .poll(() => (webgl ? painted(g) : colors(stage)), { message: `${g.name} sees more than a blank screen`, timeout })
    .toBeGreaterThan(8);
}

// ---- hands ----
/** Holds keys down together for a moment. */
export async function hold(g: Guest, keys: string[], ms: number) {
  for (const k of keys) await g.page.keyboard.down(k);
  await g.page.waitForTimeout(ms);
  for (const k of keys) await g.page.keyboard.up(k);
}
type Spot = [x: number, y: number];
/** A finger that lands at one part of the game, 0 to 1 across and down, slides to another, and stays there a while. */
export async function finger(g: Guest, from: Spot, to: Spot, ms: number) {
  const r = (await g.page.locator('#stage').boundingBox())!;
  const at = ([x, y]: Spot) => ({ x: Math.round(r.x + r.width * x), y: Math.round(r.y + r.height * y) });
  const cdp = await g.ctx.newCDPSession(g.page);
  const [a, b] = [at(from), at(to)];
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', p?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
  await touch('touchStart', a);
  for (let i = 1; i <= 5; i++) {
    await touch('touchMove', { x: a.x + ((b.x - a.x) * i) / 5, y: a.y + ((b.y - a.y) * i) / 5 });
    await g.page.waitForTimeout(20);
  }
  await g.page.waitForTimeout(ms);
  await touch('touchEnd');
  await cdp.detach();
}
/** Where each button is in the standard layout. */
export const PAD = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
  view: 8,
  menu: 9,
};
export async function pad(g: Guest, held: (keyof typeof PAD)[], ms: number, [x, y]: Spot = [0, 0]) {
  // Timed in the page: the page reads the controller once a frame, so each state lasts `ms` and a frame at least, and
  // no longer. Timed from here, a slow machine's round trips held a press past the menus' first repeat, and one press
  // stepped twice.
  await g.page.evaluate(
    async ([axes, b, ms]) => {
      const frame = () => new Promise(done => requestAnimationFrame(done));
      const hold = async (ms: number) => {
        const end = performance.now() + ms;
        do await frame();
        while (performance.now() < end);
      };
      (window as any).fakePad.set(axes, b);
      await hold(ms);
      (window as any).fakePad.set([0, 0, 0, 0], []);
      await hold(80);
    },
    [[x, y, 0, 0], held.map(b => PAD[b]), ms] as const,
  );
}
/** Keeps at it until the server says it worked. */
export async function until(
  g: Guest,
  worked: (s: Seen, id: number) => unknown,
  act: () => Promise<unknown>,
  seconds = 40,
) {
  let yes = false;
  g.onView = s => {
    yes ||= !!worked(s, g.id);
  };
  const end = Date.now() + seconds * 1000;
  while (!yes && Date.now() < end) {
    await act();
    await g.page.waitForTimeout(60);
  }
  g.onView = null;
  expect(
    yes,
    `${g.name}: the server acted on what was played. Last told ${JSON.stringify(g.last).slice(0, 700)}. Last sent ${JSON.stringify(g.inputs.at(-1))}`,
  ).toBe(true);
}
