import { create, expect, finger, join, pick, settings, start, test, told } from './kit.ts';
import { fitCourse } from '../games/putter-cove/fit.ts';
import { HOLES } from '../games/putter-cove/course.ts';

test('Lantern Bay starts at Moonrise and uses the night greens on the card', async ({ visit }) => {
  const host = await visit('Coral');
  await create(host);
  await pick(host, 'Putter Cove');
  await settings(host);
  const { page } = host;
  await page
    .locator('#settings')
    .getByLabel(/^Course/)
    .selectOption({ label: 'Lantern Bay' });
  await expect.poll(() => host.room?.settings.course).toBe(1);
  await start(host);
  await expect(page.locator('.pc-foot')).toBeVisible();
  await expect(page.locator('.pc-foot')).toContainText('Shot 1');
  await expect(page.locator('.pc-sign')).toContainText('Moonrise');
  await page.keyboard.press('KeyF');
  await page.keyboard.press('Space');
  await expect(page.locator('.pc-card')).toContainText('Firefly Bend');
  await expect(page.locator('.pc-sign')).toContainText('Firefly Bend');
  await page.keyboard.press('KeyC');
  const sheet = page.getByRole('dialog', { name: 'Scorecard' });
  await expect(sheet.getByRole('columnheader', { name: /Moonrise/ })).toBeVisible();
  await expect(sheet.getByRole('row', { name: /Par/ }).locator('td')).toHaveText([
    '2',
    '3',
    '3',
    '2',
    '4',
    '4',
    '18',
    '',
  ]);
  await expect(sheet).toContainText('−1');
});

test('Putter Cove keeps a canceled pull private and the scorecard agrees after turning a phone', async ({ visit }) => {
  const ann = await visit('Ann');
  const bob = await visit('Bob', { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  await join(bob, await create(ann));
  await pick(ann, 'Putter Cove');
  await start(ann, [ann, bob]);
  const card = bob.page.locator('.pc-card');
  const play = bob.page.locator('.pc-foot');
  await expect(play).toBeVisible({ timeout: 20000 });
  await expect(play).toContainText('Shot 1');
  const sheet = bob.page.getByRole('dialog', { name: 'Scorecard' });
  await bob.page.getByRole('button', { name: /Scorecard/ }).tap();
  await expect(sheet.getByRole('row', { name: /Par/ })).toBeVisible();
  await expect(sheet).toContainText('Welcome Pier');
  await sheet.getByRole('button', { name: 'Done' }).tap();
  expect(bob.inputs).toHaveLength(0);
  await ann.page.mouse.move(460, 350);
  await ann.page.mouse.down();
  await ann.page.mouse.move(345, 380, { steps: 4 });
  expect(ann.inputs).toHaveLength(0);
  await ann.page.mouse.move(460, 350);
  await ann.page.mouse.up();

  // Pull straight up. This hole runs down the upright phone.
  await finger(bob, [0.5, 0.58], [0.5, 0.52], 100);
  await told(ann, () => ann.last?.view.players[1].strokes === 1, 'first putt');
  await expect(play).toContainText('Shot 2');
  expect(ann.last!.view.players[0].strokes).toBe(0);
  const b = bob.last!.view.players[1].ball;
  expect(b.x).toBeGreaterThan(HOLES[0].tee.x);
  expect(b.y).toBeCloseTo(HOLES[0].tee.y, 0);
  await bob.page.setViewportSize({ width: 667, height: 240 });
  const extent = bob.page.locator('.pc-extent');
  await expect(extent).toHaveClass(/wide/);
  const box = (await extent.boundingBox())!;
  const { camera } = fitCourse({ w: box.width, h: box.height, dpr: 1 }, { top: 0, left: 0, bottom: 0, right: 0 });
  const { x, y } = camera.at(HOLES[0].cup.x, HOLES[0].cup.y);
  await bob.page.touchscreen.tap(box.x + x, box.y + y);
  await expect(play).toContainText('In for 2');
  await ann.page.keyboard.press('KeyF');
  await ann.page.keyboard.press('Space');
  await expect(card).toBeVisible();
  await expect(card.locator('strong')).toHaveText(['All', '1', '2']);
  await expect(ann.page.locator('.pc-card strong')).toHaveText(['All', '1', '2']);
  await expect(card).toBeInViewport({ ratio: 1 });
  await expect(play).toBeVisible();
  await expect(play).toContainText('Shot 1');
  expect(bob.last!.view.hole).toBe(1);
  await ann.page.keyboard.press('KeyC');
  const book = ann.page.getByRole('dialog', { name: 'Scorecard' });
  await expect(book).toContainText('Through hole 1');
  await expect(book.getByRole('row', { name: /Ann/ }).locator('td').last()).toHaveText('−1');
  await expect(book.getByRole('row', { name: /Bob/ }).locator('td').last()).toHaveText('E');
  await ann.page.keyboard.press('Escape');
  await expect(book).not.toBeVisible();
  await bob.page.locator('.pc-sign').tap();
  await expect(sheet.getByRole('button', { name: 'Done' })).toBeInViewport();
  await sheet.getByRole('button', { name: 'Done' }).tap();
  expect(bob.inputs).toHaveLength(2);
});
