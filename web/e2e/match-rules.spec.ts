import { create, expect, join, pick, settings, test } from './kit.ts';

test('the guest sees the rules and seat limit as the host changes them', async ({ visit }) => {
  const host = await visit('Ann');
  const guest = await visit('Bo', { viewport: { width: 320, height: 568 } });
  await join(guest, await create(host));
  await pick(host, 'Paintball');
  const rules = guest.page.locator('#matchrules');
  const players = guest.page.locator('#chosen .caption small');
  await expect(rules.locator('dd')).toHaveText(['Splat Battle', 'Surprise me', '5 min']);
  await expect(players).toHaveText('1–24 players');
  await settings(host);
  const { page } = host;
  await page.getByRole('button', { name: 'Next map' }).click();
  await expect(rules.locator('dd')).toHaveText(['Splat Battle', 'Old Town', '5 min']);
  await expect(players).toHaveText('1–16 players');
  await page.locator('#first').getByRole('button', { name: 'Explore' }).click();
  await page.locator('#settings').getByLabel('Time of day').selectOption({ label: 'Night' });
  await expect(rules.locator('dt')).toHaveText(['Mode', 'Map', 'Time of day']);
  await expect(rules.locator('dd')).toHaveText(['Explore', 'Old Town', 'Night']);
  await page.locator('#reset').click();
  await expect(rules.locator('dd')).toHaveText(['Splat Battle', 'Surprise me', '5 min']);
  await expect(players).toHaveText('1–24 players');
  await page.locator('#closerules').click();
  await page.locator('#change').click();
  await pick(host, 'Doodle Dash');
  await expect(rules.locator('dd')).toHaveText(['3 rounds', '80 seconds', '2 letters']);
  await expect(guest.page.locator('#rules')).not.toBeVisible();
});
