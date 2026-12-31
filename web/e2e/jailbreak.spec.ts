// What JailBreak can't be won without, on each device: looking, using things, and working its shops and inventory.
import { CROPS } from '../games/jailbreak/level.ts';
import { colors, create, expect, finger, pad, painted, pick, start, test, told, until, type Guest } from './kit.ts';

const me = (g: Guest) => g.last!.view.players.find((p: any) => p.id === g.id);
const sent = (g: Guest) => g.inputs as any[];
const panel = (g: Guest) => g.page.locator('.ld-panel');
async function play(g: Guest) {
  await create(g);
  await pick(g, 'JailBreak');
  await start(g);
  await told(g, () => g.last?.view.phase === 'play', 'the match is going', 40_000);
  await expect.poll(() => painted(g), { timeout: 60_000 }).toBeGreaterThan(8);
}
/** The Trader is straight ahead of where everyone wakes up. */
async function toTrader(g: Guest) {
  await g.page.keyboard.down('KeyW');
  await told(g, () => me(g).y < 39.6, 'walked to the Trader');
  await g.page.keyboard.up('KeyW');
  await told(g, () => sent(g).at(-1).dy === 0, 'stopped');
}

test('JailBreak: a shop button works however long it is held, and keys are left to the browser', async ({ visit }) => {
  const g = await visit();
  await play(g);
  await toTrader(g);
  await g.page.keyboard.press('KeyF', { delay: 120 });
  await expect(panel(g)).toContainText('Trader');
  for (const ms of [20, 300, 700]) {
    const b = (await g.page.locator('.ld-buy').first().boundingBox())!;
    g.inputs.length = 0;
    await g.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await g.page.mouse.down();
    await g.page.waitForTimeout(ms);
    await g.page.mouse.up();
    await told(g, () => sent(g).filter(k => k.deal).length === 1, `one deal for a click held ${ms} ms`);
  }
  await g.page.keyboard.press('KeyE');
  await expect(panel(g)).toBeHidden();
  await g.page.keyboard.press('Meta+KeyE');
  await g.page.keyboard.press('Control+KeyE');
  await g.page.waitForTimeout(200);
  await expect(panel(g)).toBeHidden();
  // The inventory: click one slot and then another, then drag it back.
  await g.page.keyboard.press('KeyE');
  const slot = (n: number) => g.page.locator(`[data-focus=slot${n}]`);
  await slot(0).click();
  await slot(20).click();
  await told(g, () => !g.last!.own.inv[0] && g.last!.own.inv[20], 'moved');
  await slot(20).dragTo(slot(3));
  await told(g, () => !g.last!.own.inv[20] && g.last!.own.inv[3], 'dragged');
  await slot(3).hover();
  await g.page.keyboard.press('Digit1');
  await told(g, () => g.last!.own.inv[0], 'sent to the hotbar');
  await g.page.keyboard.press('Escape');
  await expect(panel(g)).toBeHidden();
});

test('JailBreak: a controller can trade and move things', async ({ visit }) => {
  const g = await visit('Host', { pad: true });
  await play(g);
  await until(
    g,
    () => me(g).y < 39.6,
    () => pad(g, [], 200, [0, -1]),
  );
  await pad(g, ['RT'], 200);
  await expect(panel(g)).toContainText('Trader');
  await expect(g.page.locator('[data-focus=offer0]')).toBeFocused();
  g.inputs.length = 0;
  await pad(g, ['down'], 120);
  await pad(g, ['down'], 120);
  await expect(g.page.locator('[data-focus=offer2]')).toBeFocused();
  await pad(g, ['A'], 120);
  await told(g, () => sent(g).some(k => k.deal === 3), 'asked for the third offer');
  await pad(g, ['B'], 120);
  await expect(panel(g)).toBeHidden();
  await pad(g, ['Y'], 120);
  const slot = (n: number) => g.page.locator(`[data-focus=slot${n}]`);
  await slot(0).focus();
  await pad(g, ['A'], 120);
  await pad(g, ['right'], 120);
  await pad(g, ['A'], 120);
  await told(g, () => !g.last!.own.inv[0] && g.last!.own.inv[1], 'moved');
  expect(
    sent(g).some(k => k.jump),
    'A in a menu doesn’t jump',
  ).toBe(false);
});

