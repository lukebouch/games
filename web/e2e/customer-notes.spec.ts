import { create, expect, join, pick, settings, start, test } from './kit.ts';
import type { View } from '../games/moving-day/rules.ts';

test('the crew can read the customer’s request before accepting the job', async ({ visit }) => {
  const host = await visit('Pat', { viewport: { width: 375, height: 680 }, hasTouch: true, isMobile: true });
  const code = await create(host);
  const guest = await visit('Lee');
  await join(guest, code);
  await pick(host, 'Moving Day');
  await settings(host);
  await settings(guest);
  const note = (g: typeof host) => g.page.getByRole('combobox', { name: 'Customer’s note', exact: true });
  await expect(note(guest)).toBeDisabled();
  await note(host).selectOption({ label: 'Collector' });
  await expect(note(guest)).toHaveAccessibleDescription(/gnomes/);
  await host.page.locator('#reset').tap();
  await expect(note(guest)).toHaveValue('1');
  await note(host).selectOption({ label: "Grandma's vase" });
  for (const g of [host, guest]) await expect(note(g)).toHaveAccessibleDescription(/worth \$900/);
  await guest.page.locator('#closerules').click();
  await start(host, [host, guest]);
  for (const g of [host, guest]) {
    const { world } = g.last!.view as View;
    expect(world.mods.note).toBe('vase');
    expect(world.mods.vase).toBeGreaterThan(0);
  }
});
