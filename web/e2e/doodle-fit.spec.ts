import { create, expect, join, pick, settings, start, test, told, type Guest } from './kit.ts';

async function paper(g: Guest) {
  const canvas = g.page.locator('.dd-canvas');
  await expect
    .poll(() =>
      canvas.evaluate(e => {
        const { x, y, width: w, height: h } = e.getBoundingClientRect();
        return (
          h >= 140 &&
          Math.abs(w - (h * 4) / 3) < 1 &&
          [
            [0.1, 0.1],
            [0.9, 0.1],
            [0.1, 0.9],
            [0.9, 0.9],
          ].every(([u, v]) => document.elementFromPoint(x + u * w, y + v * h) === e)
        );
      }),
    )
    .toBe(true);
}

test('the Doodle Dash canvas stays usable and in proportion when a phone turns', async ({ visit }) => {
  const portrait = { width: 320, height: 568 };
  const landscape = { width: 568, height: 320 };
  const host = await visit('Anne', { viewport: landscape, isMobile: true, hasTouch: true });
  const other = await visit('Lee', { viewport: portrait });
  await join(other, await create(host));
  await pick(host, 'Doodle Dash');
  await settings(host);
  await host.page.locator('#settings').getByLabel('Robots').selectOption('0');
  await start(host, [host, other]);
  const words = host.page.locator('.dd-choice-btn');
  await expect(words).toHaveCount(3);
  for (const word of await words.all()) await expect(word).toBeInViewport({ ratio: 1 });
  await words.last().tap();
  await expect(host.page.locator('.dd-tools')).toBeVisible();
  await paper(host);
  await paper(other);
  await host.page.locator('.dd-canvas').tap();
  await told(other, g => g.last?.view.draw.length, 'received the first mark');
  await host.page.setViewportSize(portrait);
  await other.page.setViewportSize({ width: 1360, height: 850 });
  await paper(host);
  await paper(other);
  await host.page.locator('.dd-swatch').nth(2).tap();
  await host.page.locator('.dd-canvas').tap();
  await told(other, g => g.last?.view.draw[1]?.c === 2, 'received a second mark in red');
  await other.page.locator('.dd-input').fill('a guess');
  await other.page.locator('.dd-send').click();
  await expect(host.page.locator('.dd-log')).toContainText('a guess');
});
