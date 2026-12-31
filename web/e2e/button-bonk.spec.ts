import { create, endMatch, expect, finger, join, pick, settings, start, test, told, watch } from './kit.ts';

test('only the owner sees a changed shot and all three screens agree on the landing', async ({ visit }) => {
  const host = await visit('Penny');
  const guest = await visit('Rick');
  const fan = await visit('Fan');
  const code = await create(host);
  await join(guest, code);
  await watch(fan, code);
  await pick(host, 'Button Bonk');
  await settings(host);
  await host.page
    .locator('#settings')
    .getByLabel(/^Robots/)
    .selectOption('0');
  await host.page
    .locator('#settings')
    .getByLabel(/^Time to aim/)
    .selectOption('20');
  const room = [host, guest, fan];
  await start(host, room);
  for (const g of room) await told(g, () => g.last?.view.phase === 'aim', 'lining up');

  const canvas = host.page.locator('.bb-board canvas');
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const mouse = host.page.mouse;
  await mouse.click(x, y);
  expect(host.inputs).toEqual([]);
  await host.page.keyboard.press('Space');
  await told(host, () => host.last?.own?.shot?.power === 0.43, 'first shot locked');
  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x, y - 0.58 * Math.min(220, box.width / 3, box.height / 3), { steps: 6 });
  await expect(host.page.locator('.bb-power strong')).toHaveText('58%');
  expect(host.inputs).toHaveLength(1);
  await mouse.up();
  await told(host, () => host.last?.own?.shot?.power > 0.57, 'updated the shot');
  for (const other of [guest, fan]) {
    await told(other, () => other.last?.view.players[0].locked, 'saw who is ready');
    expect(other.last!.own).toEqual(other === fan ? null : { ack: 0, shot: null });
    expect(JSON.stringify(other.last!.view)).not.toMatch(/"(angle|power|shot)"/);
  }
  await guest.page.keyboard.press('Space');
  for (const g of room) {
    await told(g, () => g.last?.view.phase === 'score', 'both buttons stopped');
    expect(g.last!.view.players.map((p: { score: number }) => p.score)).toEqual([5, 1]);
    await expect(g.page.locator('.bb-ticket li strong')).toHaveText(['5', '1']);
  }
  expect(fan.inputs).toEqual([]);
  await endMatch(host);
});

test('the whole table and eight scores stay on a phone as it turns', async ({ visit }) => {
  const g = await visit('Wilhelmina Long', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await create(g);
  await pick(g, 'Button Bonk');
  await settings(g);
  const options = g.page.locator('#settings');
  await options.getByLabel(/^Table/).selectOption('2');
  await options.getByLabel(/^Robots/).selectOption('7');
  await options.getByLabel(/^Time to aim/).selectOption('20');
  await start(g);
  await told(g, () => g.last?.view.phase === 'aim', 'ready to flick');
  await expect(g.page.locator('.bb-ticket li')).toHaveCount(8);
  for (const [width, height] of [
    [390, 844],
    [667, 240],
    [320, 568],
    [844, 390],
  ]) {
    await g.page.setViewportSize({ width, height });
    const canvas = g.page.locator('.bb-board canvas');
    await expect
      .poll(async () =>
        canvas.evaluate(c => {
          const r = c.getBoundingClientRect();
          const bar = document.querySelector('#bar')!.getBoundingClientRect();
          const hint = document.querySelector('#hint')!.getBoundingClientRect();
          const list = document.querySelector('.bb-ticket')!.getBoundingClientRect();
          return (
            r.width >= 155 &&
            r.height >= 155 &&
            r.top >= bar.bottom - 1 &&
            list.top >= bar.bottom - 1 &&
            Math.max(r.bottom, list.bottom) <= hint.top + 1 &&
            Math.min(r.x, list.x) >= 0 &&
            Math.max(r.right, list.right) <= innerWidth &&
            (r.right <= list.left || r.bottom <= list.top)
          );
        }),
      )
      .toBe(true);
  }
  await finger(g, [0.25, 0.6], [0.25, 0.43], 90);
  await told(g, () => g.last?.view.players[0].locked, 'touch shot received');
  await endMatch(g);
});
