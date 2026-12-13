// Choosing a gun, as a mouse and keyboard player does.
import { create, expect, pick, settings, start, test, told } from './kit.ts';

test('paintball takes the gun clicked in the menu before play, and E puts the guns up in the base', async ({ visit }) => {
  const g = await visit('Host');
  await create(g);
  await pick(g, 'Paintball');
  await start(g);
  const menu = g.page.locator('.pb-menu');
  await expect(menu.getByRole('button', { name: /^Sniper:/ })).toBeVisible({ timeout: 30_000 });
  await menu.getByRole('button', { name: /^Sniper:/ }).click();
  await expect(menu.getByRole('button', { name: /^Sniper:/ })).toHaveAttribute('aria-pressed', 'true');
  await told(g, () => g.last?.own.me?.gun === 1, 'the server gave them the Sniper');

  await menu.getByRole('button', { name: /to play$/ }).click();
  await expect(menu).toBeHidden();
  // Still where they began, so the guns are a key away and not in the way.
  const cards = g.page.locator('.pb-pick');
  await expect(g.page.getByText('Press E to change your gun')).toBeVisible();
  await expect(cards).toBeHidden();
  await g.page.keyboard.press('KeyE');
  await expect(cards).toBeVisible();
  await g.page.keyboard.press('Digit3');
  await told(g, () => g.last?.own.me?.gun === 2, 'the server gave them the Pistol');
  await expect(cards).toBeHidden();
});

test('paintball elimination tells when the ring closes', async ({ visit }) => {
  const g = await visit('Host');
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  await g.page.getByRole('combobox', { name: 'Mode', exact: true }).selectOption({ label: 'Elimination' });
  await start(g);
  await told(g, () => g.last?.view.ring && g.last.view.phase === 'play', 'the ring is sent', 60_000);
  await g.page.locator('.pb-menu').getByRole('button', { name: /to play$/ }).click();
  await expect(g.page.getByText(/The ring closes in \d+:\d\d/)).toBeVisible();
});

test('paintball’s battery saver draws fewer pixels, and is remembered', async ({ visit }) => {
  const g = await visit('Host', { deviceScaleFactor: 2 });
  await create(g);
  await pick(g, 'Paintball');
  await start(g);
  const menu = g.page.locator('.pb-menu'), saver = menu.getByRole('checkbox', { name: 'Battery saver' }), canvas = g.page.locator('#stage canvas').first();
  await expect(saver).not.toBeChecked({ timeout: 30_000 });
  const sharp = () => canvas.evaluate((c: HTMLCanvasElement) => c.width / c.clientWidth);
  await expect.poll(sharp).toBeCloseTo(1.75, 1);
  const lighting = menu.getByRole('combobox', { name: 'Lighting' });
  await expect(lighting).toHaveValue('Auto');
  await lighting.selectOption('High');
  expect(await g.page.evaluate(() => localStorage.getItem('paintball:lighting'))).toBe('"High"');
  const rate = menu.getByRole('combobox', { name: 'Frame rate' });
  await expect(rate).toHaveValue('60');
  await rate.selectOption('Unlimited');
  expect(await g.page.evaluate(() => localStorage.getItem('frame-cap'))).toBe('0');
  await saver.check();
  await expect(lighting).toBeDisabled();
  await expect(lighting).toHaveValue('Low');
  await expect.poll(sharp).toBeCloseTo(1, 1);
  expect(await g.page.evaluate(() => localStorage.getItem('battery-saver'))).toBe('true');
  await expect(rate).toBeDisabled();
  await expect(rate).toHaveValue('30');
  await saver.uncheck();
  await expect(lighting).toBeEnabled();
  await expect(lighting).toHaveValue('High');
  await expect(rate).toHaveValue('0');
});
