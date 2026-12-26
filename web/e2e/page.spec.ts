// How the page itself behaves around a game: keys, focus, loading and updates.
import type { ElementHandle } from '@playwright/test';
import {
  create,
  drawn,
  endMatch,
  expect,
  join,
  pad,
  painted,
  pick,
  start,
  test,
  told,
  watch,
  type Guest,
} from './kit.ts';

const GAME = /\/assets\/boom-party-.*\.js$/;
const offline = (g: Guest) => {
  const all = g.problems.splice(0);
  expect(
    all.every(p => /Failed to load resource|Failed to fetch|TypeError/.test(p)),
    all.join(),
  ).toBe(true);
};
const play = async (g: Guest) => {
  await told(g, () => ['play', 'race'].includes(g.last?.view.phase), 'under way', 40_000);
};
/** Down again without having come up, which is how a held key repeats. */
const repeat = async (g: Guest, key: string, n = 6) => {
  for (let i = 0; i < n; i++) {
    await g.page.keyboard.down(key);
    await g.page.waitForTimeout(40);
  }
};
const steers = (g: Guest) => g.inputs.some((i: any) => i.dx === 1);

test('a key held since before the match, or through a dropped connection, still counts', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await pick(g, 'Boom Party');
  await g.page.keyboard.down('KeyD');
  await start(g);
  await play(g);
  g.inputs.length = 0;
  await repeat(g, 'KeyD');
  await expect.poll(() => steers(g)).toBe(true);
  const { sock } = g;
  await g.page.evaluate(() => (window as any).dropAll());
  await told(g, () => g.sock !== sock, 'trying again');
  g.last = null;
  await told(g, () => g.last, 'back');
  await g.page.waitForTimeout(200);
  g.inputs.length = 0;
  await repeat(g, 'KeyD');
  await expect.poll(() => steers(g)).toBe(true);
  await g.page.keyboard.up('KeyD');
  await g.page.waitForTimeout(150);
  g.inputs.length = 0;
  await g.page.waitForTimeout(200);
  expect(steers(g)).toBe(false);
});

test('a stick steers while the D-pad is pressed up', async ({ visit }) => {
  const g = await visit('Pad', { pad: true });
  // A game that steers as far as the stick is pushed, where most go by whole steps.
  await create(g);
  await pick(g, 'Hung Out to Dry');
  await start(g);
  await play(g);
  g.inputs.length = 0;
  await pad(g, ['up'], 300, [0.6, 0]);
  await expect.poll(() => g.inputs.some((i: any) => i.x > 0.3 && i.x < 1 && Math.abs(i.y) === 1)).toBe(true);
});

test('how to play turns up once the match has brought the game', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await g.page.route(GAME, r => r.abort());
  await pick(g, 'Boom Party');
  await expect(g.page.locator('#howto')).toContainText('didn’t load');
  await g.page.unroute(GAME);
  await start(g);
  await drawn(g);
  await endMatch(g);
  await expect(g.page.locator('#howto')).toContainText('How to play Boom Party');
  await expect(g.page.locator('#howto')).not.toContainText('didn’t load');
  offline(g);
});
test('a controller can try again when a game didn’t load for the match', async ({ visit }) => {
  const g = await visit('Pad', { pad: true });
  await create(g);
  await g.page.route(GAME, r => r.abort());
  await pick(g, 'Boom Party');
  await start(g);
  const again = g.page.locator('#stage').getByRole('button', { name: 'Try again' });
  await expect(again).toBeVisible();
  await g.page.unroute(GAME);
  await pad(g, ['A'], 120);
  await expect(again).toBeFocused();
  await pad(g, ['A'], 120);
  await drawn(g);
  offline(g);
});

/** Makes what the server says about its build be something else. */
const says = (g: Guest) =>
  g.ctx.addInitScript(() => {
    const real = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(WebSocket.prototype), 'onmessage')!; // under the one that can be dropped
    Object.defineProperty(WebSocket.prototype, 'onmessage', {
      configurable: true,
      get: real.get,
      set(f) {
        real.set!.call(this, (e: MessageEvent) => {
          const build = localStorage.getItem('e2e-build');
          const m = JSON.parse(e.data);
          if (localStorage.getItem('e2e-incompatible')) m.protocol = -1;
          f(
            ['joined', 'watching', 'waiting', 'tv'].includes(m.t)
              ? { data: JSON.stringify({ ...m, build: build || m.build }) }
              : e,
          );
        });
      },
    });
    (window as any).loads = +(sessionStorage.getItem('e2e-loads') ?? 0) + 1;
    sessionStorage.setItem('e2e-loads', (window as any).loads);
  });
