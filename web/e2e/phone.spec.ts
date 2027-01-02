import { create, endMatch, expect, finger, pick, settings, start, test, told, type Guest } from './kit.ts';

const insets = async (g: Guest, o: Record<string, number>) => {
  const c = await g.ctx.newCDPSession(g.page);
  await c.send('Emulation.setSafeAreaInsetsOverride' as any, { insets: o } as any);
};
const box = async (g: Guest, at: string) => {
  const r = (await g.page.locator(at).first().boundingBox())!;
  return { at, l: r.x, t: r.y, r: r.x + r.width, b: r.y + r.height };
};

for (const [width, height, notch] of [
  [874, 290, 62],
  [874, 402, 62],
  [667, 240, 0],
])
  test(`Hung Out to Dry fills a ${width}x${height} phone and nothing covers anything`, async ({ visit }, info) => {
    test.slow();
    const g = await visit('Wilhelmina Long', { viewport: { width, height }, hasTouch: true, isMobile: true });
    await create(g);
    await insets(g, { left: notch, right: notch, bottom: notch && 21 });
    await pick(g, 'Hung Out to Dry');
    await start(g);
    await told(g, () => g.last?.view.phase === 'play', 'playing', 60_000);
    await expect(g.page.locator('.hd-line')).toBeVisible({ timeout: 60_000 });
    expect(await box(g, '.hd-box canvas')).toMatchObject({ l: 0, t: 0, r: width, b: height });
    await g.page.locator('.hd-more').tap();
    await expect(g.page.locator('#leave')).toBeVisible();
    await g.page.screenshot({ path: info.outputPath('open.png') });
    for (const id of ['#leave', '#endmatch', '#openoptions', '#share'])
      await expect(g.page.locator(id)).toBeInViewport({ ratio: 0.99 });
    await g.page.locator('.hd-more').tap();
    await expect(g.page.locator('#leave')).toBeHidden();
    // It also goes when you fly on, and is gone when you come back from the settings.
    for (const at of ['.kit-stick', '.hd-boost']) {
      await g.page.locator('.hd-more').tap();
      await expect(g.page.locator('#leave')).toBeVisible();
      await g.page.locator(at).tap();
      await expect(g.page.locator('#leave')).toBeHidden();
    }
    await g.page.locator('.hd-more').tap();
    await g.page.locator('#openoptions').tap();
    await g.page.getByRole('button', { name: 'Done' }).tap();
    await expect(g.page.locator('#leave')).toBeHidden();
    // In the call, the microphone can still be reached.
    await g.page.locator('.hd-more').tap();
    await g.page.locator('#call').tap();
    await expect(g.page.locator('#mic')).toBeVisible();
    for (const id of ['#leave', '#hangup', '#endmatch'])
      await expect(g.page.locator(id)).toBeInViewport({ ratio: 0.99 });
    await g.page.locator('.hd-more').tap();
    // Nobody is flying, so they are all measured at once, whatever the plane is up to.
    const panels = [
      '.hd-line',
      '.hd-board .hd-cloth',
      '.hd-more',
      '#mic',
      '.kit-stick .stick',
      '.hd-boost',
      '.hd-fire',
      '.hd-roll',
    ];
    const measure = () =>
      g.page.evaluate(
        ats =>
          ats.map(at => {
            const e = document.querySelector(at);
            const r = e?.getBoundingClientRect();
            return r?.width ? { at, l: r.x, t: r.y, r: r.right, b: r.bottom } : null;
          }),
        panels,
      );
    let all: { at: string; l: number; t: number; r: number; b: number }[] = [];
    await expect
      .poll(async () => (all = (await measure()).filter(a => !!a)).length, { timeout: 60_000 })
      .toBe(panels.length);
    await g.page.screenshot({ path: info.outputPath('play.png') });
    for (const [i, a] of all.entries()) {
      expect
        .soft(a.l >= notch && a.r <= width - notch && a.t >= 0 && a.b <= height, `${a.at} is clear of the notch`)
        .toBe(true);
      for (const b of all.slice(i + 1))
        expect.soft(a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, `${a.at} over ${b.at}`).toBe(false);
    }
    await g.page.locator('.hd-more').tap();
    await endMatch(g);
  });

