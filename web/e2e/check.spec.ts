// What the page says of the browser it is in, before a game is on.
import { create, expect, pick, test } from './kit.ts';

/** A browser with a graphics card, or with graphics acceleration off, whatever the one running this has. */
const graphics = (on: boolean) => `(() => {
  const real = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, o) {
    if (!type.startsWith('webgl')) return real.call(this, type, o);
    if (!${on}) return null;
    return { getExtension: () => null, getParameter: () => 'Some graphics card' };
  };
  if (${on}) window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 10);
})()`;

test('someone whose graphics acceleration is off is told how to fix it before and after they join', async ({
  visit,
}, info) => {
  const g = await visit('Slow', { check: true });
  await g.ctx.addInitScript(graphics(false));
  await g.page.goto('/');
  const issue = g.page.locator('[data-issue="graphics"]');
  await expect(issue).toContainText('acceleration when available');
  await expect(issue).toContainText('chrome://settings/system');
  await g.page.screenshot({ path: info.outputPath('join.png') });
  await create(g);
  await expect(issue).toBeVisible();
  await g.page.screenshot({ path: info.outputPath('lobby.png') });
  await g.page.locator('#checkhide').click();
  await expect(issue).toHaveCount(0);
  await g.page.locator('#checkshow').click();
  await expect(issue).toBeVisible();
});

test('someone with nothing to fix is told so, and hears no more of it in the lobby', async ({ visit }) => {
  const g = await visit('Fine', { check: true });
  await g.ctx.addInitScript(graphics(true));
  await g.page.goto('/');
  await expect(g.page.locator('#check')).toHaveText('✓ Your browser is ready to play');
  await create(g);
  await expect(g.page.locator('#check')).toBeHidden();
});

test('someone who can’t reach the server hears so before they try to join', async ({ visit }) => {
  test.slow();
  const g = await visit('Cut off', { check: true });
  await g.ctx.addInitScript(graphics(true));
  await g.page.addInitScript(() => {
    const Real = WebSocket;
    window.WebSocket = class extends Real {
      constructor(url: string | URL) {
        super(String(url).endsWith('?check') ? 'ws://localhost:1/' : url);
      }
    };
  });
  await g.page.goto('/');
  await expect(g.page.locator('[data-issue="connection"]')).toBeVisible();
  g.problems.splice(0); // the browser complains of it too
});

/** Keeps the microphones the page is given, or has it refused with an error of this name. */
const microphone = (error = '') => `(() => {
  const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  window.mics = [];
  navigator.mediaDevices.getUserMedia = async o => {
    if (${JSON.stringify(error)}) throw new DOMException('no', ${JSON.stringify(error)});
    const mic = await real(o);
    window.mics.push(...mic.getTracks());
    return mic;
  };
})()`;

test('someone can try their voice before joining, and the microphone is let go after', async ({ visit }, info) => {
  const g = await visit('Talker');
  await g.page.addInitScript(microphone());
  const live = () => g.page.evaluate(() => (window as any).mics.map((t: MediaStreamTrack) => t.readyState).join());
  await g.page.goto('/');
  await g.page.locator('#voicecheck').click();
  await expect(g.page.locator('[data-test="mic"]')).toContainText('Your microphone works');
  await g.page.locator('#chime').click();
  await g.page.locator('#heardyes').click();
  await expect(g.page.locator('[data-test="sound"]')).toContainText('You can hear sound');
  await g.page.screenshot({ path: info.outputPath('voice.png') });
  expect(await live()).toBe('live');
  await g.page.locator('#closevoicetest').click();
  await expect.poll(live).toBe('ended');
  // A match that starts takes it off the screen, and lets the microphone go too.
  await create(g);
  await pick(g, 'Boom Party');
  await g.page.locator('#testvoice').click();
  await expect(g.page.locator('[data-test="mic"]')).toContainText('Your microphone works');
  await g.page.evaluate(() => document.getElementById('start')!.click());
  await expect(g.page.locator('#voicetest')).toBeHidden();
  await expect.poll(live).toBe('ended');
});

test('someone whose microphone is blocked is told how to allow it', async ({ visit }, info) => {
  const g = await visit('Blocked', { viewport: { width: 390, height: 700 } });
  await g.page.addInitScript(microphone('NotAllowedError'));
  await g.page.goto('/');
  await g.page.screenshot({ path: info.outputPath('front.png') });
  await g.page.locator('#voicecheck').click();
  await expect(g.page.locator('[data-test="mic"]')).toContainText('allow the microphone');
  await g.page.locator('#chime').click();
  await g.page.locator('#heardno').click();
  await expect(g.page.locator('[data-test="sound"]')).toContainText('Turn up your volume');
  await g.page.screenshot({ path: info.outputPath('blocked.png') });
});
