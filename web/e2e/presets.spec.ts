import { create, expect, hit, join, pad, pick, settings, test, told } from './kit.ts';

test('the host can reuse a named setup after a reload and guests only see the choices', async ({ visit }) => {
  const ann = await visit('Ann', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const bob = await visit('Bob');
  const { page } = ann;
  const sent: string[] = [];
  page.on('websocket', ws => ws.on('framesent', f => sent.push(String(f.payload))));
  await join(bob, await create(ann));
  await pick(ann, 'Paintball');
  await settings(ann);
  await settings(bob);
  await expect(bob.page.locator('#presets')).toHaveCount(0);
  await page
    .locator('#settings')
    .getByLabel(/^Time of day/)
    .selectOption({ label: 'Night' });
  await told(bob, () => bob.room?.settings.time === 1, 'a night game');
  await page.locator('#showcase .next').tap();
  await page.locator('#presets').tap();
  await page.getByLabel('Preset name').fill('Thursday night');
  const save = page.locator('#preset-panel button.go');
  await save.tap();
  const row = page.getByRole('group', { name: 'Thursday night' });
  await expect(row).toContainText('Old Town');
  await expect(save).toBeDisabled();
  await page.locator('#reset').tap();
  await told(bob, () => bob.room?.settings.time === 0 && bob.room?.settings.map === -1, 'defaults');
  await page.reload();
  await hit(ann, page.locator('#enter'));
  await settings(ann);
  await page.locator('#presets').tap();
  await row.getByRole('button', { name: 'Remove' }).tap();
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).tap();
  await expect(row.getByRole('button', { name: 'Use' })).toBeEnabled();
  // Preview the last map and restore in the same turn. It must never replace the saved first one.
  await page.evaluate(() => {
    document.querySelector<HTMLButtonElement>('#showcase .prev')!.click();
    document.querySelector<HTMLButtonElement>('.preset .use')!.click();
  });
  await page.locator('#closerules').tap();
  await told(
    bob,
    () => bob.room?.settings.time === 1 && bob.room?.settings.map === 0,
    'the host restored the game settings',
  );
  await expect(bob.page.locator('#showcase h3')).toHaveText('Old Town');
  expect(
    sent
      .map(m => JSON.parse(m))
      .filter(m => m.t === 'set' && m.key === 'map')
      .every(m => m.value === 0),
  ).toBe(true);
  expect(sent.some(m => m.includes('Thursday night'))).toBe(false);
});

test('a preset needs no typing and works for this page when the browser refuses storage', async ({ visit }) => {
  const ann = await visit('Ann', { pad: true });
  const { page } = ann;
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith('presets:')) throw new DOMException('Full', 'QuotaExceededError');
      set.call(this, k, v);
    };
  });
  await create(ann);
  await pick(ann, 'Boom Party');
  await settings(ann);
  await page.locator('#presets').click();
  await page.locator('#preset-panel button.go').focus();
  await pad(ann, ['A'], 150);
  await expect(page.locator('#preset-panel')).toContainText('until you reload');
  const row = page.getByRole('group', { name: 'Boom Party 1' });
  await expect(row).toBeVisible();
  await page.locator('#closerules').click();
  await settings(ann);
  await page.locator('#presets').click();
  await expect(row).toBeVisible();
  await page.reload();
  await hit(ann, page.locator('#enter'));
  await settings(ann);
  await page.locator('#presets').click();
  await expect(row).toHaveCount(0);
});