test('an iPhone is told once how to lose the browser bars, and only outside the Home Screen', async ({
  visit,
}, info) => {
  const iPhone = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)',
    viewport: { width: 402, height: 812 },
    hasTouch: true,
    isMobile: true,
  };
  const tip = (g: Guest) => g.page.locator('#hometip');
  const g = await visit('Phone', iPhone);
  await create(g);
  await insets(g, { bottom: 34 });
  await expect(tip(g)).toBeVisible();
  expect((await box(g, '#lobby')).b).toBe(812);
  await g.page.screenshot({ path: info.outputPath('lobby.png') });
  await tip(g).getByRole('button').tap();
  await expect(tip(g)).toHaveCount(0);
  await g.page.reload();
  await create(g);
  await expect(tip(g)).toHaveCount(0);
  const home = await visit('Home', iPhone);
  await home.page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { value: true });
  });
  await create(home);
  await expect(tip(home)).toHaveCount(0);
});

test('a player with a touch screen can go full screen, and leaving the room ends it', async ({ visit }) => {
  const g = await visit('Tablet', { viewport: { width: 1000, height: 700 }, hasTouch: true, isMobile: true });
  await create(g);
  await g.page.locator('#full').tap();
  await expect.poll(() => g.page.evaluate(() => !!document.fullscreenElement)).toBe(true);
  await g.page.locator('#leave').tap();
  await expect.poll(() => g.page.evaluate(() => !!document.fullscreenElement)).toBe(false);
  const desk = await visit('Desk');
  await create(desk);
  await expect(desk.page.locator('#full')).toBeHidden();
});

for (const mode of ['Splat Battle', 'Capture the Flag'])
  test(`Paintball keeps the field and touch controls clear on a phone in ${mode}`, async ({ visit }, info) => {
    test.slow();
    const g = await visit('Host', { viewport: { width: 874, height: 315 }, hasTouch: true, isMobile: true });
    await create(g);
    await insets(g, { left: 62, right: 62, bottom: 21 });
    await pick(g, 'Paintball');
    await settings(g);
    await g.page.locator('#first').getByRole('button', { name: mode }).click();
    const melee = g.page.locator('#settings').getByLabel(/^Melee attack/);
    await expect(melee).toHaveValue('0');
    const brush = mode === 'Capture the Flag';
    if (brush) {
      await melee.selectOption({ label: 'Paintbrush slap' });
      await g.page
        .locator('#settings')
        .getByLabel(/^Time of day/)
        .selectOption({ label: 'Night' });
    }
    await expect.poll(() => g.room!.settings.melee).toBe(brush ? 1 : 0);
    await g.page.locator('#closerules').click();
    await start(g);
    await expect(g.page.locator('.pb-bar')).toBeVisible();
    await expect(g.page.locator('.pb-touch.melee')).toHaveText(brush ? 'Brush' : 'Slosh');
    // Wait for the opening countdown so Team and the crosshair both take part in the check.
    await expect(g.page.locator('.pb-touch.orders')).toBeVisible();
    for (const [width, height, notch] of [
      [874, 315, 62],
      [667, 240, 0],
      [320, 480, 0],
      [320, 568, 0],
      [375, 667, 0],
      [480, 320, 0],
      [390, 780, 0],
    ]) {
      await insets(g, { left: notch, right: notch, bottom: notch && 21 });
      await g.page.setViewportSize({ width, height });
      await g.page.screenshot({ path: info.outputPath(`play-${width}x${height}.png`) });
      await expect(g.page.locator('#bar')).toBeHidden();
      expect(await box(g, '.pb-box')).toMatchObject({ l: 0, r: width });
      const controls = await g.page
        .locator(
          '.pb-gear,.pb-touch:not(.move,.look,[hidden]),.pb-top,.pb-status:not([hidden]),.pb-loadout,.pb-bar .rank,.pb-pick:not([hidden]),.stick,.pb-cross:visible',
        )
        .evaluateAll(nodes =>
          nodes.map(e => {
            const { left, top, right, bottom } = e.getBoundingClientRect();
            return { name: e.className, left, top, right, bottom };
          }),
        );
      for (const [i, a] of controls.entries()) {
        expect
          .soft(a.left >= notch && a.right <= width - notch && a.top >= 0 && a.bottom <= height, `${width} ${a.name}`)
          .toBe(true);
        for (const b of controls.slice(i + 1))
          expect
            .soft(
              a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
              `${width} ${a.name} over ${b.name}`,
            )
            .toBe(false);
      }
    }
    const map = g.page.locator('.pb-map canvas');
    for (const [width, height] of [
      [320, 568],
      [667, 240],
    ]) {
      await g.page.setViewportSize({ width, height });
      await g.page.getByLabel('Open the map').tap();
      await expect(map).toBeVisible();
      await expect(g.page.locator('.pb-touch.fire')).toBeHidden();
      await expect(g.page.locator('.pb-touch.look')).toBeHidden();
      await map.tap();
      await g.page.getByLabel('Close the map').tap();
      await expect(map).toBeHidden();
      await expect(g.page.locator('.pb-touch.fire')).toBeVisible();
    }
    await g.page.setViewportSize({ width: 390, height: 780 });
    const orders = g.page.locator('.pb-touch.orders');
    await expect(orders).toBeVisible();
    const button = (await orders.boundingBox())!;
    const stage = (await g.page.locator('#stage').boundingBox())!;
    const x = (button.x + button.width / 2 - stage.x) / stage.width;
    const y = (button.y + button.height / 2 - stage.y) / stage.height;
    await finger(g, [x, y], [x, y - 0.1], 120);
    await told(g, () => g.last?.own.reply?.order === 'Follow me', 'a drag from Team sent an order');
    await g.page.locator('.pb-gear:not(.pb-view)').tap();
    await expect(g.page.locator('#leave')).toBeVisible();
    await g.page.locator('.pb-menu .go').tap();
    await expect(g.page.locator('.pb-touch.fire')).toBeVisible();
  });