const update = (g: Guest, build: string) => g.page.evaluate(b => localStorage.setItem('e2e-build', b), build);
const loads = (g: Guest) => g.page.evaluate(() => (window as any).loads).catch(() => 0);
const bar = (g: Guest) => g.page.locator('#update');
const drop = async (g: Guest) => {
  g.room = null;
  await g.page.evaluate(() => (window as any).dropAll());
  await told(g, () => g.room, 'back');
};

test('a page older than the server reloads itself in the lobby, once, into the same room', async ({ visit }) => {
  const g = await visit('Old');
  const other = await visit('Other');
  await says(g);
  await join(other, await create(g));
  const id = g.id;
  const code = g.code;
  const was = await loads(g);
  await expect(bar(g)).toBeHidden();
  await update(g, 'newer');
  await drop(g);
  await expect.poll(() => loads(g)).toBe(was + 1);
  await expect(g.page.locator('body')).toHaveAttribute('data-screen', 'lobby');
  expect([g.id, g.code]).toEqual([id, code]);
  // It is still the old page, and doesn't go round in circles.
  await expect(bar(g)).toContainText('An update is available. You can keep playing.');
  await g.page.waitForTimeout(1500);
  expect(await loads(g)).toBe(was + 1);
  // Any time it is asked to.
  await bar(g).getByRole('button', { name: 'Reload' }).click();
  await expect.poll(() => loads(g)).toBe(was + 2);
  await expect(g.page.locator('body')).toHaveAttribute('data-screen', 'lobby');
  expect(g.id).toBe(id);
});

const listen = (g: Guest) =>
  g.ctx.addInitScript(() => {
    window.EventSource = class extends EventSource {
      constructor(url: string | URL) {
        super(url);
        (window as any).feed = this;
      }
    };
  });
const announce = (g: Guest) =>
  g.page.evaluate(() =>
    (window as any).feed.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ build: 'next', deploy: null }),
      }),
    ),
  );

test('a live build refreshes a connected player into the same room', async ({ visit }) => {
  const g = await visit();
  await says(g);
  await listen(g);
  const code = await create(g);
  const id = g.id;
  await announce(g);
  await expect.poll(() => loads(g)).toBe(2);
  await expect(g.page.locator('#code')).toHaveText(code);
  expect(g.id).toBe(id);
});

test('a live build refreshes an idle tab once and keeps an unfinished join form', async ({ visit }) => {
  const g = await visit();
  await says(g);
  await listen(g);
  await g.page.goto('/');
  await g.page.locator('#name').fill('Guest');
  await g.page.locator('#room').fill('AB');
  await announce(g);
  await expect.poll(() => loads(g)).toBe(2);
  await expect(g.page.locator('#name')).toHaveValue('Guest');
  await expect(g.page.locator('#room')).toHaveValue('AB');
  await announce(g);
  await g.page.evaluate(() =>
    (window as any).feed.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ build: 'another', deploy: null }),
      }),
    ),
  );
  await g.page.waitForTimeout(500);
  expect(await loads(g)).toBe(2);
});

test('a compatible build change during a match survives deploy news and reconnect without reloading', async ({
  visit,
}) => {
  const g = await visit();
  await says(g);
  await listen(g);
  await create(g);
  await pick(g, 'Boom Party');
  await start(g);
  await play(g);
  const id = g.id;
  const was = await loads(g);
  await announce(g);
  await update(g, 'newer');
  await drop(g);
  await expect(bar(g)).toContainText('You can keep playing');
  await drawn(g);
  expect(await loads(g)).toBe(was);
  expect(g.id).toBe(id);
  await endMatch(g);
  await expect.poll(() => loads(g)).toBe(was + 1);
  await expect(g.page.locator('body')).toHaveAttribute('data-screen', 'lobby');
});

