import { create, expect, pick, settings, start, test } from './kit.ts';

test('a custom tee keeps course numbers when the round wraps', async ({ visit }) => {
  const host = await visit('June');
  await create(host);
  await pick(host, 'Putter Cove');
  await settings(host);
  const { page } = host;
  const form = page.locator('#settings');
  const tee = form.getByLabel(/^Start at/);
  await form.getByLabel(/^Holes/).selectOption('3');
  await tee.selectOption({ label: '8 · Smuggler’s Cut' });
  await expect.poll(() => host.room?.settings.sunnyStart).toBe(7);
  await form.getByLabel(/^Course/).selectOption({ label: 'Lantern Bay' });
  await expect(tee.locator('option:checked')).toHaveText('1 · Moonrise');
  await tee.selectOption({ label: '8 · Twin Moons' });
  await expect.poll(() => host.room?.settings.bayStart).toBe(7);
  await start(host);
  await expect(page.locator('.pc-foot')).toBeVisible();
  await expect(page.locator('.pc-foot')).toContainText('Shot 1');
  await expect(page.locator('.pc-sign')).toContainText('Twin Moons');
  await page.keyboard.press('KeyC');
  const sheet = page.getByRole('dialog', { name: 'Scorecard' });
  await expect(sheet.locator('thead tr:first-child th')).toHaveText(['Hole', '8', '9', '1', 'All', '±']);
  await expect(sheet.getByRole('row', { name: /Par/ }).locator('td')).toHaveText(['4', '5', '2', '11', '']);
  await expect(sheet.getByRole('columnheader', { name: '1 · Moonrise' })).toBeVisible();
});
