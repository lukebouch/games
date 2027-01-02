import { DEFENSE_ONLY, MAP_NAMES } from '../games/paintball/rules.ts';
import { create, expect, join, pad, pick, settings, test, told } from './kit.ts';

test('the map grid follows the mode, loads only the chosen level and keeps guests read-only', async ({ visit }) => {
  const host = await visit('Ann');
  const guest = await visit('Bo');
  const { page } = host;
  await join(guest, await create(host));
  const files: string[] = [];
  page.on('request', r => {
    if (r.url().includes('/assets/')) files.push(r.url());
  });
  await pick(host, 'Paintball');
  await settings(host);
  const toggle = page.locator('#allmaps');
  const grid = page.locator('#map-grid');
  await expect(grid).toHaveCount(0);
  await expect(page.locator('#showcase .mosaic img')).toHaveCount(4);
  // The random preview already shows four maps and preloads its two neighbours.
  expect(files.some(url => /pirate-cove-.*webp/.test(url))).toBe(false);
  await toggle.click();
  await expect(grid.getByRole('button', { name: /Old Town/ })).toContainText('Up to 16');
  const map = grid.getByRole('button', { name: /Pirate Cove/ });
  await expect(map).toContainText('Up to 16');
  await expect(grid.getByRole('button', { name: /Adventure Island/ })).toContainText('Up to 24');
  await expect(grid.getByText('Deep Freeze')).toHaveCount(0);
  await expect.poll(() => map.locator('img').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  expect(files.filter(url => /\.json$/.test(url))).toEqual([]);
  await grid.getByRole('button', { name: /Surprise me/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(grid.getByRole('button', { name: /Old Town/ })).toBeFocused();
  await map.click();
  await expect(toggle).toBeFocused();
  await expect(page.locator('#showcase h3')).toHaveText('Pirate Cove');
  await page.locator('#closerules').click();
  await told(guest, g => g.room?.settings.map === MAP_NAMES.indexOf('Pirate Cove'), 'the host picked this map');
  await settings(guest);
  await guest.page.locator('#allmaps').click();
  await expect(guest.page.locator('#map-grid [aria-pressed=true]')).toContainText('Pirate Cove');
  await expect(guest.page.locator('#map-grid button:enabled')).toHaveCount(0);
  await settings(host);
  await page.locator('#first').getByRole('button', { name: 'Attack & Defend' }).click();
  await toggle.click();
  await expect(grid.locator('b')).toHaveText(['Surprise me', ...DEFENSE_ONLY]);
  await expect(guest.page.locator('#map-grid b')).toHaveText(['Surprise me', ...DEFENSE_ONLY]);
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(page.locator('#showcase h3')).toHaveText('Surprise me');
  await expect
    .poll(() => files.filter(url => /\.json$/.test(url)))
    .toEqual([expect.stringMatching(/pirate-cove-.*\.json$/)]);
});

test('on a phone a host can jump directly to a Splashdown island, or use B to keep this one', async ({ visit }) => {
  const g = await visit('Lee', { pad: true, hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  await create(g);
  await pick(g, 'Splashdown');
  await settings(g);
  const { page } = g;
  const toggle = page.locator('#allmaps');
  await toggle.tap();
  await expect(page.locator('#map-grid b')).toHaveText(['Splashdown Island', 'Cinder Peak', 'Parrot Keys']);
  await pad(g, ['B'], 120);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#showcase h3')).toHaveText('Splashdown Island');
  await toggle.tap();
  await page.locator('#map-grid').getByText('Parrot Keys').tap();
  await expect(page.locator('#showcase h3')).toHaveText('Parrot Keys');
  await page.locator('#closerules').tap();
  await told(g, g => g.room?.settings.map === 2, 'picked Parrot Keys');
});
