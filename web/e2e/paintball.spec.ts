// Choosing a gun, as a mouse and keyboard player does.
import { DEFENSE_ONLY, MAP_NAMES } from '../games/paintball/rules.ts';
import {
  colors,
  create,
  expect,
  hold,
  join,
  pad,
  painted,
  pick,
  settings,
  start,
  test,
  told,
  until,
  type Guest,
} from './kit.ts';

// Wait for the new lighting to draw. The fixture catches shader compiler errors, but WebGL can reject a draw (e.g.
// sampling an attached texture) with only a warning.
async function checkFrame(g: Guest) {
  const error = await g.page.locator('canvas[aria-label="The field"]').evaluate(async (c: HTMLCanvasElement) => {
    await new Promise(requestAnimationFrame);
    return c.getContext('webgl2')!.getError();
  });
  expect(error).toBe(0);
}

test('paintball takes the gun clicked in the menu before play, and E puts the guns up in the base', async ({
  visit,
}) => {
  const g = await visit('Host');
  await create(g);
  await pick(g, 'Paintball');
  await start(g);
  const menu = g.page.locator('.pb-menu');
  // Someone new starts at the controls, with the guns a tab away.
  await expect(menu.getByText('Move', { exact: true })).toBeVisible({ timeout: 30_000 });
  await menu.getByRole('button', { name: 'Guns', exact: true }).click();
  await expect(menu.getByRole('button', { name: /^Machine Gun:/ })).toBeVisible();
  await expect(menu.locator('h2')).toHaveText(MAP_NAMES[g.last!.view.map]);
  await expect(g.page.locator('.pb-hud')).toBeHidden();
  await expect(menu.locator('.pb-live')).toHaveText(/^(Starts in \d|Live · \d+:\d\d)$/);
  // A narrow desktop window can leave an almost square field below the toolbar.
  const original = g.page.viewportSize()!;
  await g.page.setViewportSize({ width: 360, height: 432 });
  await expect(menu.locator('.pb-guns button').last()).toBeInViewport({ ratio: 0.98 });
  await expect(menu.locator('.go')).toBeInViewport({ ratio: 0.99 });
  await g.page.setViewportSize(original);
  await menu.getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(menu.getByText('Move', { exact: true })).toBeVisible();
  await menu.getByRole('button', { name: 'Guns', exact: true }).click();
  await menu.getByRole('button', { name: /^Sniper:/ }).click();
  await expect(menu.getByRole('button', { name: /^Sniper:/ })).toHaveAttribute('aria-pressed', 'true');
  await told(g, () => g.last?.own.me?.gun === 1, 'the server gave them the Sniper');

  await menu.getByRole('button', { name: /to play$/ }).click();
  await expect(menu).toBeHidden();
  await expect(g.page.locator('.pb-hud')).toBeVisible();
  await checkFrame(g);
  // Still where they began, so the guns are a key away and not in the way.
  const cards = g.page.locator('.pb-pick');
  // Someone new is told how to move first, and never again once they have.
  await expect(g.page.locator('.pb-ask')).toHaveText('W A S D to move, mouse to look');
  await until(
    g,
    () => g.last?.view.phase === 'play',
    async () => {},
  );
  // Whichever way there is room, as some start against a wall.
  const moved = () => g.page.evaluate(() => !!localStorage.getItem('paintball:learned')?.includes('move'));
  for (const k of ['KeyS', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyA']) {
    if (!(await moved())) await hold(g, [k], 350);
  }
  await expect(g.page.getByText('Press E to change your gun')).toBeVisible();
  expect(await g.page.evaluate(() => JSON.parse(localStorage.getItem('paintball:learned')!))).toContain('move');
  await expect(cards).toBeHidden();
  const held = g.page.locator('.pb-bar .on b');
  await expect(held).toHaveText('Sniper');
  await g.page.mouse.wheel(0, 100);
  await expect(held).toHaveText('Grenade');
  await g.page.mouse.wheel(0, 100);
  await expect(g.page.locator('.pb-bar .none.on b')).toHaveText('Sentry');
  await g.page.mouse.wheel(0, 100);
  await expect(held).toHaveText('Bucket');
  await g.page.mouse.wheel(0, -100);
  await expect(held).toHaveText('Sentry');
  await g.page.mouse.wheel(0, -100);
  await expect(held).toHaveText('Grenade');
  await g.page.mouse.wheel(0, -100);
  await expect(held).toHaveText('Sniper');
  await g.page.screenshot({ path: test.info().outputPath('hotbar.png') });
  await g.page.keyboard.press('KeyE');
  await expect(cards).toBeVisible();
  await g.page.mouse.wheel(0, -100);
  await expect(cards.locator('.on b')).toHaveText('Rifle');
  await g.page.keyboard.press('Digit3');
  await told(g, () => g.last?.own.me?.gun === 2, 'the server gave them the Pistol');
  await expect(cards).toBeHidden();
  // Only the first menu may move the camera. Escape opens the regular pause menu on browsers which do not support
  // pointer lock.
  if (await g.page.evaluate(() => !!document.pointerLockElement))
    await g.page.evaluate(() => document.exitPointerLock());
  else await g.page.keyboard.press('Escape');
  await expect(menu.locator('h2')).toHaveText('Paintball');
  await expect(g.page.locator('.pb-hud')).toBeVisible();
});

test('Elimination returns to the live ring and explains a late join before play', async ({ visit }) => {
  const g = await visit('Host');
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  await g.page.locator('#first').getByRole('button', { name: 'Elimination' }).click();
  await start(g);
  await told(g, () => g.last?.view.ring && g.last.view.phase === 'play', 'the ring is sent', 60_000);
  // No safe base in Elimination. With no input, the title shot must still give way to the live field and the ring
  // warnings as the shield runs out.
  const menu = g.page.locator('.pb-menu');
  await expect(menu.locator('h2')).toHaveText('Paintball', { timeout: 30_000 });
  await expect(g.page.locator('.pb-hud')).toBeVisible();
  await menu.getByRole('button', { name: /to play$/ }).click();
  await expect(g.page.getByText(/The ring closes in \d+:\d\d/)).toBeVisible();

  const late = await visit('Guest');
  await join(late, g.code);
  await told(late, () => late.last?.own.out === 'late', 'the guest waits for the next round');
  const watch = late.page.locator('.pb-menu');
  await expect(watch.getByText('Watching · You’ll play in the next match')).toBeVisible({ timeout: 30_000 });
  await watch.getByRole('button', { name: 'Click to watch' }).click();
  await expect(watch).toBeHidden();
  await expect(late.page.locator('.pb-big')).toHaveText('Watching');
  await expect(late.page.locator('.pb-big')).toBeVisible();
});

test('High and Ultra share daylight, and battery saver overrides the saved lighting', async ({ visit }) => {
  const g = await visit('Host', { deviceScaleFactor: 2, viewport: { width: 640, height: 480 } });
  const bakes: string[] = [];
  g.page.on('request', r => {
    if (r.url().includes('/assets/daylight-')) bakes.push(r.url());
  });
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  await g.page.getByRole('button', { name: 'Previous map' }).click();
  await expect(g.page.locator('#showcase h3')).toHaveText('Gold Rush Gulch');
  await start(g);
  const menu = g.page.locator('.pb-menu');
  const box = g.page.locator('#options');
  const saver = box.getByRole('checkbox', { name: 'Battery saver' });
  const canvas = g.page.locator('canvas[aria-label="The field"]');
  // From the menu over the game, into the settings dialog.
  await menu.getByRole('button', { name: 'Settings' }).click({ timeout: 30_000 });
  await expect(box.locator('#gameoptionshead')).toHaveText('Paintball');
  await expect(box.getByRole('slider', { name: 'Look speed' })).toBeVisible();
  const blur = box.getByRole('slider', { name: 'Motion blur' });
  await expect(blur).toHaveValue('40');
  await blur.press('Home');
  expect(await g.page.evaluate(() => JSON.parse(localStorage.getItem('paintball:prefs')!).blur)).toBe(0);
  await blur.press('End');
  await expect(saver).not.toBeChecked();
  // SwiftShader can downscale again before Playwright gets a turn. Record actual canvas sizes in the page, starting
  // over when the battery saver changes the resolution cap.
  await canvas.evaluate((c: HTMLCanvasElement) => {
    const measure = () => {
      c.dataset.peak = String(Math.max(Number(c.dataset.peak ?? 0), c.width / c.clientWidth));
    };
    new MutationObserver(measure).observe(c, { attributes: true, attributeFilter: ['width'] });
    measure();
  });
  const peak = () => canvas.evaluate(c => Number(c.dataset.peak));
  const lighting = box.getByRole('combobox', { name: 'Lighting' });
  await expect(lighting).toHaveValue('Auto');
  expect(bakes).toEqual([]);
  const loaded = g.page.waitForResponse(r => r.ok() && r.url().includes('/assets/daylight-gold-rush-gulch-'));
  await lighting.selectOption('High');
  expect(await g.page.evaluate(() => localStorage.getItem('paintball:lighting'))).toBe('"High"');
  await expect.poll(peak).toBeCloseTo(1.75, 1);
  await (await loaded).finished();
  await checkFrame(g);
  await lighting.selectOption('Ultra');
  await checkFrame(g);
  expect(bakes).toHaveLength(1);
  expect(await g.page.evaluate(() => localStorage.getItem('paintball:lighting'))).toBe('"Ultra"');
  await saver.evaluate(input =>
    input.addEventListener(
      'change',
      () => {
        delete document.querySelector<HTMLCanvasElement>('canvas[aria-label="The field"]')!.dataset.peak;
      },
      { once: true },
    ),
  );
  await saver.check();
  await expect(blur).toBeDisabled();
  await expect(blur).toHaveValue('0');
  await expect(lighting).toBeDisabled();
  await expect(lighting).toHaveValue('Low');
  await expect.poll(peak).toBeCloseTo(1, 1);
  expect(await g.page.evaluate(() => localStorage.getItem('battery-saver'))).toBe('true');
  await saver.uncheck();
  await expect(blur).toBeEnabled();
  await expect(blur).toHaveValue('100');
  await expect(lighting).toBeEnabled();
  await expect(lighting).toHaveValue('Ultra');
  await checkFrame(g);
  expect(bakes).toHaveLength(1);
});

test(
  'a lighting they chose that is too slow is lowered a step at a time, only when they say so, and never blurs',
  { tag: '@software' },
  async ({ visit }) => {
    // Drawn without a graphics card this is slow whatever the machine.
    const g = await visit('Host', { deviceScaleFactor: 1.5, viewport: { width: 1000, height: 640 } });
    const slowly = { timeout: 120_000 };
    await create(g);
    await g.page.evaluate(() => localStorage.setItem('paintball:lighting', '"High"'));
    await pick(g, 'Paintball');
    await start(g);
    const chosen = () => g.page.evaluate(() => localStorage.getItem('paintball:lighting'));
    const sharp = () =>
      g.page.locator('canvas[aria-label="The field"]').evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth);
    const menu = g.page.locator('.pb-menu');
    const box = g.page.getByRole('dialog', { name: 'Your game is running slowly' });
    await menu.getByRole('button', { name: /to play$/ }).click({ timeout: 60_000 });
    // It comes up over play, on its own, with the mouse let go to click it.
    await expect(box).toBeVisible(slowly);
    await expect(menu).toBeHidden();
    expect(await g.page.evaluate(() => document.pointerLockElement)).toBeNull();
    await expect(box.locator('.now')).toContainText('High');
    expect(await chosen()).toBe('"High"');
    expect(await sharp()).toBeCloseTo(1.5, 1);
    if (process.env.SHOTS) await g.page.screenshot({ path: `${process.env.SHOTS}/dialog.png` });
    await box.getByRole('button', { name: 'Switch to Medium' }).click();
    await expect(box).toBeHidden();
    expect(await chosen()).toBe('"Medium"');
    // Straight back to playing.
    await expect(menu).toBeHidden();
    // Still slow, so it offers the next. Esc is a no, and leaves them at the menu, as only a click can catch the mouse.
    await expect(box.getByRole('button', { name: 'Switch to Low' })).toBeVisible(slowly);
    expect(await sharp()).toBeCloseTo(1.5, 1);
    await g.page.keyboard.press('Escape');
    await expect(box).toBeHidden();
    await expect(menu).toBeVisible();
    expect(await chosen()).toBe('"Medium"');
  },
);

