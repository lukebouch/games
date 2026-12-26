import { expect, screen, test, told } from './kit.ts';

test('Quick Play puts strangers together without using their room names or inviting them to a call', async ({
  visit,
}) => {
  const a = await visit();
  const b = await visit();
  await a.page.goto('/');
  await a.page.locator('#name').fill('Private');
  await a.page.locator('#quick').click();
  await expect(screen(a)).toHaveAttribute('data-game', 'paintball');
  await b.page.goto('/');
  await expect(b.page.locator('#population')).toContainText('1 playing online');
  await b.page.locator('#quick').click();
  await told(
    a,
    g => g.room?.players.length === 2 && g.last?.view.players.filter((p: any) => p.bot).length === 6,
    'six robots alongside two people',
  );
  await told(b, g => g.room?.players.length === 2, 'same match');
  expect(b.room!.players).toEqual(a.room!.players);
  expect(a.room!.players.some(p => p.name === 'Private')).toBe(false);
  expect(a.room!.host).toBe(0);
  expect(new URL(a.page.url()).hash).toBe('');
  await expect(a.page.locator('#share, #endmatch, #call')).toHaveCount(0);
  await expect(a.page.locator('.pb-menu')).toContainText('2 people', { timeout: 60000 });
  await a.page.locator('#openoptions').click();
  await a.page.locator('#options select[name=player]').selectOption(String(b.id));
  await a.page.getByRole('button', { name: 'Send report' }).click();
  await expect(a.page.locator('#options')).toContainText('Report sent.');
  await a.page.locator('#closeoptions').click();
  const previous = b.sock;
  const id = b.id;
  await b.page.evaluate(() => (window as any).dropAll());
  await told(
    b,
    g => g.sock !== previous && g.room?.players.length === 2 && g.room.players.every(p => p.connected),
    'reconnected',
  );
  expect(b.id).toBe(id);
  await a.page.locator('#leave').dblclick();
  await expect(screen(a)).toHaveAttribute('data-screen', 'join');
  await expect(a.page.locator('#name')).toHaveValue('Private');
  await told(b, g => g.last?.view.players.filter((p: any) => p.bot).length === 7, 'a robot took the seat');
});
