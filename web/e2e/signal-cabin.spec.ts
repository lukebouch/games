import { create, expect, join, pick, start, test, told, type Guest } from './kit.ts';

const enabled = (g: Guest) => g.page.locator('.sg-switch:enabled');
const at = (g: Guest, letter: string) => g.page.locator(`[data-switch="${letter}"]`);

test('Signal Cabin splits the switches and keeps their touch targets over the track after a turn', async ({
  visit,
}) => {
  const host = await visit('Kay');
  const friend = await visit('Rae', { hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  await join(friend, await create(host));
  await pick(host, 'Signal Cabin');
  await start(host, [host, friend]);
  await expect(enabled(host)).toHaveCount(4);
  await expect(enabled(friend)).toHaveCount(4);
  await expect(at(host, 'F')).toBeDisabled();
  await expect(at(friend, 'B')).toBeDisabled();

  await host.page.keyboard.press('KeyF');
  await host.page.keyboard.press('KeyB');
  await at(friend, 'F').tap();
  for (const g of [host, friend]) {
    await told(g, () => g.last!.view.points[1].thrown && g.last!.view.points[5].thrown, 'both forks moved');
    expect(g.inputs).toHaveLength(1);
  }
  await friend.page.setViewportSize({ width: 480, height: 320 });
  // In portrait the two branch pairs sit at the top. After the turn their fork buttons are on the left.
  await expect
    .poll(async () => {
      const x = async (letter: string) => (await at(friend, letter).boundingBox())!.x;
      return Math.abs((await x('F')) - (await x('H')));
    })
    .toBeLessThan(2);
  for (const b of await enabled(friend).all()) {
    await expect(b).toBeInViewport({ ratio: 1 });
    expect((await b.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  }
  await at(friend, 'H').tap();
  await told(host, () => host.last!.view.points[7].thrown, 'used the new position');
});
