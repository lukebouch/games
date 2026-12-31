import { maps } from '../games/night-shift/maps/index.ts';
import { create, expect, join, pick, settings, start, test, told, watch } from './kit.ts';

test('Night Shift CCTV lights galleries for spectators without exposing raccoon-only information', async ({
  visit,
}) => {
  const guard = await visit('Guard', { hasTouch: true, isMobile: true });
  const code = await create(guard);
  const thief = await visit('Thief');
  const fan = await visit('Fan');
  await join(thief, code);
  await pick(guard, 'Night Shift');
  await watch(fan, code);
  await start(guard, [guard, thief, fan]);
  await told(guard, () => guard.last?.view.phase === 'play', 'the first shift started');
  expect(guard.last!.own.role).toBe('guard');
  const total = maps[guard.last!.view.map].cases.length;
  expect(fan.last!.own.cases.length).toBeLessThan(total);

  // Record the first live frame even if the browser is slow to finish the tap.
  const frames: NonNullable<typeof fan.last>[] = [];
  fan.onView = s => {
    if (s.view.guard.camera && !frames.length) frames.push(s);
  };
  await guard.page.getByRole('button', { name: 'Check cameras' }).tap();
  await told(fan, () => frames.length, 'the spectator saw the camera feed');
  const [during] = frames;
  expect(during.view.guard.scans).toBe(1);
  expect(during.own.cases).toHaveLength(total);
  for (const field of ['posed', 'support', 'fakes', 'decoys', 'me']) expect(during.own).not.toHaveProperty(field);
  await told(fan, () => !fan.last!.view.guard.camera, 'the feed ended');
  expect(fan.last!.own.cases.length).toBeLessThan(total);
  expect(fan.inputs).toEqual([]);
});

test('friends can all sneak past the night manager while a spectator watches from the guard side', async ({
  visit,
}) => {
  const host = await visit('Jo');
  const code = await create(host);
  const guest = await visit('Mo');
  const fan = await visit('Lee');
  await join(guest, code);
  await watch(fan, code);
  await pick(host, 'Night Shift');
  await settings(host);
  const pace = host.page.locator('#settings').getByLabel('Manager pace');
  await expect(pace).toBeHidden();
  await host.page
    .locator('#settings')
    .getByLabel(/^Guard/)
    .selectOption({ label: 'Night manager (co-op)' });
  await expect(pace).toHaveValue('31');
  await pace.selectOption({ label: 'Slow' });
  await expect(pace).toHaveValue('21');
  await start(host, [host, guest, fan]);
  for (const g of [guest, host]) {
    const { view, own } = g.last!;
    expect(view.guard.bot).toBe(true);
    expect(own.role).toBe('thief');
    expect(own.me.status).toBe('free');
    expect(own.cases).toHaveLength(maps[view.map].cases.length);
    expect(view.thieves.map((t: { id: number }) => t.id)).toEqual([host.id, guest.id]);
    await expect(g.page.getByText(/Sneak past the night manager/)).toBeVisible();
  }
  expect(fan.last!.own.role).toBe('spectator');
  expect(fan.last!.own).not.toHaveProperty('me');
});

test('Guard practice gives a solo player the flashlight and a crew to spot on CCTV', async ({ visit }) => {
  const guard = await visit('Sam', { hasTouch: true, isMobile: true, viewport: { width: 740, height: 360 } });
  const code = await create(guard);
  const fan = await visit('Lee');
  await watch(fan, code);
  await pick(guard, 'Night Shift');
  await settings(guard);
  await guard.page
    .locator('#settings')
    .getByLabel(/^Guard/)
    .selectOption({ label: 'Guard practice' });
  await start(guard, [guard, fan]);
  await expect(guard.page.getByText(/The crew includes 3 robots/)).toBeVisible();
  await told(guard, () => guard.last?.view.phase === 'play', 'the first patrol');
  expect(guard.last!.own.role).toBe('guard');
  expect(guard.last!.view.guard.id).toBe(guard.id);
  await expect(guard.page.locator('#clock')).toContainText('0/3 caught');
  expect(fan.last!.own.role).toBe('spectator');
  // Thieves start in doorways. The cameras only see them once they reach a gallery.
  const frames: NonNullable<typeof fan.last>[] = [];
  fan.onView = s => {
    if (s.view.guard.camera && s.own.seen.length === 3 && !frames.length) frames.push(s);
  };
  await guard.page.getByRole('button', { name: 'Check cameras' }).tap();
  await told(fan, () => frames.length, 'the scan showed the whole crew');
  const [{ own, view }] = frames;
  const id = (p: { id: number }) => p.id;
  expect(own.seen.map(id)).toEqual(view.thieves.map(id));
  expect(own).not.toHaveProperty('jams');
  expect(fan.inputs).toEqual([]);
});
