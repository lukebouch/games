import { create, expect, pad, pick, start, test, told } from './kit.ts';

test('Night Shift zoom follows one player and keeps their choice through a reload', async ({ visit }) => {
  const host = await visit('Reed', {
    hasTouch: true,
    isMobile: true,
    pad: true,
    viewport: { width: 390, height: 844 },
  });
  const { page } = host;
  await create(host);
  await pick(host, 'Night Shift');
  await start(host);
  await told(host, () => host.last?.view.phase === 'play', 'the shift started');
  await page.touchscreen.tap(20, 200);
  const floor = page.locator('.ns-room canvas');
  const scale = () => floor.evaluate(c => (c as HTMLCanvasElement).getContext('2d')!.getTransform().a);
  const zoom = page.getByRole('button', { name: 'Zoom in' });
  await expect(zoom).toBeVisible();
  const wide = await scale();
  await zoom.tap();
  await expect.poll(scale).toBeGreaterThan(wide * 1.4);
  await page.reload();
  await page.locator('#enter').tap();
  await expect.poll(scale).toBeGreaterThan(wide * 1.4);
  await pad(host, ['RB'], 180);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('night-shift-closeup'))).toBe('false');
  await page.keyboard.press('KeyZ');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('night-shift-closeup'))).toBe('true');
});
