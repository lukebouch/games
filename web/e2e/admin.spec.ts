import type { Page } from '@playwright/test';
import { create, endMatch, expect, join, pick, start, test } from './kit.ts';

async function signIn(page: Page, path = '/admin') {
  await page.goto(path);
  await page.getByLabel('Password').fill('e2e');
  await page.getByRole('button', { name: 'Sign in' }).click();
}
const fits = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

test('a phone follows a new room, inspects a player and opens the same incident live and after the match', async ({
  visit,
}) => {
  const { page, ctx } = await visit('Admin', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const host = await visit('Host Ada');
  const friend = await visit('Friend Bea');
  await signIn(page);
  await expect(page.locator('.connection')).toContainText('Live');
  await page.getByRole('searchbox').fill(host.name);
  const code = await create(host);
  const row = page.locator('.room-row').filter({ hasText: code });
  await expect(row).toContainText('Picking');
  await join(friend, code);
  await pick(host, 'Boom Party');
  await expect(row).toContainText('Boom Party');
  await expect(row).toContainText('2 players');
  await fits(page);
  await row.locator('.room-code').tap();
  await page.getByRole('link', { name: 'Live rooms' }).tap();
  await expect(page.getByRole('searchbox')).toHaveValue(host.name);
  await row.locator('.room-code').tap();
  await page.locator('.roster-row').filter({ hasText: friend.name }).tap();
  await page.getByRole('button', { name: 'Make host' }).tap();
  await page.getByRole('button', { name: 'Confirm' }).tap();
  await expect(page.locator('.subtitle')).toContainText('Host');
  await start(friend, [host, friend]);
  await expect(page.locator('.facts div').filter({ hasText: 'Average FPS' }).locator('dd')).toHaveText(/^\d+$/);
  const bandwidth = page.getByLabel('Inspect WebSocket traffic');
  await expect(bandwidth).toBeVisible();
  await bandwidth.press('ArrowLeft');
  await expect(page.locator('.chart .unpin')).toHaveCount(4);
  await expect(page.locator('.chart .axis a').first()).toHaveAttribute('href', /#line-\d+/);
  await page.locator('.chart .unpin').first().tap();
  await expect(page.locator('.chart .unpin')).toHaveCount(0);
  await fits(page);

  await page.getByRole('button', { name: 'Mark issue' }).tap();
  const note = 'Froze near the corner';
  await page.getByLabel('Issue note').fill(note);
  await page.getByRole('button', { name: 'Save issue' }).tap();
  await expect(page.locator('.issue-message').filter({ hasText: note })).toBeVisible();
  await page.getByRole('link', { name: 'View issue' }).tap();
  await expect(page.locator('.incident')).toContainText(friend.name);
  const jump = page.getByRole('link', { name: /Open log at line/ });
  const line = (await jump.getAttribute('href'))!.split('#')[1];
  await jump.tap();
  await expect(page.locator('#' + line)).toHaveAttribute('open', '');
  await expect(page.locator('#' + line + ' pre')).toBeVisible();
  await fits(page);
  await page.getByRole('button', { name: 'Follow live' }).tap();
  await page.getByRole('button', { name: 'Pause' }).tap();
  const frozen = await page.locator('.events summary').first().textContent();
  await expect(page.getByRole('button', { name: 'Follow live' })).toBeVisible();
  await expect(page.locator('.events summary').first()).toHaveText(frozen!);
  await page.getByRole('link', { name: 'Search log so far' }).tap();
  await expect(page.getByRole('heading', { name: 'Match in progress' })).toBeVisible();
  await expect(page.locator('.j-rate').first()).toBeVisible();
  await page.getByRole('searchbox').fill('fps');
  await expect(page.locator('.j-entry')).toHaveCount(1);
  await page.getByRole('link', { name: 'Follow live' }).tap();

  await endMatch(friend);
  await expect(page.getByRole('heading', { name: 'Match no longer live' })).toBeVisible();
  await page.locator('.match-row .issue-count').tap();
  await page.locator('.issue .row-main').filter({ hasText: note }).tap();
  await expect(jump).toHaveAttribute('href', /\/admin\/matches\/.*#line-/);
  await jump.tap();
  await expect(page.locator('#' + line)).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('button', { name: 'Original line' }).tap();
  await expect(page.locator('.j-raw')).toContainText('"k"');
  const deep = page.url();
  await fits(page);
  const url = (await page.getByRole('link', { name: 'Download' }).getAttribute('href'))!;
  const journal = await ctx.request.get(url);
  expect(journal.ok()).toBe(true);
  const contents = await journal.text();
  expect(contents).toContain('"fps"');
  expect(contents).not.toContain(note);
  expect(contents).not.toMatch(/simulationMs|histogram|reconnects/);
  await page.locator('.j-name a').filter({ hasText: friend.name }).tap();
  await expect(page).toHaveURL(new RegExp('player=' + friend.id));
  // A chart in the same log can point outside the player's filter.
  await page.locator('.diagnostics > summary').tap();
  await page.getByLabel('Inspect WebSocket traffic').press('ArrowLeft');
  const event = page.locator('.chart .axis a').first();
  const target = (await event.getAttribute('href'))!.split('#')[1];
  await event.tap();
  await expect(page.locator('.j-filters select').last()).toHaveValue('');
  await expect(page.locator('#' + target)).toHaveAttribute('aria-expanded', 'true');
  await page.locator('.tools summary').tap();
  await page.getByRole('button', { name: 'Sign out' }).tap();
  await expect(page.getByLabel('Password')).toBeVisible();
  expect((await ctx.request.get('/admin/api/matches')).status()).toBe(401);
  await signIn(page, deep);
  await expect(page.locator('#' + line)).toHaveAttribute('aria-expanded', 'true');
  await page.locator('.bar nav').getByText('Match logs').tap();
  await page.getByRole('searchbox').fill(code);
  await page.getByLabel('With issues').check();
  await expect(page.locator('.match-list')).toContainText(friend.name);
  await page.setViewportSize({ width: 320, height: 690 });
  await fits(page);
  await page.locator('.bar nav').getByText('Server').tap();
  await expect(page.getByRole('table', { name: 'Saved match performance' })).toContainText('Boom Party');
  await page.locator('.breakdown summary').filter({ hasText: 'Boom Party' }).tap();
  await expect(page.getByRole('table', { name: 'Boom Party outbound traffic' })).toContainText('/s');
  await fits(page);
});

test('a blocked live feed falls back to snapshots, refreshes manually and catches up after going offline', async ({
  page,
  context,
  visit,
}) => {
  const host = await visit('Second room');
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/admin/api/live*', route => route.abort());
  await signIn(page);
  await expect(page.locator('.connection')).toContainText('Delayed');
  const code = await create(host);
  await page.getByRole('button', { name: 'Refresh data' }).click();
  const room = page.locator('.room-row').filter({ hasText: code });
  await expect(room).toContainText('Picking');
  await page.unroute('**/admin/api/live*');
  await expect(page.locator('.connection')).toContainText('Live');
  await context.setOffline(true);
  await expect(page.locator('.connection')).toContainText('Offline');
  await pick(host, 'Boom Party');
  await context.setOffline(false);
  await expect(page.locator('.connection')).toContainText('Live');
  await expect(room).toContainText('Boom Party');
  await page.locator('.tools summary').click();
  await page.getByRole('button', { name: 'Reload app' }).click();
  await expect(room).toContainText('Boom Party');
  expect(errors).toEqual([]);
});

test('a phone opens the reported stack on demand and follows a departed player’s chart through a rematch', async ({
  visit,
}) => {
  const { page } = await visit('Admin', { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const host = await visit('Ben');
  const guest = await visit('Alix');
  const code = await create(host);
  await join(guest, code);
  await pick(host, 'Boom Party');
  await start(host, [host, guest]);
  let reports = 0;
  page.on('request', r => {
    if (r.url().includes('/admin/api/issues/')) reports++;
  });
  await signIn(page, '/admin/rooms/' + code);
  await guest.page.evaluate(() => {
    const error = new Error('Missing paint brush');
    error.stack = 'drawBoard (render.ts:123)';
    dispatchEvent(new ErrorEvent('error', { error, message: error.message }));
  });
  const issue = page.locator('.issue .row-main').filter({ hasText: 'Missing paint brush' });
  await expect(issue).toBeVisible();
  expect(reports).toBe(0);
  await issue.tap();
  await expect(page.locator('.incident pre')).toHaveText('drawBoard (render.ts:123)');
  expect(reports).toBe(1);
  await page.locator('.incident').getByRole('link', { name: guest.name }).tap();
  const chart = page.getByLabel('Inspect WebSocket traffic');
  await expect(chart).toBeVisible();
  await guest.page.locator('#leave').dblclick();
  await expect(page.locator('.subtitle')).toContainText('Left the room');
  await expect(page.getByRole('heading', { name: guest.name })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Player log' })).toBeVisible();
  // Pick a sample from this match. It should still lead to the same event after another match starts.
  await expect.poll(async () => Number(await chart.getAttribute('max'))).toBeGreaterThan(1);
  await chart.press('Home');
  await chart.press('End');
  const event = page.locator('.chart .axis a').first();
  await expect(event).toHaveAttribute('href', /match=1.*#line-/);
  const line = (await event.getAttribute('href'))!.split('#')[1];
  await endMatch(host);
  await start(host);
  await expect(event).toHaveAttribute('href', new RegExp('/admin/matches/.*#' + line + '$'));
  await event.tap();
  await expect(page.locator('#' + line)).toHaveAttribute('aria-expanded', 'true');
  await fits(page);
  await page.locator('.bar nav').getByText('Issues').tap();
  await page.getByRole('searchbox').fill(guest.name);
  await expect(issue).toBeVisible();
  await page.locator('.issue').filter({ hasText: 'Missing paint brush' }).getByRole('link', { name: guest.name }).tap();
  await expect(page.locator('.j-filters select').last()).toHaveValue(String(guest.id));
});

test('a slow archive still opens while more matches finish and then catches up', async ({ page, visit }) => {
  const host = await visit('Archive Kay');
  const code = await create(host);
  await pick(host, 'Boom Party');
  await start(host);
  let requests = 0;
  let finish!: () => void;
  const delay = new Promise<void>(resolve => {
    finish = resolve;
  });
  await page.route('**/admin/api/matches', async route => {
    const first = ++requests === 1;
    const response = await route.fetch();
    if (first) await delay;
    await route.fulfill({ response });
  });
  try {
    await signIn(page);
    await expect(page.locator('.connection')).toContainText('Live');
    expect(requests).toBe(0);
    await page.locator('.bar nav').getByText('Match logs').click();
    await expect.poll(() => requests).toBe(1);
    await endMatch(host);
    const clock = page.locator('.connection time');
    await expect(clock).not.toHaveText((await clock.textContent())!);
    await expect(clock).not.toHaveText((await clock.textContent())!);
    expect(requests).toBe(1);
    finish();
    await expect(page.locator('.match-row').filter({ hasText: code }).first()).toContainText(host.name);
    expect(requests).toBeGreaterThanOrEqual(2);
  } finally {
    finish();
  }
});

test('a late arrival sees the lobby message and live edits from the admin page', async ({ visit }) => {
  const host = await visit('Ada');
  const guest = await visit('Bo', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const admin = await visit('Admin');
  const code = await create(host);
  await host.page.getByRole('button', { name: 'Add lobby message' }).click();
  await host.page.getByLabel('Lobby message').fill('Back at 7!');
  await host.page.getByRole('button', { name: 'Post message' }).click();
  await expect(host.page.getByText('Back at 7!')).toBeVisible();
  await join(guest, code);
  await expect(guest.page.getByText('Back at 7!')).toBeVisible();
  await expect(guest.page.locator('.lobby-message')).toHaveText('Back at 7!');
  await expect(guest.page.getByRole('button', { name: 'Edit message' })).toHaveCount(0);
  await pick(host, 'Boom Party');
  await signIn(admin.page, '/admin/rooms/' + code);
  await admin.page.getByRole('button', { name: 'Edit message' }).click();
  await expect(admin.page.getByLabel('Lobby message')).toHaveValue('Back at 7!');
  await admin.page.getByLabel('Lobby message').fill('Starting now!');
  await admin.page.getByRole('button', { name: 'Save changes' }).click();
  await expect(guest.page.getByText('Starting now!')).toBeVisible();
  await host.page.getByRole('button', { name: 'Edit message' }).click();
  await host.page.getByRole('button', { name: 'Clear message' }).click();
  await expect(guest.page.getByText('Starting now!')).toHaveCount(0);
});

test('an admin opens a persistent room without joining and hosts when they arrive after a guest', async ({ visit }) => {
  const admin = await visit('Fran', { viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const guest = await visit('Pat');
  const { page } = admin;
  await signIn(page);
  await page.getByRole('button', { name: 'Create room' }).tap();
  const form = page.getByRole('dialog');
  await expect(form.getByLabel('Keep open when empty')).toHaveValue('2');
  await form.getByLabel('Lobby message').fill('Starting at 7:30!');
  await fits(page);
  await form.getByRole('button', { name: 'Create room' }).tap();
  const heading = page.getByRole('heading', { name: /^Room [A-Z0-9]{3}$/ });
  await expect(heading).toBeVisible();
  const code = (await heading.innerText()).slice(-3);
  await expect(page.getByText('Players · 0 here')).toBeVisible();
  await expect(page.getByRole('link', { name: /Join room/ })).toHaveAttribute('href', '/#' + code);
  await expect(page.getByText('Starting at 7:30!')).toBeVisible();
  await expect(page.getByText('Persistent room')).toBeVisible();
  expect(admin.id).toBe(0);
  await fits(page);
  await join(guest, code);
  await expect(guest.page.locator('#pickhead')).toHaveText('Waiting for the host to join');
  await expect(guest.page.getByText('Starting at 7:30!')).toBeVisible();
  await expect(guest.page.locator('#shelf .cover').first()).toBeDisabled();
  expect(guest.room!.host).toBe(0);
  await page.getByRole('button', { name: 'Edit message' }).tap();
  await page.getByLabel('Lobby message').fill('Ready!');
  await page.getByRole('button', { name: 'Save changes' }).tap();
  await expect(guest.page.getByText('Ready!')).toBeVisible();
  await join(admin, code);
  await expect(guest.page.locator('#pickhead')).toHaveText('Fran is choosing a game');
  expect(guest.room!.host).toBe(admin.id);
  await pick(admin, 'Boom Party');
  await expect(guest.page.locator('#wait')).toHaveText('Waiting for Fran to start');
});

test('an admin can choose a code, share the invite and release an empty room', async ({ visit }) => {
  const { page, ctx } = await visit('Admin');
  await signIn(page);
  await page.getByRole('button', { name: 'Create room' }).click();
  const form = page.getByRole('dialog');
  const code = form.getByLabel('Room code');
  await code.fill('ab');
  await code.press('Enter');
  await expect(form.getByRole('alert')).toContainText('3 letters or numbers');
  await code.fill('t0p');
  await expect(form.getByRole('alert')).toHaveCount(0);
  await form.getByLabel('Keep open when empty').selectOption('manual');
  await code.press('Enter');
  await expect(page.getByRole('heading', { name: 'Room T0P' })).toBeVisible();
  await expect(page.getByText(/Stays open until released/)).toBeVisible();
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copy invite link' }).click();
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL('/#T0P', page.url()).href);
  await page.getByRole('link', { name: 'Live rooms' }).click();
  const row = page.locator('.room-row').filter({ hasText: 'T0P' });
  await expect(row).toContainText('Persistent');
  await row.locator('.room-code').click();
  await page.getByRole('button', { name: 'Release room' }).click();
  await page.getByRole('button', { name: 'Confirm release' }).click();
  await expect(page.getByRole('heading', { name: 'Live rooms' })).toBeVisible();
  await expect(row).toHaveCount(0);
});
