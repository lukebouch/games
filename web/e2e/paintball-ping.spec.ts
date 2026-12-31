import { create, expect, join, pad, pick, settings, start, test, told } from './kit.ts';

test('Paintball teammates can point a spot out to each other with a tap, keys or a stick click', async ({ visit }) => {
  test.slow();
  const host = await visit('June', { pad: true });
  const mate = await visit('Wilhelmina Lee', {
    viewport: { width: 667, height: 320 },
    hasTouch: true,
    isMobile: true,
  });
  await join(mate, await create(host));
  await pick(host, 'Paintball');
  await settings(host);
  await host.page
    .locator('#settings')
    .getByLabel(/^People/)
    .selectOption({ label: 'All on one team' });
  await expect.poll(() => host.room?.settings.together).toBe(1);
  await start(host, [host, mate]);
  await host.page.locator('.pb-menu .go').first().click();
  const button = mate.page.locator('.pb-touch.orders');
  await expect(button).toBeVisible();
  const seen = host.page.locator('.team-ping span');
  const theirs = mate.page.locator('.team-ping span');
  await button.tap();
  await expect(seen).toHaveText(mate.name);
  await expect(theirs).toHaveText('You');
  await expect(seen).toBeVisible();
  await expect(mate.page.locator('.pb-orders')).toBeHidden();
  expect(mate.last!.own.reply).toBeUndefined();

  const ready = () => told(host, () => host.last?.view.tick > host.last?.own.ping?.at + 60, 'another ping is allowed');
  await ready();
  await host.page.keyboard.press('KeyP');
  await expect(theirs).toHaveText(host.name);
  await expect(seen).toHaveText('You');
  await host.page.keyboard.press('KeyY');
  await expect(host.page.locator('.pb-map')).toBeVisible();
  await expect(seen).toBeHidden();
  await host.page.keyboard.press('KeyY');
  await expect(seen).toBeVisible();
  await ready();
  const at = host.last!.own.ping.at;
  await pad(host, ['L3'], 100);
  await expect(theirs).toBeHidden();
  await expect(seen).toBeHidden();
  expect(host.last!.own.ping).toBeUndefined();
  expect(host.last!.view.tick - at).toBeLessThan(360); // It was taken down before it could expire.
});

test('aim a Paintball ping on the map with the keys or right stick, or close it to cancel', async ({ visit }) => {
  test.slow();
  const host = await visit('Yuri', { pad: true });
  await create(host);
  await pick(host, 'Paintball');
  await start(host);
  const { page } = host;
  await page.locator('.pb-menu .go').first().click();
  await told(host, () => host.last?.view.phase === 'play', 'in play');
  const field = page.locator('.map-call');
  const target = field.locator('i');
  await page.keyboard.press('KeyY');
  await expect(field).toBeVisible();
  await page.keyboard.down('KeyP');
  await expect(target).toBeVisible();
  await page.keyboard.press('KeyY');
  await expect(target).toBeHidden();
  await page.keyboard.up('KeyP');
  await page.keyboard.press('KeyY');
  await expect(field).toBeVisible();
  expect(host.last!.own.ping).toBeUndefined();
  await page.keyboard.down('KeyP');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.up('KeyP');
  await told(host, () => host.last?.own.ping, 'a mark right of centre');
  const { at, p } = host.last!.own.ping;
  expect(p[0]).toBeGreaterThan(0);
  expect(p[2]).toBe(0);
  await told(host, () => host.last?.view.tick > at + 60, 'ready to mark again');
  await page.evaluate(() => (window as any).fakePad.set([0, 0, -1, 0], [10]));
  await expect(target).toBeVisible();
  await expect.poll(async () => target.evaluate(e => parseFloat(e.style.left))).toBeLessThan(40);
  await page.evaluate(() => (window as any).fakePad.set([0, 0, 0, 0], []));
  await told(host, () => host.last?.own.ping?.at > at, 'a mark left of centre');
  expect(host.last!.own.ping.p[0]).toBeLessThan(0);
});