test('Ultra opens Deep Freeze with the sea in view while the field finishes compiling', async ({ visit }) => {
  const g = await visit('Host', { viewport: { width: 1120, height: 710 } });
  await create(g);
  await g.page.evaluate(() => localStorage.setItem('paintball:lighting', '"Ultra"'));
  await pick(g, 'Paintball');
  await settings(g);
  const mode = g.page.locator('#first').getByRole('button', { name: 'Attack & Defend' });
  await mode.click();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  const next = g.page.getByRole('button', { name: 'Next map' });
  for (const name of DEFENSE_ONLY) {
    await next.click();
    if (name === 'Deep Freeze') break;
  }
  await expect(g.page.locator('#showcase h3')).toHaveText('Deep Freeze');
  await start(g);
  const menu = g.page.locator('.pb-menu');
  // The opening view requests a reflection. Compiling another shader between frames must not draw it again.
  await expect(menu.locator('h2')).toHaveText('Deep Freeze', { timeout: 60_000 });
  await menu.getByRole('button', { name: /to play$/ }).click();
  await expect.poll(() => painted(g), { timeout: 60_000 }).toBeGreaterThan(10);
  await checkFrame(g);
});

test('saved Ultra renders Lantern Express at night without fetching daylight', async ({ visit }) => {
  const g = await visit('Host', { viewport: { width: 640, height: 480 } });
  const bakes: string[] = [];
  g.page.on('request', r => {
    if (r.url().includes('/assets/daylight-')) bakes.push(r.url());
  });
  await create(g);
  await g.page.evaluate(() => localStorage.setItem('paintball:lighting', '"Ultra"'));
  await pick(g, 'Paintball');
  await settings(g);
  const previous = g.page.getByRole('button', { name: 'Previous map' });
  await previous.click();
  await previous.click();
  await expect(g.page.locator('#showcase h3')).toHaveText('Lantern Express');
  await g.page.getByRole('combobox', { name: 'Time of day' }).selectOption({ label: 'Night' });
  await start(g);
  await g.page
    .locator('.pb-menu')
    .getByRole('button', { name: /to play$/ })
    .click();
  await expect.poll(() => painted(g), { timeout: 60_000 }).toBeGreaterThan(10);
  await checkFrame(g);
  expect(bakes).toEqual([]);
  expect(await g.page.evaluate(() => localStorage.getItem('paintball:lighting'))).toBe('"Ultra"');
});

