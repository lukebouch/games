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
  await host.page
    .locator('#settings')
    .getByLabel(/^Guard/)
    .selectOption({ label: 'Night manager (co-op)' });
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
