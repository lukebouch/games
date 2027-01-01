import { create, expect, pick, settings, test } from './kit.ts';

test('Reset cancels the map still on its way and forgets it for the next room', async ({ visit }) => {
  const g = await visit();
  const { page } = g;
  const maps: number[] = [];
  page.on('websocket', ws =>
    ws.on('framesent', f => {
      const m = JSON.parse(String(f.payload));
      if (m.t === 'set' && m.key === 'map') maps.push(m.value);
    }),
  );
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  await page
    .locator('#settings')
    .getByLabel(/^Time of day/)
    .selectOption({ label: 'Night' });
  const reset = page.locator('#reset');
  await expect(reset).toBeEnabled();
  await page.clock.install();
  // Step and reset within the same turn, even on a busy machine.
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('#showcase .next')!.click();
    document.querySelector<HTMLButtonElement>('#reset')!.click();
  });
  await page.clock.fastForward(800);
  await expect(reset).toBeDisabled();
  await expect(page.locator('#showcase h3')).toHaveText('Surprise me');
  expect(g.room!.settings.map).toBe(-1);
  expect(maps).toEqual([]);
  // A pending map by itself should enable Reset, before the server has had a chance to hear of it.
  const enabled = await page.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('#showcase .next')!.click();
    await Promise.resolve();
    const reset = document.querySelector<HTMLButtonElement>('#reset')!;
    const enabled = !reset.disabled;
    reset.click();
    return enabled;
  });
  expect(enabled).toBe(true);
  await page.locator('#closerules').click();
  expect(maps).toEqual([]);
  await page.locator('#leave').click();
  await create(g);
  await pick(g, 'Paintball');
  expect(g.room!.settings.map).toBe(-1);
});