test('a post darkens a nearby wall without casting a halo on a distant one', async ({ page }) => {
  // Use the real WebGL pass with no cast shadows, texture or player motion.
  const { build } = await import('vite');
  const bundle = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, rolldownOptions: { input: './e2e/paintball-contact.ts' } },
  });
  if (!('output' in bundle)) throw new Error('Expected one contact shading fixture');
  await page.addScriptTag({ content: bundle.output[0].code });
  const { contact, halo } = await page.evaluate<{ contact: number; halo: number }>('window.shading');
  expect(contact).toBeGreaterThan(2);
  expect(Math.abs(halo)).toBeLessThan(1);
});

test('Alpine Pass opens on the northern lights with reduced motion and returns to the field', async ({ visit }) => {
  const g = await visit('Host', { viewport: { width: 800, height: 560 }, reducedMotion: 'reduce' });
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  const next = g.page.getByRole('button', { name: 'Next map' });
  for (let i = 0; i <= MAP_NAMES.indexOf('Alpine Pass'); i++) await next.click();
  await expect(g.page.locator('#showcase h3')).toHaveText('Alpine Pass');
  await g.page.getByRole('combobox', { name: 'Time of day' }).selectOption({ label: 'Night' });
  await start(g);
  const menu = g.page.locator('.pb-menu');
  await expect(menu.getByText('Northern lights')).toBeVisible({ timeout: 30_000 });
  await checkFrame(g);
  await menu.getByRole('button', { name: /to play$/ }).click();
  await expect(menu).toBeHidden();
  await expect(g.page.locator('.pb-hud')).toBeVisible();
  await checkFrame(g);
});

