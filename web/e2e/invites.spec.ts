import { create, expect, screen, test, told, type Guest } from './kit.ts';

async function paste(g: Guest, text: string) {
  await g.page.locator('#room').focus();
  await g.page.locator('#room').evaluate((box, value) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', value);
    box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData }));
  }, text);
}

test('pasting a whole invite replaces the old code and keeps the intended seat', async ({ visit }) => {
  const host = await visit('Pat');
  const g = await visit('Alex');
  const code = await create(host);
  await g.page.goto(code === 'OLD' ? '/#ABC' : '/#OLD');
  await g.page.locator('#name').fill(g.name);
  await paste(g, host.page.url());
  await expect(g.page.locator('#room')).toHaveValue(code);
  await g.page.locator('#enter').click();
  await told(host, () => host.room?.players.length === 2, 'Alex joined');
  await g.page.locator('#leave').click();
  await paste(g, new URL('/?watch#' + code.toLowerCase(), host.page.url()).href);
  await expect(g.page.locator('#enter')).toHaveText('Spectate room');
  await g.page.locator('#enter').click();
  await expect(screen(g)).toHaveAttribute('data-watching', '');
  await told(host, () => host.room?.spectators === 1 && host.room.players.length === 1, 'Alex is watching');
});

test('a second link in the same tab replaces the first and a bad paste cannot join either', async ({ visit }) => {
  const g = await visit();
  await g.page.goto('/#ABC');
  await g.page.locator('#name').fill('Alex');
  await g.page.goto('/#3rd');
  await expect(g.page.locator('#room')).toHaveValue('3RD');
  await paste(g, 'https://elsewhere.example/#ABC');
  await expect(g.page.locator('#room')).toHaveValue('');
  await expect(g.page.locator('#error')).toContainText('invite link');
  await paste(g, 'w-j-0');
  await expect(g.page.locator('#room')).toHaveValue('WJ0');
  await expect(g.page.locator('#error')).toBeEmpty();
});
