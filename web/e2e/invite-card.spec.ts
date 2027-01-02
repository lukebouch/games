import { renderSVG } from 'uqr';
import { create, expect, join, pick, start, test } from './kit.ts';

const picture = (link: string) => 'data:image/svg+xml,' + encodeURIComponent(renderSVG(link, { border: 4, ecc: 'M' }));

test('a phone shares the same invite it shows, then puts it away when play starts', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Alex', { hasTouch: true, isMobile: true, viewport: { width: 375, height: 667 } });
  const { page } = guest;
  await guest.ctx.addInitScript(() => {
    navigator.share = async data => {
      document.title = String(data?.url);
    };
  });
  const code = await create(host);
  await join(guest, code);
  const card = page.getByRole('dialog', { name: `Room ${code}` });
  await expect(page.locator('.room-qr')).toHaveCount(0);
  await page.locator('#roomfold').tap();
  await page.locator('#scan').tap();
  const qr = card.locator('img');
  await expect(qr).toHaveAttribute('src', picture(host.page.url()));
  await expect(qr).toBeInViewport({ ratio: 1 });
  await card.getByRole('button', { name: 'Spectator' }).tap();
  const watch = new URL('/?watch#' + code, host.page.url()).href;
  await expect(qr).toHaveAttribute('src', picture(watch));
  await card.getByRole('button', { name: 'Share' }).tap();
  await expect(page).toHaveTitle(watch);
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(qr).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(card).toBeHidden();
  await pick(host, 'Boom Party');
  await page.locator('#scan').tap();
  await expect(card.locator('img')).toHaveAttribute('src', picture(host.page.url()));
  await start(host, [host, guest]);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('#leave')).toBeEnabled();
});

test('a TV in the lobby shows a player invite that opens on the front page', async ({ visit }) => {
  const host = await visit('Host');
  const tv = await visit('TV');
  await tv.page.goto('/tv');
  await expect(tv.page.locator('#paircode')).toHaveText(/^[A-Z]{4}$/);
  await create(host);
  await host.page.locator('#cast').click();
  const code = (await tv.page.locator('#paircode i').allTextContents()).join('');
  await host.page.locator('#tvcode').fill(code);
  await host.page.locator('#castform .go').click();
  const qr = tv.page.locator('#tv-invite img');
  await expect(qr).toHaveAttribute('src', picture(host.page.url()));
  await expect(qr).toBeInViewport({ ratio: 1 });
  await tv.page.locator('#leave').click();
  await expect(qr).toHaveCount(0);
});
