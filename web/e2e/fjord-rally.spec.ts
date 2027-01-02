import { create, endMatch, expect, pick, settings, start, test, told } from './kit.ts';

test('Fjord Rally keeps a phone pilot’s gate after a retry', async ({ visit }) => {
  const g = await visit('Lark', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await create(g);
  await g.page.evaluate(() =>
    localStorage.setItem('hd:fjord:best:1', JSON.stringify(Array.from({ length: 11 }, (_, i) => (i + 1) * 5000))),
  );
  await pick(g, 'Hung Out to Dry');
  await settings(g);
  const form = g.page.locator('#settings');
  await form.getByLabel(/^Mode/).selectOption({ label: 'Fjord Rally' });
  await form.getByLabel(/^Robots(?! are)/).selectOption({ label: 'None' });
  await start(g);
  const card = g.page.locator('.hd-race');
  await expect(card).toContainText('Lap 1', { timeout: 60_000 });
  await told(g, () => g.last?.view.players[0].score === 1, 'flew through the first gate');
  await expect(card).toContainText('Gate 2/11');
  await expect(card).toContainText('Best 0:55.00');
  expect(g.last?.own.pins).toBe(0);
  await expect(g.page.locator('.hd-line')).toBeHidden();
  const life = g.last?.own.life;
  await g.page.getByRole('button', { name: 'Retry from the last gate' }).tap();
  await told(g, () => g.last?.own.life === life + 1, 'returned to the gate');
  await expect(card).toContainText('Gate 2/11');
  expect(g.last?.view.players[0].score).toBe(1);
  if (await g.page.locator('.hd-more').isVisible()) await g.page.locator('.hd-more').tap();
  await g.page.locator('#openoptions').tap();
  const ghost = g.page.getByRole('checkbox', { name: 'Show my best lap' });
  await expect(ghost).toBeChecked();
  await ghost.uncheck();
  await g.page.locator('#closeoptions').tap();
  expect(await g.page.evaluate(() => JSON.parse(localStorage.getItem('hung-out-to-dry:prefs')!).ghost)).toBe(false);
  if ((await g.page.locator('.hd-more').isVisible()) && !(await g.page.locator('#endmatch').isVisible()))
    await g.page.locator('.hd-more').tap();
  await endMatch(g);
});

test('the windsock and flying hints leave the Fjord Rally clock clear on a short screen', async ({ visit }) => {
  const g = await visit('Robin', { viewport: { width: 667, height: 240 } });
  await create(g);
  await pick(g, 'Hung Out to Dry');
  await settings(g);
  await g.page.locator('#settings').getByLabel(/^Mode/).selectOption({ label: 'Fjord Rally' });
  await start(g);
  const { page } = g;
  await expect(page.locator('.hd-race time')).toBeVisible({ timeout: 60000 });
  await expect(page.locator('.hd-keys .roll')).toBeInViewport({ ratio: 1 });
  const clock = await page.locator('.hd-race .hd-cloth').boundingBox();
  for (const item of [page.locator('.hd-fuel'), ...(await page.locator('.hd-keys p:not(.off)').all())]) {
    const rect = (await item.boundingBox())!;
    expect(rect.y >= clock!.y + clock!.height || rect.x >= clock!.x + clock!.width).toBe(true);
  }
  await endMatch(g);
});