test('JailBreak: read the prison and town maps with keys and a controller', async ({ visit }) => {
  const g = await visit('Mabel', { pad: true });
  const plan = panel(g);
  await play(g);
  await g.page.keyboard.press('KeyM');
  await expect(plan.getByRole('img', { name: /Prison map/ })).toBeVisible();
  await expect(plan).toContainText('Hall');
  await expect(plan).toContainText('Trader');
  await g.page.keyboard.down('KeyW');
  const since = g.inputs.length;
  await told(g, () => g.inputs.length > since + 4, 'still playing with the map open');
  await g.page.keyboard.up('KeyW');
  expect(
    sent(g)
      .slice(since)
      .some(k => k.dx || k.dy),
  ).toBe(false);
  await g.page.keyboard.press('KeyM');
  await expect(plan).toBeHidden();
  await pad(g, ['view'], 120);
  await expect(plan.getByRole('button', { name: 'Prison' })).toBeFocused();
  await pad(g, ['down'], 120);
  await expect(plan.getByRole('button', { name: 'Route' })).toBeFocused();
  await pad(g, ['A'], 120);
  await expect(plan.getByRole('button', { name: 'Farm' })).toBeFocused();
  await pad(g, ['A'], 120);
  await expect(plan.getByRole('status')).toContainText('m on foot');
  await expect(plan.getByRole('button', { name: 'Change' })).toBeFocused();
  await pad(g, ['up'], 120);
  await pad(g, ['right'], 120);
  await pad(g, ['A'], 120);
  await expect(plan.getByRole('img', { name: /Town map/ })).toBeVisible();
  await expect(plan).toContainText('Garage');
  await pad(g, ['B'], 120);
  await expect(plan).toBeHidden();
  expect(
    sent(g)
      .slice(since)
      .some(k => k.deal || k.jump || k.hit),
  ).toBe(false);
});

test('JailBreak: follow a private route on foot, then clear it from the map', async ({ visit }) => {
  const g = await visit('Mabel');
  await play(g);
  const plan = panel(g);
  const pointer = g.page.locator('.ld-compass');
  await expect(pointer).toBeHidden();
  await g.page.keyboard.press('KeyM');
  await plan.getByRole('button', { name: 'Route' }).click();
  await plan.getByRole('button', { name: 'Keycard Kev' }).click();
  await expect(pointer).toBeHidden();
  await g.page.keyboard.press('KeyM');
  await expect(pointer.getByRole('img', { name: 'Right' })).toBeVisible();
  const before = await pointer.textContent();
  await g.page.keyboard.down('KeyD');
  await told(g, () => me(g).x > 13, 'moved towards Kev');
  await g.page.keyboard.up('KeyD');
  await expect(pointer).not.toHaveText(before!);
  await expect(pointer).toContainText('Keycard Kev');
  await g.page.keyboard.press('KeyM');
  await expect(pointer).toBeHidden();
  await plan.getByRole('button', { name: 'Change' }).click();
  await plan.getByRole('button', { name: 'Clear route' }).click();
  await g.page.keyboard.press('KeyM');
  await expect(plan).toBeHidden();
  await expect(pointer).toBeHidden();
});

