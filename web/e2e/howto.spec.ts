// The pictures of how to play for people who want less motion: drawn once, and again whenever that could look different.
import { create, expect, pick, test, type Guest } from './kit.ts';

/** Counts each drawing of a picture, which starts by clearing its canvas. */
const COUNT = `(() => {
  window.drawings = 0;
  const C = CanvasRenderingContext2D.prototype, was = C.clearRect;
  C.clearRect = function (...a) { if (this.canvas.closest?.('#howto')) window.drawings++; return was.apply(this, a); };
})()`;
const drawings = (g: Guest) => g.page.evaluate(() => (window as any).drawings as number);
/** Drawings over 30 frames. */
const over30 = (g: Guest) =>
  g.page.evaluate(async () => {
    const was = (window as any).drawings;
    for (let i = 0; i < 30; i++) await new Promise(r => requestAnimationFrame(r));
    return (window as any).drawings - was;
  });
const settled = (g: Guest) => expect.poll(() => over30(g), { message: 'pictures are left alone' }).toBe(0);
const first = (g: Guest) => g.page.locator('#howto canvas').first();
const look = (g: Guest) => first(g).evaluate((cv: HTMLCanvasElement) => cv.toDataURL());
const wide = (g: Guest) => first(g).evaluate((cv: HTMLCanvasElement) => cv.width);

test('pictures that stand still are drawn once, and again when they would look different', async ({ visit }) => {
  const g = await visit('Host', { pad: true, reducedMotion: 'reduce' });
  const { page } = g;
  await page.addInitScript(COUNT);
  await create(g);
  // Its first picture names a key, and it doesn't make its page again for another device.
  await pick(g, 'Splashdown');
  await first(g).scrollIntoViewIfNeeded();
  await expect.poll(() => drawings(g)).toBeGreaterThan(0);
  await settled(g);
  const still = await look(g);
  const again = async (what: string, act: () => Promise<unknown>) => {
    const was = await drawings(g);
    await act();
    await expect.poll(() => drawings(g), { message: `drawn again: ${what}` }).toBeGreaterThan(was);
    await settled(g);
  };

  await again('a controller is used', () => page.evaluate(() => (window as any).fakePad.set([0, 0, 0, 0], [13])));
  await page.evaluate(() => (window as any).fakePad.set([0, 0, 0, 0], []));
  expect(await look(g)).not.toBe(still);
  await again('the keyboard is used', () => page.keyboard.press('Shift'));
  await first(g).scrollIntoViewIfNeeded();
  await settled(g);
  expect(await look(g)).toBe(still);

  // Turning a phone, and a screen with smaller pixels.
  const size = page.viewportSize()!;
  await again('another size', () => page.setViewportSize({ width: 420, height: 800 }));
  await first(g).scrollIntoViewIfNeeded();
  const narrow = await wide(g);
  const cdp = await g.ctx.newCDPSession(page);
  await again('another pixel ratio', () =>
    cdp.send('Emulation.setDeviceMetricsOverride', { width: 420, height: 800, deviceScaleFactor: 3, mobile: false }),
  );
  expect(await wide(g)).toBeGreaterThan(narrow * 2.9);
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await page.setViewportSize({ width: 800, height: 420 });
  await page.setViewportSize(size);
  await first(g).scrollIntoViewIfNeeded();
  await settled(g);
  expect(await look(g)).toBe(still);

  // What it was drawn on is gone.
  const wiped = (event: string) =>
    first(g).evaluate((cv: HTMLCanvasElement, event) => {
      cv.getContext('2d')!.reset();
      (event === 'contextrestored' ? cv : document).dispatchEvent(new Event(event));
    }, event);
  for (const event of ['contextrestored', 'visibilitychange']) {
    await again(event, () => wiped(event));
    expect(await look(g)).toBe(still);
  }

  // It moves as soon as that is wanted, and stops at the same moment as before.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(() => over30(g), { message: 'pictures move' }).toBeGreaterThanOrEqual(30);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await settled(g);
  expect(await look(g)).toBe(still);

  // Another font of the same name stands in for the lobby's own arriving late.
  await again('a font arrives', () =>
    page.evaluate(async () => {
      const other = [...document.styleSheets]
        .flatMap(s => [...s.cssRules])
        .find(r => r instanceof CSSFontFaceRule && r.style.getPropertyValue('font-family').includes('Bagel'));
      const src = (other as CSSFontFaceRule).style.getPropertyValue('src');
      const url = new URL(/url\("?([^")]+)/.exec(src)![1], other!.parentStyleSheet!.href ?? location.href);
      const font = new FontFace('Bricolage Grotesque', `url(${url})`, { weight: '700' });
      document.fonts.add(font);
      await font.load();
    }),
  );
  expect(await look(g)).not.toBe(still);

  // Another game's pictures are new.
  await page.locator('#change').click();
  await again('another game', async () => {
    await pick(g, 'Boom Party');
    await first(g).scrollIntoViewIfNeeded();
  });
  expect(
    await first(g).evaluate((cv: HTMLCanvasElement) => cv.getContext('2d')!.getImageData(99, 99, 1, 1).data[3]),
  ).toBe(255);
});