test('Splashdown opens its map on a phone held either way, and never takes the crosshair away', async ({
  visit,
}, info) => {
  test.slow();
  const g = await visit('Host', { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true });
  const $ = (at: string) => g.page.locator(at);
  await create(g);
  await pick(g, 'Splashdown');
  await start(g);
  await expect(g.page.getByLabel('Open the map')).toBeVisible({ timeout: 60_000 });
  // In the plane there is no gun in hand, though there is still somewhere to look.
  await expect($('.sd-hud.idle')).toBeVisible();
  await expect($('.sd-cross s')).toHaveCount(4);
  for (const arm of await $('.sd-cross s').all()) await expect(arm).toBeVisible();
  for (const [width, height] of [
    [667, 375],
    [390, 780],
  ]) {
    await g.page.setViewportSize({ width, height });
    await g.page.getByLabel('Open the map').tap();
    await expect($('.sd-map canvas')).toBeVisible();
    await expect($('.sd-touch.jump')).toBeHidden();
    await expect($('.stick')).toBeVisible();
    await g.page.screenshot({ path: info.outputPath(`map-${width}.png`) });
    const over = await $('.sd-gear,.sd-status,.stick').evaluateAll(nodes =>
      nodes
        .filter(e => e.checkVisibility())
        .map(e => {
          const { left, top, right, bottom } = e.getBoundingClientRect();
          return { name: e.className, left, top, right, bottom };
        }),
    );
    for (const [i, a] of over.entries()) {
      for (const b of over.slice(i + 1))
        expect
          .soft(
            a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
            `${width} ${a.name} over ${b.name}`,
          )
          .toBe(false);
    }
    await g.page.getByLabel('Close the map').tap();
    await expect($('.sd-map')).toBeHidden();
    await expect($('.sd-touch.jump')).toBeVisible();
  }
});