test('paintball shows the basics for the device in use, and keeps the rest under More, which stays open', async ({
  visit,
}) => {
  const g = await visit('Host', { pad: true });
  await create(g);
  await pick(g, 'Paintball');
  const page = g.page.locator('#howto');
  const more = page.locator('details');
  const summary = more.locator('summary');
  const keys = page.locator('header .keys');
  await expect(page.locator('ol > li').filter({ visible: true })).toHaveCount(4);
  await expect(keys).toContainText('W');
  await expect(more).not.toHaveAttribute('open');

  await summary.focus();
  await g.page.keyboard.press('Enter');
  await expect(more).toHaveAttribute('open');
  const last = more.locator('canvas').last();
  await last.scrollIntoViewIfNeeded();
  await expect.poll(() => colors(last), { message: 'pictures under More are drawn' }).toBeGreaterThan(5);

  // Settings change what the page says, and Explore has far less to say.
  const mode = async (name: string, says: string) => {
    await settings(g);
    await g.page.locator('#first').getByRole('button', { name }).click();
    await g.page.locator('#closerules').click();
    await expect(page.locator('ol').first()).toContainText(says);
    await expect(more).toHaveAttribute('open');
  };
  await mode('Capture the Flag', 'Capture their flag');
  await mode('Freeze Tag', 'Thaw a teammate');
  await expect(page.locator('ol').first()).toContainText('9 seconds');
  await mode('Explore', 'Go underground');
  await mode('Elimination', 'Stay inside the ring');

  await pad(g, ['down'], 100);
  await expect(keys).toContainText('Left stick');
  await expect(keys).not.toContainText('Move the mouse');
  await expect(more).toHaveAttribute('open');

  // A controller can fold it away too.
  await summary.focus();
  await pad(g, ['A'], 100);
  await expect(more).not.toHaveAttribute('open');
  await g.page.keyboard.press('Shift');
  await expect(keys).toContainText('Move the mouse');
});

