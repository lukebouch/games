// Reporting a bug, with a picture of the game as it was.
import { create, drawn, expect, pick, start, test } from './kit.ts';
import type { Page } from '@playwright/test';

/** How many different colors are in the picture the report would send, roughly. Blank is one or two. */
const shot = (page: Page) => page.locator('#bugshot img').evaluate(async (img: HTMLImageElement) => {
  const b = await createImageBitmap(await (await fetch(img.src)).blob()), c = new OffscreenCanvas(160, 100).getContext('2d')!;
  c.drawImage(b, 0, 0, 160, 100);
  const d = c.getImageData(0, 0, 160, 100).data, seen = new Set<number>();
  for (let i = 0; i < d.length; i += 4) seen.add((d[i] >> 4 << 8) | (d[i + 1] >> 4 << 4) | d[i + 2] >> 4);
  return seen.size;
});

for (const game of ['Boom Party', 'JailBreak']) test(`F8 in ${game} takes a picture of the game, and the report is sent`, async ({ visit }) => {
  const g = await visit('Host');
  await create(g); await pick(g, game); await start(g); await drawn(g);
  await g.page.keyboard.press('F8');
  const dialog = g.page.locator('#bug');
  await expect(dialog).toBeVisible();
  await expect(g.page.locator('#bugtext')).toBeFocused();
  expect(await shot(g.page)).toBeGreaterThan(8);
  await expect(g.page.locator('#sendbug')).toBeDisabled();
  await g.page.locator('#bugtext').fill('My tank went through a wall');
  const sent = g.page.waitForRequest(r => r.url().endsWith('/bugs') && r.method() === 'POST');
  await g.page.locator('#sendbug').click();
  const body = (await sent).postDataJSON();
  expect(body).toMatchObject({ text: 'My tank went through a wall', name: 'Host', facts: { screen: 'game', room: g.code, phase: 'match' } });
  expect(body.picture).toMatch(/^data:image\/jpeg;base64,/);
  await expect(dialog.getByText('Thanks!')).toBeVisible();
  await expect(dialog).toBeHidden({ timeout: 5000 });
});

test('a bug can be reported from the front page, without a picture unless one is added', async ({ visit }) => {
  const g = await visit('Host');
  await g.page.goto('/');
  await g.page.locator('#joinbug').click();
  await expect(g.page.locator('#bug')).toBeVisible();
  await expect(g.page.locator('#bugshot')).toHaveCount(0);
  await g.page.locator('#bug input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64') });
  await expect(g.page.locator('#bugshot img')).toBeVisible();
  await g.page.locator('#bugtext').fill('The code boxes are cut off');
  await g.page.locator('#sendbug').click();
  await expect(g.page.getByText('Thanks!')).toBeVisible();
});

test('a voice note can be sent in place of writing', async ({ visit }) => {
  const g = await visit('Host');
  await g.page.goto('/');
  await g.page.locator('#joinbug').click();
  await g.page.locator('#recordvoice').click();
  await expect(g.page.locator('#bugvoice.recording')).toContainText('Recording 0:01');
  await g.page.locator('#stopvoice').click();
  await expect(g.page.locator('#bugvoice audio')).toBeVisible();
  const sent = g.page.waitForRequest(r => r.url().endsWith('/bugs') && r.method() === 'POST');
  await g.page.locator('#sendbug').click();
  const body = (await sent).postDataJSON();
  expect(body.text).toBe('');
  expect(body.audio).toMatch(/^data:audio\/webm;codecs=opus;base64,/);
  await expect(g.page.getByText('Thanks!')).toBeVisible();
});
