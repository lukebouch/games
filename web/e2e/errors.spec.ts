// Errors in one piece of the page, and how the rest goes on without it.
import { create, drawn, endMatch, expect, pick, screen, start, test, told, type Guest } from './kit.ts';

/** Where each piece can be made to fail, from outside. `broken` is how many more times it will. */
const PIECES = ['menu', 'pictures', 'view', 'tick', 'frame'] as const;
type Piece = (typeof PIECES)[number];
const BREAK = `(() => {
  window.broken = { menu: 0, pictures: 0, view: 0, tick: 0, frame: 0 }; window.drawings = 0;
  const trip = k => { if (broken[k] > 0) { broken[k]--; throw new Error('injected ' + k); } };
  const wrap = (o, name, before) => { const was = o[name]; o[name] = function (...a) { before(a, this); return was.apply(this, a); }; };
  const C = CanvasRenderingContext2D.prototype, parse = JSON.parse;
  wrap(document, 'querySelector', ([q]) => { if (q.startsWith('#stage :is(.loading')) trip('menu'); });
  wrap(C, 'setTransform', (_, g) => { if (g.canvas.closest?.('#howto')) trip('pictures'); });
  wrap(C, 'setLineDash', ([dash], g) => { if (!dash.length || !g.canvas.closest?.('#stage')) return; trip('frame'); window.drawings++; }); // once a frame, at the map's edge
  wrap(WebSocket.prototype, 'send', ([m]) => { if (parse(m).t === 'input') trip('tick'); });
  // A view that throws when read, whole or as a change. What comes after a broken one can't be built on it, so the change after
  // it is made to look out of step, and the page asks for everything again.
  let after = false;
  JSON.parse = (...a) => {
    const m = parse(...a);
    if (m?.t !== 'view' && m?.t !== 'v') return m;
    if (broken.view > 0) {
      broken.view--; after = true;
      const bad = new Proxy({ x: 0 }, { get() { throw new Error('injected view'); } });
      if (m.t === 'view') m.view = bad; else m.d = [bad];
    } else if (after && m.t === 'v') { after = false; m.n = -1; }
    else if (m.t === 'view') after = false;
    return m;
  };
})()`;
const GAME = 'Boom Party';
const set = (g: Guest, piece: Piece, times: number) =>
  g.page.evaluate(
    ([p, n]) => {
      (window as any).broken[p] = n;
    },
    [piece, times] as const,
  );
const left = (g: Guest, piece: Piece) => g.page.evaluate(p => (window as any).broken[p] as number, piece);
/** The game draws on, and is heard from. */
async function goesOn(g: Guest) {
  const count = () => g.page.evaluate(() => (window as any).drawings as number);
  const was = await count();
  const views = g.views;
  g.inputs.length = 0;
  await expect.poll(count, { message: 'frames go on' }).toBeGreaterThan(was + 20);
  await told(g, () => g.inputs.length > 10 && g.views > views + 10, 'ticks and views go on');
}
/** The errors brought about, which must have surfaced but not flooded the console. */
function forgive(g: Guest, piece: Piece, most: number) {
  const all = g.problems.splice(0);
  expect(
    all.every(p => p.includes(`injected ${piece}`)),
    all.join(),
  ).toBe(true);
  expect(all.length).toBeGreaterThan(0);
  expect(all.length).toBeLessThanOrEqual(most);
}

for (const piece of PIECES)
  test(`an error in ${piece} is reported, and everything goes on`, async ({ visit }) => {
    const g = await visit();
    await g.page.addInitScript(BREAK);
    await create(g);
    await pick(g, GAME);
    await expect(g.page.locator('#howto canvas').first()).toBeAttached();
    if (piece === 'pictures') {
      await g.page.locator('#howto canvas').first().scrollIntoViewIfNeeded();
    } else {
      await start(g);
      await drawn(g);
    }
    await set(g, piece, 1);
    await expect.poll(() => left(g, piece)).toBe(0);
    if (piece === 'pictures') {
      await start(g);
      await drawn(g);
    }
    await goesOn(g);
    await expect(g.page.locator('#stage .loading')).toHaveCount(0);
    forgive(g, piece, 1);
  });

for (const piece of ['view', 'tick', 'frame'] as const)
  test(`a game whose ${piece} keeps failing can be tried again, and left`, async ({ visit }) => {
    const g = await visit();
    const trouble = g.page.locator('#stage .loading');
    const again = trouble.getByRole('button', { name: 'Try again' });
    await g.page.addInitScript(BREAK);
    await create(g);
    await pick(g, GAME);
    await start(g);
    await drawn(g);
    await set(g, piece, 1e9);
    await expect(trouble).toContainText(`${GAME} stopped working.`);
    // What the room says meanwhile leaves it be.
    const n = g.views;
    await told(g, () => g.views > n + 40, 'still connected');
    await expect(again).toBeVisible();
    // Not mended yet.
    let sock = g.sock;
    await again.click();
    await told(g, () => g.sock !== sock, 'came back in');
    await expect(trouble).toContainText(`${GAME} stopped working.`);
    // Mended.
    await set(g, piece, 0);
    sock = g.sock;
    await again.click();
    await told(g, () => g.sock !== sock, 'came back in');
    await drawn(g);
    await goesOn(g);
    // Broken again, and left for the lobby and another match.
    await set(g, piece, 1e9);
    await expect(again).toBeVisible();
    await set(g, piece, 0);
    await endMatch(g);
    await expect(screen(g)).toHaveAttribute('data-screen', 'lobby');
    await expect(g.page.locator('#stage')).toBeEmpty();
    await expect(g.page.locator('#howto')).toContainText(`How to play ${GAME}`);
    await start(g);
    await drawn(g);
    await goesOn(g);
    forgive(g, piece, 9);
  });
