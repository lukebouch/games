// The page's frame loop rests while nothing on the page needs it, and is back at once when something does.
import { create, drawn, endMatch, expect, hold, pick, start, test, type Guest } from './kit.ts';

/** Counts every frame the page asks for. */
const COUNT = `(() => {
  window.asked = 0;
  const real = requestAnimationFrame;
  window.requestAnimationFrame = f => real(ms => { window.asked++; f(ms); });
})()`;
/** Frames asked for over half a second. */
const frames = (g: Guest) =>
  g.page.evaluate(async () => {
    const was = (window as any).asked;
    await new Promise(r => setTimeout(r, 500));
    return (window as any).asked - was;
  });
const rests = (g: Guest) => expect.poll(() => frames(g), { message: 'it rests', timeout: 20_000 }).toBe(0);
const runs = (g: Guest) => expect.poll(() => frames(g), { message: 'it draws' }).toBeGreaterThan(5);

test('the front page, a TV and a room being waited for ask for no frames', async ({ visit }) => {
  const g = await visit();
  await g.page.addInitScript(COUNT);
  for (const path of ['/', '/tv', '/?watch#ZZZ']) {
    await g.page.goto(path);
    if (path.includes('watch')) {
      await g.page.locator('#enter').click();
      await expect(g.page.locator('#waithead')).toBeVisible();
    }
    await rests(g);
  }
});

test('how to play moves while it is on screen, a match draws every frame, and the lobby rests after both', async ({
  visit,
}) => {
  const g = await visit();
  const { page } = g;
  await page.addInitScript(COUNT);
  await create(g);
  await rests(g);
  await pick(g, 'Boom Party');
  const picture = page.locator('#howto canvas').first();
  const look = () => picture.evaluate((cv: HTMLCanvasElement) => cv.toDataURL());
  await picture.scrollIntoViewIfNeeded();
  await runs(g);
  const was = await look();
  await expect.poll(look, { message: 'the picture moves' }).not.toBe(was);
  await page.setViewportSize({ width: 900, height: 300 });
  await page.locator('#lobby').evaluate(e => (e.scrollTop = 0));
  await expect(picture).not.toBeInViewport();
  await rests(g);

  // Keys work without a frame.
  const options = page.locator('#openoptions');
  const said = await options.textContent();
  await page.keyboard.press('KeyM');
  await expect(options).not.toHaveText(said!);
  await rests(g);

  await page.setViewportSize({ width: 1100, height: 700 });
  await start(g);
  await drawn(g);
  await runs(g);
  await hold(g, ['ArrowRight'], 200);
  await expect.poll(() => g.inputs.length).toBeGreaterThan(0);
  await endMatch(g);
});

test('a controller and the FPS counter wake it', async ({ visit }) => {
  const g = await visit();
  const { page } = g;
  await page.addInitScript(COUNT);
  await page.goto('/');
  await rests(g);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Backquote');
  await expect(page.locator('#fps')).toHaveText(/^\d+ FPS$/);
  await page.keyboard.press('Backquote');
  await rests(g);

  await create(g);
  await rests(g);
  // One plugged in, or found as it is first pressed.
  await page.evaluate(() => {
    const button = { pressed: false, touched: false, value: 0 };
    const pad = {
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ ...button })),
    };
    navigator.getGamepads = () => [pad as unknown as Gamepad];
    (window as any).press = (on: boolean) => Object.assign(pad.buttons[0], { pressed: on, value: +on });
  });
  await runs(g);
  await page.evaluate(() => (window as any).press(true));
  await expect(page.locator('#shelf button:focus')).toBeVisible();
});
