import { GAME_CODE, card, create, expect, join, pick, screen, test, told, unlock } from './kit.ts';

test('a game code shows a locked game to the whole room, and is remembered for the next one', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  const locked = 'Tanks Rebirth';
  await join(guest, await create(host));
  await told(host, () => host.room!.players.length === 2, 'both here');
  await expect(card(host, 'Boom Party')).toHaveCount(1);
  await expect(card(host, locked)).toHaveCount(0);
  await expect(guest.page.locator('#havecode')).toHaveCount(0);

  await unlock(host, 'nonsense');
  await expect(host.page.locator('#codeform')).toContainText('doesn’t work');
  await expect(card(host, locked)).toHaveCount(0);
  await unlock(host, GAME_CODE);
  for (const g of [host, guest]) await expect(card(g, locked)).toHaveCount(1);
  await expect(host.page.locator('#codeform')).toHaveCount(0);
  await pick(host, locked);
  await expect(screen(guest)).toHaveAttribute('data-phase', 'setup');
  await expect(guest.page.locator('#howto')).toContainText(`How to play ${locked}`);

  // Another room, with nothing typed.
  await host.page.goto('about:blank');
  host.room = null;
  await create(host);
  await expect(card(host, locked)).toHaveCount(1);
});
