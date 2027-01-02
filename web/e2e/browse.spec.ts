import { expect, hit, join, test, told } from './kit.ts';

test('a cover opens that game, and browsing leaves a half-written invite alone', async ({ visit }) => {
  const { page } = await visit();
  await page.goto('/#ABC');
  await page.locator('#name').fill('Lee');
  const assets: string[] = [];
  page.on('request', r => {
    if (r.url().includes('/assets/')) assets.push(r.url());
  });
  const cover = page.getByRole('button', { name: 'Preview Splashdown' });
  await cover.click();
  await expect(page.locator('#library h3')).toHaveText('Splashdown');
  await expect(page.locator('#hostname')).toHaveValue('Lee');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#library h3')).toHaveText('Moving Day');
  await expect(page.locator('#library')).not.toContainText(/JailBreak|Tanks Rebirth/);
  await page.locator('.catalog button').filter({ hasText: 'Boom Party' }).click();
  await page.keyboard.press('Escape');
  await expect(cover).toBeFocused();
  await expect(page.locator('#name')).toHaveValue('Lee');
  await expect(page.locator('#room')).toHaveValue('ABC');
  expect(assets.filter(url => /splashdown|moving-day|boom-party/.test(url))).toEqual([]);
});

test('a phone can start a new room on the game it picked and invite a friend', async ({ visit }) => {
  const host = await visit('Alex', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const { page } = host;
  await page.goto('/?watch#ABC');
  await hit(host, page.locator('#browse'));
  await page.locator('#hostname').fill('  ');
  await hit(host, page.locator('#library .go'));
  await expect(page.locator('#hostname')).toBeFocused();
  await page.locator('#hostname').fill(host.name);
  await hit(host, page.locator('.catalog button').filter({ hasText: 'Doodle Dash' }));
  await expect(page.locator('#library h3')).toHaveText('Doodle Dash');
  await expect(page.locator('#hostname')).toHaveValue(host.name);
  await hit(host, page.locator('#library .go'));
  await told(host, g => g.room?.game === 'doodle-dash', 'the new room picked Doodle Dash');
  expect(host.room?.players[0].name).toBe(host.name);
  await expect(page.locator('#start')).toBeEnabled();
  const friend = await visit('Bo');
  await join(friend, host.code);
  await expect(friend.page.locator('#howto')).toContainText('How to play Doodle Dash');
});