test('an explicit deployment restart can refresh a match on reconnect', async ({ visit }) => {
  const g = await visit();
  await says(g);
  await listen(g);
  await create(g);
  await pick(g, 'Boom Party');
  await start(g);
  await play(g);
  await update(g, 'newer');
  await g.page.evaluate(() => {
    (window as any).feed.dispatchEvent(
      new MessageEvent('message', {
        data: JSON.stringify({ build: '', deploy: { phase: 'swapping', started: Date.now(), commit: 'next' } }),
      }),
    );
    (window as any).dropAll();
  });
  await expect(g.page.locator('#restart')).toContainText('Bonus Room is updating');
  await expect.poll(() => loads(g)).toBe(2);
  await drawn(g);
});

test('an incompatible reconnect with the same build stops and offers a manual way back', async ({ visit }) => {
  const g = await visit();
  await says(g);
  const code = await create(g);
  const id = g.id;
  await g.page.evaluate(() => {
    localStorage.setItem('e2e-incompatible', '1');
    (window as any).dropAll();
  });
  const alert = g.page.locator('#restart');
  await expect(alert).toContainText('Bonus Room needs an update');
  expect(await loads(g)).toBe(1);
  await g.page.evaluate(() => localStorage.removeItem('e2e-incompatible'));
  await alert.getByRole('button', { name: 'Reload' }).click();
  await expect.poll(() => loads(g)).toBe(2);
  await expect(g.page.locator('#code')).toHaveText(code);
  expect(g.id).toBe(id);
});

test('an incompatible build tries once and then waits for manual recovery', async ({ visit }) => {
  const g = await visit();
  await says(g);
  await create(g);
  await update(g, 'newer');
  await g.page.evaluate(() => {
    localStorage.setItem('e2e-incompatible', '1');
    (window as any).dropAll();
  });
  await expect.poll(() => loads(g)).toBe(2);
  await expect(g.page.locator('#restart button')).toHaveText('Reload');
  await g.page.evaluate(() => window.dispatchEvent(new Event('online')));
  await g.page.waitForTimeout(500);
  expect(await loads(g)).toBe(2);
});

test('an idle TV refreshes once and keeps its pairing code', async ({ visit }) => {
  const tv = await visit('TV');
  await says(tv);
  await listen(tv);
  await tv.page.goto('/tv');
  const tiles = tv.page.locator('#paircode i');
  await expect(tiles.first()).toHaveText(/[A-Z]/);
  const code = await tiles.allTextContents();
  await announce(tv);
  await expect.poll(() => loads(tv)).toBe(2);
  await expect(tiles).toHaveText(code);
});

test('after one automatic attempt, a key, a controller or a finger can still reload', async ({ visit }) => {
  for (const how of ['keys', 'pad', 'touch'] as const) {
    const g = await visit(how, {
      pad: how === 'pad',
      hasTouch: how === 'touch',
      isMobile: how === 'touch',
      viewport: { width: 420, height: 760 },
    });
    await says(g);
    await create(g);
    await pick(g, 'Boom Party');
    await start(g);
    await play(g);
    await g.page.evaluate(() => sessionStorage.setItem('reloaded', 'newer'));
    await update(g, 'newer');
    const id = g.id;
    const was = await loads(g);
    await drop(g);
    await expect(bar(g)).toContainText('An update is available');
    await drawn(g);
    if (how === 'pad') {
      await pad(g, ['A'], 120);
      await pad(g, ['A'], 120);
    }
    expect(await loads(g)).toBe(was);
    g.last = null;
    const b = bar(g).getByRole('button', { name: 'Reload' });
    if (how === 'keys') await b.press('Enter');
    else if (how === 'touch') await b.tap();
    else await pad(g, ['menu'], 120).catch(() => {}); // the page goes away under it
    await expect.poll(() => loads(g)).toBe(was + 1);
    await told(g, () => g.last, 'back in the match');
    expect(g.id).toBe(id);
    await drawn(g);
  }
});
test('a spectator comes back as one', async ({ visit }) => {
  const host = await visit('Host');
  const fan = await visit('Fan');
  await says(fan);
  await create(host);
  await watch(fan, host.code);
  const was = await loads(fan);
  await update(fan, 'newer');
  await drop(fan);
  await expect.poll(() => loads(fan)).toBe(was + 1);
  await expect(fan.page.locator('body')).toHaveAttribute('data-watching', '');
  await told(host, () => host.room!.spectators === 1 && host.room!.players.length === 1, 'still watching');
});

