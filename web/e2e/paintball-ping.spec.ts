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
