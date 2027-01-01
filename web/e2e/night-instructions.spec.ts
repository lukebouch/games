import { create, expect, join, pick, start, test } from './kit.ts';

test('both Night Shift roles can read the full briefing on a phone before the lights go out', async ({ visit }) => {
  const phone = (name: string, width: number, height: number) =>
    visit(name, { hasTouch: true, isMobile: true, viewport: { width, height } });
  const guard = await phone('Sam', 568, 320);
  const code = await create(guard);
  const thief = await phone('Robin', 320, 568);
  await join(thief, code);
  await pick(guard, 'Night Shift');
  await start(guard, [guard, thief]);
  await Promise.all(
    [guard, thief].map(async ({ page }) => {
      const card = page.locator('.ns-card:not(.ns-report)');
      await expect(card).toBeVisible();
      const layout = await card.evaluate(e => ({
        fits: e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1,
        top: e.getBoundingClientRect().top,
        bar: document.querySelector('#bar')!.getBoundingClientRect().bottom,
      }));
      expect(layout.fits).toBe(true);
      expect(layout.top).toBeGreaterThanOrEqual(layout.bar);
      await expect(card).toBeHidden();
      await expect(page.locator('.ns-move')).toBeVisible();
      const canvas = await page.locator('.ns-room canvas').boundingBox();
      const move = await page.locator('.ns-move').boundingBox();
      expect(canvas!.x >= move!.x + move!.width - 1 || canvas!.y + canvas!.height <= move!.y + 1).toBe(true);
    }),
  );
});