test('JailBreak keeps the first and last inventory slots tappable on a narrow phone', async ({ visit }) => {
  const g = await visit('Mabel', { hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  await play(g);
  const hot = g.page.locator('.ld-hotbar .ld-slot');
  for (const slot of [hot.first(), hot.last()]) await expect(slot).toBeInViewport({ ratio: 1 });
  await hot.last().tap();
  await told(g, () => sent(g).at(-1).slot === 8, 'picked the last slot');
  await g.page.locator('.ld-pads > *').filter({ hasText: 'Bag' }).tap();
  const bag = panel(g);
  await expect(bag).toBeVisible();
  expect(await bag.evaluate(e => e.scrollWidth - e.clientWidth)).toBe(0);
  await bag.locator('[data-focus=slot0]').tap();
  await bag.locator('[data-focus=slot35]').tap();
  await told(g, () => g.last!.own.inv[35], 'moved the hoe to the far corner');
  await bag.getByRole('button', { name: 'Map' }).tap();
  const map = bag.getByRole('img', { name: /Prison map/ });
  await expect(map).toBeInViewport({ ratio: 1 });
  await bag.getByRole('button', { name: 'Route' }).tap();
  const car = bag.getByRole('button', { name: 'Getaway car' });
  await expect(car).toBeInViewport({ ratio: 1 });
  await car.tap();
  await expect(bag.getByRole('status')).toContainText('Need Keycard 1');
  await expect(map.locator('.ld-trail')).toBeVisible();
  await bag.getByRole('button', { name: 'Change' }).tap();
  await expect(car).toHaveAttribute('aria-pressed', 'true');
  await bag.getByRole('button', { name: 'Clear route' }).tap();
  await expect(map.locator('.ld-trail')).toHaveCount(0);
  await bag.getByRole('button', { name: 'Town' }).tap();
  await expect(bag.getByRole('img', { name: /Town map/ })).toBeInViewport({ ratio: 1 });
  await bag.locator('.ld-close').tap();
  await expect(bag).toBeHidden();
});

for (const viewport of [
  { width: 844, height: 390 },
  { width: 390, height: 844 },
])
  test(`JailBreak: wheat can be harvested and slots picked by touch, ${viewport.width} wide`, async ({ visit }) => {
    const g = await visit('Host', { hasTouch: true, isMobile: true, viewport });
    await play(g);
    const face = async (yaw: number, pitch: number) => {
      for (let i = 0; i < 25; i++) {
        const k = sent(g).at(-1);
        const dx = -(yaw - k.look) / 0.0065;
        const dy = (pitch - k.pitch) / 0.0065;
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        const r = (await g.page.locator('#stage').boundingBox())!;
        const lim = (v: number, m: number) => Math.max(-m, Math.min(m, v));
        await finger(g, [0.45, 0.3], [0.45 + lim(dx, 100) / r.width, 0.3 + lim(dy, 50) / r.height], 60);
        await g.page.waitForTimeout(80);
      }
      throw new Error(`couldn’t look there: ${JSON.stringify(sent(g).at(-1))}`);
    };
    // Short pushes on the stick, each watched to a stop and then put right: a slow machine lets go of a held stick
    // late, past the door to the farm.
    const still = async () => {
      await told(g, () => !sent(g).at(-1).dx && !sent(g).at(-1).dy, 'stopped');
      let was = '';
      await expect
        .poll(
          () => {
            const p = me(g);
            const now = `${p.x},${p.y}`;
            const same = now === was;
            was = now;
            return same;
          },
          { message: 'came to a stop', intervals: [300], timeout: 20_000 },
        )
        .toBe(true);
    };
    const walk = async (along: () => number, lo: number, hi: number) => {
      for (let i = 0; i < 30; i++) {
        await still();
        const off = (lo + hi) / 2 - along();
        if (along() >= lo && along() <= hi) return;
        // The stick pushed `px` of its 48 goes that much of full speed, 5.2 m/s: slower the nearer it gets, so each
        // push misses by less.
        const r = (await g.page.locator('#stage').boundingBox())!;
        const px = Math.max(14, Math.min(48, Math.abs(off) * 6));
        await finger(
          g,
          [0.15, 0.75],
          [0.15, 0.75 - (Math.sign(off) * px) / r.height],
          Math.min(3000, (Math.abs(off) / ((5.2 * px) / 48)) * 700),
        );
      }
      throw new Error(`couldn’t walk there: ${JSON.stringify(me(g))}`);
    };
    // The door to the farm is from 40 to 44 down.
    await walk(() => -me(g).y, -43, -41);
    await face(Math.PI / 2, 0.6);
    await walk(() => me(g).x, 21.6, 24);
    const at = me(g);
    const far = (c: { x: number; y: number }) => Math.hypot(c.x - at.x, c.y - at.y);
    const crop = CROPS.filter(c => far(c) > 1.2).sort((a, b) => far(a) - far(b))[0];
    await face(Math.atan2(crop.x - at.x, crop.y - at.y), Math.atan2(1.3, far(crop)));
    await until(
      g,
      s => s.own.inv.some((x: any) => x?.[0] === 3),
      () => g.page.locator('.ld-pads > *').first().tap(),
    );
    await g.page.screenshot({ path: `node_modules/.cache/jailbreak-${viewport.width}.png` });
    await g.page.locator('.ld-hotbar .ld-slot').nth(4).tap();
    await told(g, () => sent(g).at(-1).slot === 4, 'picked a slot');
    // Nothing on screen lies over anything else there is to press.
    const boxes = await Promise.all(
      [...(await g.page.locator('.ld-pads > *').all()), g.page.locator('.ld-hotbar'), g.page.locator('.ld-hud')].map(
        async e => (await e.boundingBox())!,
      ),
    );
    for (const [i, a] of boxes.entries()) {
      expect(a.x >= 0 && a.x + a.width <= viewport.width, 'on the screen').toBe(true);
      for (const b of boxes.slice(i + 1))
        expect(
          a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
          'apart',
        ).toBe(true);
    }
    await g.page.locator('.ld-pads > *').nth(3).tap();
    await expect(panel(g)).toBeVisible();
    await g.page.locator('[data-focus=slot0]').tap();
    await g.page.locator('[data-focus=slot20]').tap();
    await told(g, () => g.last!.own.inv[20], 'moved by touch');
    await g.page.locator('.ld-close').tap();
    await expect(panel(g)).toBeHidden();
    expect(await colors(g.page.locator('#stage'))).toBeGreaterThan(8);
  });
