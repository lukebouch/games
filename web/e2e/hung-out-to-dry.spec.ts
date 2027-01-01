// What only shows in a real browser with a graphics card: that the lobby gets the first match of Hung Out to Dry ready.
import { create, drawn, endMatch, expect, pick, start, test, type Guest } from './kit.ts';

type Page = { shaders: number; contexts: WebGL2RenderingContext[] };
/** Counts the shaders that are made, and keeps hold of whatever they are made for. */
const count = (g: Guest) =>
  g.ctx.addInitScript(() => {
    const seen: Page = Object.assign(window, { shaders: 0, contexts: [] });
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: [any]) {
      const made = getContext.apply(this, a) as any;
      if (a[0] === 'webgl2' && made && !seen.contexts.includes(made)) seen.contexts.push(made);
      return made;
    } as typeof getContext;
    const { linkProgram } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.linkProgram = function (p) {
      seen.shaders++;
      linkProgram.call(this, p);
    };
  });
const shaders = (g: Guest) => g.page.evaluate(() => (window as unknown as Page).shaders);
/** How many drawings the page has going, seen or not. */
const alive = (g: Guest) =>
  g.page.evaluate(() => (window as unknown as Page).contexts.filter(c => !c.isContextLost()).length);
/** In the lobby, with the game picked and everything for it ready. */
async function waiting(g: Guest) {
  await count(g);
  await create(g);
  const able = await g.page.evaluate(
    () =>
      !!document
        .createElement('canvas')
        .getContext('webgl2', { failIfMajorPerformanceCaveat: true })
        ?.getExtension('KHR_parallel_shader_compile'),
  );
  test.skip(!able, 'nothing is got ready without a graphics card');
  const before = await alive(g);
  await pick(g, 'Hung Out to Dry');
  await expect.poll(() => alive(g), { message: 'it has begun' }).toBe(before + 1);
  let was = -1;
  await expect
    .poll(
      async () => {
        const now = await shaders(g);
        const settled = now > 30 && now === was;
        was = now;
        return settled;
      },
      { message: 'it has made every shader', intervals: [1000], timeout: 30_000 },
    )
    .toBe(true);
  return { before, made: was };
}

test('Hung Out to Dry: a match needs no shader that the lobby didn’t make', async ({ visit }) => {
  const g = await visit();
  const { before, made } = await waiting(g);
  await start(g);
  await drawn(g);
  await g.page.waitForTimeout(3000);
  expect(await shaders(g)).toBe(made);
  expect(await alive(g), 'it goes on with the lobby’s').toBe(before + 1);
  await endMatch(g);
});
test('Hung Out to Dry: what the lobby made is let go once the host picks another game', async ({ visit }) => {
  const g = await visit();
  const { before } = await waiting(g);
  await g.page.locator('#change').click();
  await expect.poll(() => alive(g)).toBe(before);
});
