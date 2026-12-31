import { create, expect, join, pick, test, told } from './kit.ts';

test('the host can shuffle through different games, with a chance to review each setup', async ({ visit }) => {
  const host = await visit('Lee', { hasTouch: true, isMobile: true, viewport: { width: 375, height: 680 } });
  const code = await create(host);
  const guest = await visit('Mel');
  await join(guest, code);
  await expect(guest.page.getByRole('button', { name: 'Shuffle' })).toHaveCount(0);
  await pick(host, 'Night Shift');
  const tried = new Set(['night-shift']);
  const back = host.page.locator('#change');
  const shuffle = host.page.getByRole('button', { name: 'Shuffle' });
  for (let i = 0; i < 3; i++) {
    await back.tap();
    await expect(shuffle).toBeVisible();
    await shuffle.tap();
    await told(host, () => host.room?.phase === 'setup', 'a game was chosen');
    const id = host.room!.game;
    await told(guest, () => guest.room?.game === id, 'same game on the other screen');
    expect(tried.has(id)).toBe(false);
    expect(['jailbreak', 'tanks-rebirth']).not.toContain(id);
    expect(host.room!.matches).toBe(0);
    tried.add(id);
  }
});
