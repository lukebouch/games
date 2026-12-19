import { create, expect, pick, settings, start, test, told } from './kit.ts';
import { OFF } from '../games/shelf.ts';

test.skip(OFF.includes('iron-tide'), 'Iron Tide is off the shelf');

test('Iron Tide fills the game area and fires from the helm', async ({ visit }) => {
  const g = await visit('Captain', { viewport: { width: 1120, height: 700 } });
  await create(g);
  await pick(g, 'Iron Tide');
  await start(g);
  const canvas = g.page.locator('#stage canvas').first();
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate(c => c.clientWidth / innerWidth)).toBeGreaterThan(0.96);
  await told(g, g => g.last?.view.phase === 'play', 'under way');
  await g.page.keyboard.down('Space');
  await told(g, g => g.last?.view.shots.some((s: { id: number }) => s.id === g.id), 'a volley from the player');
  await g.page.keyboard.up('Space');
  await g.page.locator('#openoptions').click();
  const graphics = g.page.locator('#options').getByRole('combobox', { name: 'Graphics' });
  await expect(graphics).toHaveValue('Auto');
  await graphics.selectOption({ value: 'High' });
  const resolution = () => canvas.evaluate(c => (c as HTMLCanvasElement).width);
  const width = await canvas.evaluate(c => c.clientWidth);
  // A slow machine (as here, drawing without a graphics card) is let down to 0.6 of the CSS pixels even on High, but no further.
  await expect.poll(resolution).toBeGreaterThanOrEqual(Math.floor(width * 0.6));
  await graphics.selectOption({ value: 'Low' });
  await expect.poll(resolution).toBeLessThan(width);
});

test('Iron Tide’s graphics are in the settings on a phone in open ocean', async ({ visit }) => {
  const g = await visit('Captain', { viewport: { width: 390, height: 844 }, hasTouch: true });
  await create(g);
  await pick(g, 'Iron Tide');
  await settings(g);
  await g.page.getByRole('combobox', { name: 'Waters' }).selectOption({ label: 'Open ocean' });
  await start(g);
  await told(g, g => g.last?.view.phase === 'play', 'under way');
  await g.page.locator('#openoptions').tap();
  const graphics = g.page.locator('#options').getByRole('combobox', { name: 'Graphics' });
  await expect(graphics).toBeInViewport({ ratio: 1 });
  await graphics.selectOption({ value: 'Medium' });
  await expect(graphics).toHaveValue('Medium');
});
