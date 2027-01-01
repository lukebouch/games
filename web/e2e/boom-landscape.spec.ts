import { create, expect, pick, settings, start, test } from './kit.ts';

test('the Boom Party hint leaves the toolbar, board and thumb controls clear in landscape', async ({ visit }) => {
  const host = await visit('Bernie', { viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });
  await create(host);
  await pick(host, 'Boom Party');
  await settings(host);
  await host.page
    .locator('#rules')
    .getByLabel(/^Robots(?! are)/)
    .selectOption('0');
  await start(host);
  const { page } = host;
  await expect(page.locator('#hint')).toContainText('Left thumb');
  await expect(page.locator('.drive .stick')).toBeVisible();
  for (const [width, height] of [
    [480, 320],
    [568, 320],
    [740, 360],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page.locator('#hint').evaluate(e => {
          const hint = e.getBoundingClientRect();
          const controls = document.querySelectorAll('#tools button, #clock, .board, .drive .stick, .aim .stick,.bomb');
          const overlaps = Array.from(controls).filter(c => {
            const r = c.getBoundingClientRect();
            return (
              r.width &&
              r.height &&
              r.left < hint.right &&
              r.right > hint.left &&
              r.bottom > hint.top &&
              r.top < hint.bottom
            );
          });
          const bar = document.querySelector('#bar')!,
            people = document.querySelector('#roster')!;
          if (bar.getBoundingClientRect().bottom > people.getBoundingClientRect().top) overlaps.push(people);
          return overlaps.map(c => c.id || c.className);
        }),
      )
      .toEqual([]);
    await expect(page.locator('#hint')).toBeInViewport({ ratio: 1 });
  }
});
