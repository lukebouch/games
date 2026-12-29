// Tech support from the admin page, and rooms with more people than a game seats.
import type { Page } from '@playwright/test';
import { PROTOCOL } from '../shared/protocol.ts';
import { create, expect, join, pick, start, test, told, type Guest } from './kit.ts';

/** The admin's page for one player of the room. */
async function support(page: Page, code: string, g: Guest) {
  await page.goto('/admin');
  await page.getByLabel('Password').fill('e2e');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.locator('.room-row').filter({ hasText: code }).locator('.room-code').click();
  await page.locator('.roster-row').filter({ hasText: g.name }).click();
  const help = page.locator('.help-player');
  await expect(help).toBeVisible();
  const said = help.getByRole('status');
  return {
    help,
    async press(name: string, done: string) {
      await help.getByRole('button', { name, exact: true }).click();
      await expect(said).toHaveText(done);
    },
  };
}

test('an admin fixes things for a player from a phone', async ({ visit }, info) => {
  const admin = await visit('Admin', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const host = await visit('Host');
  const bea = await visit('Bea');
  await bea.ctx.grantPermissions(['microphone']);
  const code = await create(host);
  await join(bea, code);
  const { help, press } = await support(admin.page, code, bea);
  await expect(help).toContainText(/browser check found no problems|acceleration is off|aren’t available|30 frames/);

  await help.getByLabel('Message').fill('Click the lock,\nthen Allow');
  await press('Send', 'Message sent.');
  const card = bea.page.locator('#help');
  await expect(card).toContainText('then Allow');
  await bea.page.screenshot({ path: info.outputPath('message.png') });
  await admin.page.screenshot({ path: info.outputPath('admin.png'), fullPage: true });
  expect(await admin.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await bea.page.locator('#helpok').click();
  await expect(card).toBeHidden();
  await expect(host.page.locator('#help')).toBeHidden();

  await help.getByLabel('New name').fill('Beatrix');
  await press('Rename', 'Renamed.');
  await expect(host.page.locator('#seats')).toContainText('Beatrix');

  await bea.page.locator('#call').click();
  await expect(bea.page.locator('#asking')).toBeVisible();
  await press('Let into call', 'Let into the call.');
  const me = () => bea.room!.players.find(p => p.id === bea.id)!;
  await told(bea, () => me().voice && !me().muted, 'in the call');
  await press('Mute', 'Muted them.');
  await told(bea, () => me().muted, 'muted');
  const call = me().voice;
  await press('Reconnect voice', 'Reconnecting their voice.');
  await told(bea, () => me().voice && me().voice !== call && me().muted, 'in the call again, still muted');
  await press('Ask to unmute', 'Asked them to unmute.');
  await expect(bea.page.locator('#helpunmute')).toBeVisible();
  expect(me().muted).toBe(true);
  await bea.page.locator('#helpunmute').click();
  await told(bea, () => !me().muted, 'unmuted by themselves');

  await press('Lower graphics', 'Graphics lowered.');
  await expect(help.getByRole('button', { name: 'Restore graphics' })).toBeVisible();
  // Back in the same room by itself, under the new name, and with graphics still lowered.
  const { id } = bea;
  await bea.page.evaluate(() => Object.assign(window, { old: true }));
  await press('Reload page', 'Reloading their page.');
  await expect.poll(() => bea.page.evaluate(() => 'old' in window).catch(() => true)).toBe(false);
  await expect(bea.page.locator('#seats')).toContainText('Beatrix');
  expect(bea.id).toBe(id);
  await expect(help.getByRole('button', { name: 'Restore graphics' })).toBeVisible();

  await help.getByRole('button', { name: 'Remove from room' }).click();
  await help.getByRole('button', { name: 'Remove Beatrix?' }).click();
  await expect(bea.page.locator('#error')).toContainText('took you out');
  await expect(host.page.locator('#seats li')).toHaveCount(1);
});

test('ten people play a game that seats eight, and whoever watched plays next', async ({ visit }, info) => {
  const host = await visit('Host');
  const code = await create(host);
  // Eight more, who only take up room.
  await host.page.evaluate(
    async ([code, protocol]) => {
      for (let i = 1; i <= 8; i++) {
        const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws?check');
        await new Promise(done => (ws.onopen = done));
        ws.send(JSON.stringify({ t: 'join', protocol, name: 'P' + i, code, token: '' }));
      }
    },
    [code, PROTOCOL] as const,
  );
  await told(host, () => host.room!.players.length === 9, 'nine here');
  const last = await visit('Last');
  await join(last, code);
  await pick(host, 'Boom Party');
  await expect(host.page.locator('#turns')).toHaveText(
    'Seats 8, so 2 will watch. Whoever watched goes first next match.',
  );
  await host.page.screenshot({ path: info.outputPath('turns.png') });
  await start(host, [host, last]);
  expect(last.room!.seated).toHaveLength(8);
  expect(last.room!.seated).not.toContain(last.id);
  await expect(last.page.locator('#feed')).toContainText('Whoever watched goes first next match');
  await last.page.screenshot({ path: info.outputPath('watching.png') });
  await host.page.locator('#endmatch').click();
  await host.page.locator('#endmatch').click();
  await told(host, () => host.room!.phase === 'setup', 'ended');
  await start(host, [host, last]);
  expect(last.room!.seated).toContain(last.id);
});

test('an admin sees how the voice call goes, both ways, and for whom the microphone gives nothing', async ({
  visit,
}, info) => {
  const admin = await visit('Admin', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const host = await visit('Host');
  const bea = await visit('Bea');
  for (const g of [host, bea]) await g.ctx.grantPermissions(['microphone']);
  // A microphone that is on, and silent.
  await bea.page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      const to = ctx.createMediaStreamDestination();
      const nothing = ctx.createConstantSource();
      nothing.offset.value = 0;
      nothing.connect(to);
      nothing.start();
      return to.stream;
    };
  });
  const code = await create(host);
  await join(bea, code);
  await host.page.locator('#call').click();
  await bea.page.locator('#call').click();
  await host.page.locator('#asks').click();
  await host.page.locator(`#letin [data-ask="${bea.id} yes"]`).click();
  await support(admin.page, code, bea);
  const call = admin.page.locator('#voice');
  await expect(call).toContainText('Direct', { timeout: 30_000 });
  await expect(call).toContainText(/Hears Host: (Clear|[\d.]+% lost) · \d+ ms/, { timeout: 20_000 });
  await expect(call).toContainText(/Heard by Host: (Clear|[\d.]+% lost) · \d+ ms/, { timeout: 20_000 });
  await expect(call).toContainText('their microphone picks up nothing', { timeout: 20_000 });
  await call.screenshot({ path: info.outputPath('player-call.png') });
  await admin.page.locator('.back').click();
  await expect(call.locator('.facts')).toContainText(/In the call\s*2/);
  await expect(call.locator('.facts')).toContainText('Not set up');
  await expect(call.locator('.call-list')).toContainText('Bea');
  await call.screenshot({ path: info.outputPath('room-call.png') });
  // Someone's own slider shows here, and an admin's turning down reaches everyone.
  await bea.page.locator('#openoptions').click();
  await bea.page.locator(`#options [data-voice="${host.id}"]`).fill('40');
  await expect(bea.page.locator('#options .trim')).toHaveCount(0);
  const levels = admin.page.locator('#levels');
  await expect(levels.getByRole('table', { name: 'Who has whom turned down' })).toContainText('40%', {
    timeout: 20_000,
  });
  const down = levels.getByRole('button', { name: 'Turn Host down for everyone' });
  await down.click();
  await down.click();
  await told(bea, () => bea.room!.players.find(p => p.id === host.id)!.trim === -6, 'turned down');
  await expect(levels.getByRole('group', { name: 'Host for everyone' })).toContainText('71%');
  await expect(levels.locator('.chart').filter({ hasText: 'Host' }).locator('path').first()).toHaveAttribute('d', /L/, {
    timeout: 20_000,
  });
  // Playing as well, they can do it from the game.
  await join(admin, code);
  await admin.page.locator('#call').click();
  await admin.page.locator('#openoptions').click();
  await admin.page.getByRole('button', { name: 'Turn Host up for everyone' }).click();
  await told(bea, () => bea.room!.players.find(p => p.id === host.id)!.trim === -3, 'turned up again');
  await admin.page.locator('#options').screenshot({ path: info.outputPath('options.png') });
  await admin.page.goto('/admin/rooms/' + code);
  await levels.getByRole('link', { name: 'Host' }).click();
  await expect(admin.page.locator('#voice')).toContainText('turned down to 40%', { timeout: 20_000 });
  await admin.page.locator('#voice').screenshot({ path: info.outputPath('player-levels.png') });
  await admin.page.locator('.back').click();
  await levels.screenshot({ path: info.outputPath('levels.png') });
  expect(await admin.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
