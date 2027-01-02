import { create, expect, pick, settings, test } from './kit.ts';

test('a long map caption fits between the controls even on a small phone', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  const mode = g.page.locator('#first').getByRole('button', { name: 'Attack & Defend' });
  await mode.click();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  const map = g.page.locator('#showcase');
  const next = map.getByRole('button', { name: 'Next map' });
  await next.click();
  await next.click();
  await expect(map.locator('h3')).toHaveText('Operation Sandcastle');

  for (const viewport of [
    { width: 320, height: 568 },
    { width: 667, height: 375 },
  ]) {
    await g.page.setViewportSize(viewport);
    const clear = await map.evaluate(async box => {
      await document.fonts.ready;
      const outer = box.getBoundingClientRect();
      const controls = Array.from(box.querySelectorAll('button, .note, ol'), e => e.getBoundingClientRect());
      return Array.from(box.querySelectorAll('h3,p')).every(e => {
        const r = e.getBoundingClientRect();
        return (
          r.top >= outer.top &&
          r.bottom <= outer.bottom &&
          e.scrollWidth <= e.clientWidth &&
          controls.every(c => r.bottom <= c.top || r.top >= c.bottom || r.right <= c.left || r.left >= c.right)
        );
      });
    });
    expect(clear).toBe(true);
  }
});