test('a field that isn’t drawn is taken for a blank screen', async ({ visit }) => {
  const g = await visit('Field', { viewport: { width: 500, height: 350 } });
  await g.ctx.addInitScript(() => {
    const draw = WebGL2RenderingContext.prototype;
    for (const f of ['drawElements', 'drawElementsInstanced', 'drawArrays'] as const) {
      const real = draw[f] as any;
      (draw as any)[f] = function (...a: unknown[]) {
        if (!(window as any).blank) real.apply(this, a);
      };
    }
  });
  await create(g);
  await pick(g, 'Paintball');
  await start(g);
  await drawn(g);
  await g.page.evaluate(() => {
    (window as any).blank = true;
  });
  await expect.poll(() => painted(g), { timeout: 30_000 }).toBeLessThan(4);
  await g.page.evaluate(() => {
    (window as any).blank = false;
    document.querySelector<HTMLElement>('#stage canvas')!.style.opacity = '0';
  });
  expect(await painted(g)).toBe(0);
});

test('paintball can be tried again once the browser lets it draw, and only a graphics card that stops is reported', async ({
  visit,
}) => {
  const g = await visit();
  const sent: { t: string; text?: string }[] = [];
  const lost = () => sent.filter(m => m.t === 'report' && m.text === 'WebGL context lost').length;
  g.page.on('websocket', ws => ws.on('framesent', f => sent.push(JSON.parse(String(f.payload)))));
  await g.ctx.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext as any;
    (window as any).refuse = true;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...a: unknown[]) {
      if (kind !== 'webgl2' || !(window as any).refuse) return real.call(this, kind, ...a);
      this.dispatchEvent(new WebGLContextEvent('webglcontextcreationerror', { statusMessage: 'blocked' }));
      return null;
    } as any;
  });
  await create(g);
  await pick(g, 'Paintball');
  await start(g);
  const again = g.page.locator('.pb-load').getByRole('button', { name: 'Try again' });
  await expect(again).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => sent.some(m => m.text === 'No WebGL context: blocked')).toBe(true);
  // Being refused is what this is about, and the page says so in the console.
  expect(
    g.problems.every(p => /WebGL/.test(p)),
    g.problems.join('\n'),
  ).toBe(true);
  g.problems.length = 0;
  await g.page.evaluate(() => {
    (window as any).refuse = false;
  });
  await again.click();
  await drawn(g);

  const field = (await g.page
    .locator('canvas[aria-label="The field"]')
    .elementHandle()) as ElementHandle<HTMLCanvasElement>;
  const gone = () => field.evaluate(c => c.getContext('webgl2')!.isContextLost());
  await field.evaluate(c => {
    const x = c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    x.loseContext();
    setTimeout(() => x.restoreContext(), 1500);
  });
  await expect(g.page.getByText('The graphics card stopped.')).toBeVisible();
  await expect.poll(lost).toBe(1);
  await expect.poll(gone).toBe(false);
  await drawn(g);
  // The end of the match throws the field away, and its context with it.
  await endMatch(g);
  await expect.poll(gone).toBe(true);
  await g.page.waitForTimeout(500);
  expect(lost()).toBe(1);
});

test('paintball carries on through a dropped connection, on the same field, and its controls count again', async ({
  visit,
}) => {
  const g = await visit();
  await create(g);
  await pick(g, 'Paintball');
  await start(g);
  await drawn(g);
  await told(g, () => g.last?.view.phase === 'play', 'under way', 40_000);
  await g.page.evaluate(() => {
    (window as any).field = document.querySelector('#stage canvas');
  });
  const { sock } = g;
  await g.page.evaluate(() => (window as any).dropAll());
  await told(g, () => g.sock !== sock, 'trying again');
  g.last = null;
  await told(g, () => g.last, 'back');
  expect(
    await g.page.evaluate(() => document.querySelector('#stage canvas') === (window as any).field),
    'the field is not drawn afresh',
  ).toBe(true);
  await expect(g.page.locator('#banner')).toHaveText('');
  g.inputs.length = 0;
  await expect.poll(() => g.inputs.length).toBeGreaterThan(0);
  // Counted afresh, as the server now counts them.
  expect((g.inputs[0] as { k: number[][] }).k[0][0]).toBeLessThan(120);
  await expect
    .poll(() => (g.last?.own as { ack?: number } | undefined)?.ack ?? 0, { message: 'the server uses them' })
    .toBeGreaterThan(0);
});
