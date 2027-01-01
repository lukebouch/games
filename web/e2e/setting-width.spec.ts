import { create, expect, pick, settings, test } from './kit.ts';

test('long setting choices fit the closed select on phones and in both desktop columns', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await pick(g, 'Splashdown');
  await settings(g);
  const fields = g.page.locator('#settings');
  await expect(fields.getByLabel('Surprise')).toBeVisible();
  for (const width of [320, 390, 1024]) {
    await g.page.setViewportSize({ width, height: 700 });
    const cut = await fields.locator('select').evaluateAll(async selects => {
      await document.fonts.ready;
      const measure = document.createElement('canvas').getContext('2d')!;
      return selects.flatMap(e => {
        const style = getComputedStyle(e);
        measure.font = [style.fontWeight, style.fontSize, style.fontFamily].join(' ');
        measure.letterSpacing = style.letterSpacing;
        const room = e.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return Array.from(e.querySelectorAll('option'), o => o.label).filter(
          text => measure.measureText(text).width > room,
        );
      });
    });
    expect(cut).toEqual([]);
    expect(await fields.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
  }
});