test('an admin turns things off on one player’s screen from the menu, and a player runs a benchmark from the settings', async ({
  visit,
}) => {
  const admin = await visit('Admin');
  const g = await visit('Player');
  const sent: { t: string }[] = [];
  const heard: { t: string; o?: unknown }[] = [];
  g.page.on('websocket', ws => {
    ws.on('framesent', f => sent.push(JSON.parse(String(f.payload))));
    ws.on('framereceived', f => heard.push(JSON.parse(String(f.payload))));
  });
  const switches = () => heard.filter(m => m.t === 'tune').at(-1)?.o;
  await admin.ctx.request.post('/admin/login', { form: { password: 'e2e' } });
  await join(g, await create(admin));
  await pick(admin, 'Paintball');
  await start(admin, [admin, g]);
  const menu = admin.page.locator('.pb-menu');
  const theirs = g.page.locator('.pb-menu');
  await menu.getByRole('button', { name: 'Performance', exact: true }).click({ timeout: 30_000 });
  const water = menu.getByRole('switch', { name: 'Water for Player' });
  await expect(water).toBeChecked();
  await water.click();
  await expect(water).not.toBeChecked();
  await menu.getByLabel('View distance for Player').selectOption('100');
  await expect.poll(switches).toEqual({ noWater: true, far: 100 });
  await menu.getByRole('button', { name: 'Reset Player' }).click();
  await expect(water).toBeChecked();
  await expect.poll(switches).toEqual({});

  await expect(theirs.locator('.go')).toBeVisible({ timeout: 30_000 });
  await expect(theirs.getByRole('button', { name: 'Performance', exact: true })).toHaveCount(0);
  await theirs.getByRole('button', { name: 'Settings', exact: true }).click();
  await g.page.getByRole('button', { name: 'Run benchmark' }).click();
  const flight = g.page.locator('.pb-flight');
  await expect(flight).toContainText('s left');
  await expect(theirs).toBeHidden();
  await flight.getByRole('button', { name: 'Stop' }).click();
  await expect(flight).toContainText('Benchmark stopped');
  await expect(theirs).toBeVisible();
  expect(sent.some(m => m.t === 'bench')).toBe(false);
});

test('team wheel sends a keyboard order and a right-stick order, with named replies', async ({ visit }) => {
  const g = await visit('Host', { pad: true });
  const page = g.page;
  await create(g);
  await pick(g, 'Paintball');
  await start(g);
  await page
    .locator('.pb-menu')
    .getByRole('button', { name: /to play$/ })
    .click();
  await until(
    g,
    () => g.last?.view.phase === 'play',
    async () => {},
  );
  const wheel = page.locator('.pb-orders');
  await page.keyboard.down('KeyB');
  await expect(wheel).toBeVisible();
  await page.keyboard.press('Digit1');
  await expect(wheel.locator('.chosen')).toHaveText('1 Follow me');
  await page.keyboard.up('KeyB');
  await expect(wheel).toBeHidden();
  await told(
    g,
    () => g.last?.own.reply?.order === 'Follow me' && g.last.own.reply.bots.length === 1,
    'a teammate accepted',
  );
  await expect(page.getByText(/^Follow me · .* on it$/)).toBeVisible();
  const at = g.last!.own.reply.at;
  await until(
    g,
    s => s.view.tick > at + 60,
    async () => {},
  );
  await page.evaluate(() => (window as any).fakePad.set([0, 0, 1, -0.3], [15]));
  await expect(wheel.locator('.chosen')).toHaveText('Attack here');
  await page.evaluate(() => (window as any).fakePad.set([0, 0, 0, 0], []));
  await told(g, () => g.last?.own.reply?.order === 'Attack here', 'the team got the second order');
});
