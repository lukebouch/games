import { create, expect, join, pick, settings, start, test } from './kit.ts';
import { HOUSE_NAMES } from '../games/moving-day/houses/names.ts';

test('compare the houses, then take the crew to the selected address', async ({ visit }) => {
  const host = await visit('Mack', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const code = await create(host);
  const guest = await visit('Pat');
  await join(guest, code);
  await pick(host, 'Moving Day');
  await settings(host);
  await settings(guest);
  const cards = (g: typeof host) => g.page.getByRole('group', { name: 'Which house?' });
  await expect(cards(host).getByRole('button', { name: /Surprise me/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(cards(guest).locator('button:enabled')).toHaveCount(0);
  await expect(cards(host).locator('img')).toHaveCount(HOUSE_NAMES.length);
  for (const name of HOUSE_NAMES) {
    const card = cards(host).locator('button').filter({ hasText: name });
    await card.tap();
    await expect(card).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => card.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(500);
    await expect(cards(guest).locator('[aria-pressed=true] b')).toHaveText(name);
  }
  expect(await cards(host).evaluate(e => e.scrollWidth - e.clientWidth)).toBe(0);
  await start(host, [host, guest]);
  for (const g of [host, guest]) expect(g.last!.view.house).toBe(HOUSE_NAMES.length - 1);
});
