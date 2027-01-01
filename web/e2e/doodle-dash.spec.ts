// What Doodle Dash keeps on the canvas, in a real browser, as only one draws lines and fills to the dot as it will.
import type { Page } from '@playwright/test';
import { expect, test } from './kit.ts';
import type { Doodle } from './doodle-dash-canvas.ts';

async function open(page: Page) {
  const { build } = await import('vite');
  const bundle = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, rolldownOptions: { input: './e2e/doodle-dash-canvas.ts' } },
  });
  if (!('output' in bundle)) throw new Error('Expected one canvas fixture');
  await page.addScriptTag({ content: bundle.output[0].code });
}
declare const doodle: Doodle;

test('a drawing is to the dot what drawing it all again gives, however late, undone or cut off', async ({ page }) => {
  await open(page);
  // Confirmed at once, a third of a second late, and later than several strokes take.
  for (const late of [0, 10, 40]) {
    for (let seed = 1; seed <= 3; seed++) {
      const { checks, wrong } = await page.evaluate(([s, l]) => doodle.play(s, l, 100), [seed * 7 + late, late]);
      expect(wrong).toEqual([]);
      expect(checks).toBeGreaterThan(40);
    }
  }
});

test('letting go of a stroke does no fill again, and undoing hardly any', async ({ page }) => {
  await open(page);
  const { lift, undos } = await page.evaluate(() => doodle.redone(100));
  expect(lift).toBe(0);
  // The stroke, and then the last fill.
  expect(undos.slice(0, 2)).toEqual([0, 0]);
  undos.forEach((n, i) => expect(n).toBeLessThan(2 * Math.max(1, i)));
  expect(undos.reduce((a, b) => a + b)).toBeLessThan(400);
});
