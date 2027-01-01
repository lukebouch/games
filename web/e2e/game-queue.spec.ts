import {
  create,
  endMatch,
  expect,
  hit,
  hold,
  join,
  settings,
  start,
  test,
  told,
  until,
  watch,
  type Guest,
} from './kit.ts';

const choose = (g: Guest, name: string) =>
  hit(g, g.page.locator('#queueplan').getByRole('button', { name, exact: true }).first());
const open = (g: Guest) => hit(g, g.page.locator('.queue-open:visible'));
const order = (g: Guest) => g.page.locator('#queueplan li b');

test('queue games on a phone and share the order without starting any of them', async ({ visit }) => {
  const host = await visit('June', { hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  const guest = await visit('Ali');
  const tv = await visit('Fan');
  const code = await create(host);
  await Promise.all([join(guest, code), watch(tv, code)]);
  const { page } = host;
  await open(host);
  await expect(page.getByRole('button', { name: 'Add Tanks Rebirth' })).toHaveCount(0);
  for (const name of ['Night Shift', 'Boom Party', 'Doodle Dash', 'Boom Party']) await choose(host, 'Add ' + name);
  await choose(host, 'Move Boom Party up');
  await choose(host, 'Remove Doodle Dash');
  await expect(order(host)).toHaveText(['Boom Party', 'Night Shift', 'Boom Party']);
  await expect(guest.page.locator('.queue-next')).toBeHidden();
  await choose(host, 'Save queue');
  for (const g of [guest, tv]) {
    await expect(g.page.locator('.queue-next')).toContainText('Up next · Boom Party');
    await open(g);
    await expect(order(g)).toHaveText(['Boom Party', 'Night Shift', 'Boom Party']);
    await expect(g.page.locator('#queueplan li button')).toHaveCount(0);
    await choose(g, 'Close');
  }
  await page.reload();
  await hit(host, page.locator('#enter'));
  await hit(host, page.locator('.queue-next button'));
  await told(guest, g => g.room?.game === 'boom-party', 'the first setup opened');
  await open(host);
  await choose(host, 'Clear');
  await choose(host, 'Cancel');
  await start(host, [host, guest, tv]);
  await endMatch(host);
  await open(host);
  await expect(order(host)).toHaveText(['Night Shift', 'Boom Party']);
  await choose(host, 'Clear');
  await choose(host, 'Save queue');
  await told(guest, g => g.room?.queue?.games.length === 0, 'the host cleared the queue');
});

test('two open queue editors cannot silently overwrite each other', async ({ visit }) => {
  const host = await visit('Host');
  const admin = await visit('Admin');
  await admin.ctx.request.post('/admin/login', { form: { password: 'e2e' } });
  await join(admin, await create(host));
  await open(admin);
  await choose(admin, 'Add Splashdown');
  await open(host);
  await choose(host, 'Add Paintball');
  await choose(host, 'Save queue');
  await expect(admin.page.getByRole('alert')).toContainText('queue changed');
  await choose(admin, 'Load queue');
  await expect(order(admin)).toHaveText(['Paintball']);
  await choose(admin, 'Add Splashdown');
  await choose(admin, 'Save queue');
  await expect(host.page.locator('.queue-next')).toContainText('Then Splashdown');
});

test('the result opens the next game for setup and lets the whole room read the rules', async ({ visit }) => {
  const g = await visit('Solo');
  const fan = await visit('Watching');
  await watch(fan, await create(g));
  await open(g);
  await choose(g, 'Add Boom Party');
  await choose(g, 'Add Moving Day');
  await choose(g, 'Save queue');
  await g.page.locator('.queue-next button').click();
  await settings(g);
  await g.page.getByLabel(/^Robots(?! are)/).selectOption('0');
  await start(g, [g, fan]);
  await told(g, () => g.last!.view.phase === 'play', 'under way');
  await until(
    g,
    s => s.view.phase === 'over',
    () => hold(g, ['Space'], 100),
    20,
  );
  await expect(fan.page.locator('#endwait')).toHaveText('Up next · Moving Day');
  await g.page.getByRole('button', { name: 'Set up Moving Day' }).click();
  await told(fan, () => fan.room?.game === 'moving-day' && fan.room.phase === 'setup', 'the next setup');
  expect(fan.room!.matches).toBe(1);
  expect(fan.room!.queue?.games).toEqual(['moving-day']);
});
