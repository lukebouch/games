import { create, expect, join, pick, settings, start, test } from './kit.ts';
import { maps } from '../games/night-shift/maps/index.ts';

test('the Night Shift settings preview the real floor plans and start the displayed museum', async ({ visit }) => {
  const host = await visit('June', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const guest = await visit('Sam');
  await join(guest, await create(host));
  await pick(host, 'Night Shift');
  await settings(host);
  await settings(guest);
  const show = host.page.getByRole('group', { name: 'Museum', exact: true });
  await expect(show.locator('.mosaic img')).toHaveCount(Math.min(4, maps.length));
  const next = show.getByRole('button', { name: 'Next museum' });
  await expect(guest.page.getByRole('button', { name: 'Next museum' })).toHaveCount(0);
  for (const m of maps) {
    await next.tap();
    await expect(show.locator('h3')).toHaveText(m.name);
    await expect.poll(() => show.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(500);
  }
  await expect(guest.page.locator('#showcase h3')).toHaveText(maps.at(-1)!.name);
  await start(host, [host, guest]);
  expect(host.last!.view.map).toBe(maps.length - 1);
});
