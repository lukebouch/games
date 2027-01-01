import { create, expect, hold, join, pad, pick, start, test, told } from './kit.ts';

for (const how of ['touch', 'keys', 'pad', 'a quick Space press'])
  test(`Splashdown gulls can return to watching with ${how}`, async ({ visit }) => {
    const quick = how === 'a quick Space press';
    const host = await visit('Host', { viewport: { width: 480, height: 320 } });
    const code = await create(host);
    await pick(host, 'Splashdown');
    await start(host);
    await told(host, () => host.last?.view.phase === 'play', 'flight began');
    const g = await visit('Gull', {
      hasTouch: how === 'touch',
      pad: how === 'pad',
      viewport: { width: 740, height: 390 },
    });
    await join(g, code);
    const page = g.page;
    const feast = page.locator('.sd-feast');
    const hunt = page.getByRole('button', { name: 'Gull fry hunt' });
    if (how !== 'touch') {
      const play = page.locator('#stage').getByRole('button', { name: /to watch$/ });
      await expect(play).toBeVisible({ timeout: 45000 });
      if (quick) {
        // A browser without pointer lock can start watching and accept a key in the very same frame.
        await told(g, () => g.last?.own.out && !g.last.own.gullWait, 'can fly');
        await play.evaluate((button: HTMLElement) => {
          Object.defineProperty(HTMLCanvasElement.prototype, 'requestPointerLock', { value: undefined });
          button.click();
          for (const event of ['keydown', 'keyup'])
            document.dispatchEvent(
              new KeyboardEvent(event, { bubbles: true, cancelable: true, key: ' ', code: 'Space' }),
            );
        });
      } else if (how === 'keys') await play.click();
      else await pad(g, ['A'], 250);
      await expect(play).toBeHidden();
    }
    if (!quick) {
      await expect(hunt).toBeVisible({ timeout: 45000 });
      await expect(feast).toBeHidden();
      if (how === 'touch') await hunt.tap();
      else if (how === 'keys') await hold(g, ['Space'], 300);
      else await pad(g, ['A'], 300);
    }
    await expect(feast).toBeVisible();
    await expect(feast).toContainText('Flock fries 0/3');
    await expect(page.locator('.sd-watch')).toBeHidden();
    await expect(host.page.locator('.sd-feast')).toBeHidden();
    if (how === 'touch') await page.locator('.gadget').tap();
    else if (how === 'keys' || quick) await hold(g, ['KeyE'], 300);
    else await pad(g, ['RB'], 300);
    await expect(feast).toBeHidden();
    await expect(hunt).toBeVisible();
  });
