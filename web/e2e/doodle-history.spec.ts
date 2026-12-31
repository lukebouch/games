import { create, expect, join, pick, settings, start, test, type Guest } from './kit.ts';

const dot = (g: Guest) =>
  g.page
    .locator('.dd-canvas')
    .evaluate((canvas: HTMLCanvasElement) => Array.from(canvas.getContext('2d')!.getImageData(400, 300, 1, 1).data));
const ink = [0, 0, 0, 255];
const white = [255, 255, 255, 255];

test('the artist can recover a cleared canvas and redo it for everyone', async ({ visit }) => {
  const artist = await visit('Jo', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  const guest = await visit('Lee');
  await join(guest, await create(artist));
  await pick(artist, 'Doodle Dash');
  await settings(artist);
  await artist.page.locator('#settings').getByLabel('Robots').selectOption('0');
  await start(artist, [artist, guest]);
  const { page } = artist;
  await page.locator('.dd-choice-btn').first().tap();
  const tools = page.locator('.dd-tools');
  const action = (name: string) => tools.getByRole('button', { name, exact: true });
  const undo = action('Undo');
  const redo = action('Redo');
  await expect(redo).toBeDisabled();
  await expect(guest.page.locator('.dd-tools')).toBeHidden();
  const draw = page.locator('.dd-canvas');
  await draw.tap();
  await expect.poll(() => dot(guest)).toEqual(ink);
  await action('Clear canvas').tap();
  await expect.poll(() => dot(guest)).toEqual(white);
  await undo.tap();
  await expect.poll(() => dot(artist)).toEqual(ink);
  await expect.poll(() => dot(guest)).toEqual(ink);
  await redo.tap();
  await expect.poll(() => dot(guest)).toEqual(white);
  await page.keyboard.press('Control+z');
  await expect.poll(() => dot(guest)).toEqual(ink);
  await page.keyboard.press('Meta+Shift+z');
  await expect.poll(() => dot(guest)).toEqual(white);
  await page.keyboard.press('z');
  await expect(redo).toBeEnabled();
  await draw.tap({ position: { x: 30, y: 30 } });
  await expect(redo).toBeDisabled();
  await page.locator('.dd-input').fill('y');
  await page.keyboard.press('z');
  await expect(page.locator('.dd-input')).toHaveValue('yz');
  await expect(redo).toBeDisabled();
});
