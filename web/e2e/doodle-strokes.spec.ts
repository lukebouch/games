import { create, expect, join, pick, settings, start, test, told } from './kit.ts';

test('a guesser sees the far end of a long drag and a single Undo removes it', async ({ visit }) => {
  const host = await visit('Jo');
  const other = await visit('Lee');
  await join(other, await create(host));
  await pick(host, 'Doodle Dash');
  await settings(host);
  const { page } = host;
  await page.locator('#settings').getByLabel('Robots').selectOption('0');
  await start(host, [host, other]);
  await page.locator('.dd-choice-btn').first().click();
  await expect(page.locator('.dd-tools')).toBeVisible();
  const box = (await page.locator('.dd-canvas').boundingBox())!;
  const go = (x: number, y: number, steps = 1) =>
    page.mouse.move(box.x + box.width * x, box.y + box.height * y, { steps });
  await go(0.1, 0.2);
  await page.mouse.down();
  await go(0.9, 0.4, 110);
  await go(0.1, 0.6, 110);
  await go(0.9, 0.8, 110);
  await page.mouse.up();
  const reachesEnd = () =>
    other.page.locator('.dd-canvas').evaluate((canvas: HTMLCanvasElement) => {
      const pixels = canvas.getContext('2d')!.getImageData(712, 474, 12, 12).data;
      return pixels.some(v => v < 80);
    });
  await expect.poll(reachesEnd).toBe(true);
  await page.keyboard.press('z');
  await told(other, g => g.last?.view.draw.length === 0, 'one undo removed the whole line');
  await expect.poll(reachesEnd).toBe(false);
  await page.keyboard.press('y');
  await expect.poll(reachesEnd).toBe(true);
});
