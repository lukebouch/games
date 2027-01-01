// Browsers that can't go by the map in the page that says which file each script is now (steadyNames in vite.config.ts):
// Safari before 16.4, Chrome before 105 and Firefox before 108. They get another set of the same scripts. This is
// today's browser with what they lack taken out of the page.
import { create, drawn, endMatch, expect, pick, start, test, type Guest } from './kit.ts';

/** Without the map, if not `map`, and with no way to ask where it leads. Counts how often the page starts. */
async function older(g: Guest, map: boolean) {
  const got: string[] = [];
  g.page.on('request', r => {
    const file = r.url().match(/\/assets\/(.*\.(?:js|css))$/)?.[1];
    if (file) got.push(file);
  });
  // A page that a test has changed counts as from elsewhere, and would have to ask before it connects to this computer.
  await g.ctx.grantPermissions(['local-network-access']);
  await g.ctx.route(/\/assets\/[^/]*\.js$|\/(admin.*)?$/, async r => {
    const response = await r.fetch({ maxRetries: 3 });
    let body = (await response.text()).replaceAll('import.meta.resolve', 'import.meta.unheardOf');
    if (!map) body = body.replace(/<script type="importmap">.*?<\/script>/s, '');
    if (/\/assets\/(index|admin)-/.test(r.request().url())) body = `window.starts = (window.starts ?? 0) + 1;${body}`;
    await r.fulfill({ response, body });
  });
  return got;
}
/** What isn't there under the names in the map is asked for once, by the script that is then taken out. */
const forgive = (g: Guest) =>
  g.problems.splice(0).filter(p => !/Failed to load resource.*404.*\/assets\/[\w-]+\.js\)$/s.test(p));

for (const [lack, map] of [
  ['no import maps', false],
  ['a map, but no telling where it leads', true],
] as const) {
  test(`a browser with ${lack} plays as any other`, async ({ visit }) => {
    const g = await visit();
    const got = await older(g, map);
    await create(g);
    for (const game of ['Boom Party', 'Paintball']) {
      await pick(g, game);
      await start(g);
      await drawn(g);
      await endMatch(g);
      await g.page.locator('#change').click();
    }
    expect(await g.page.evaluate(() => (window as any).starts)).toBe(1);
    // All else by one name only, so that nothing runs twice or is fetched twice.
    const later = got.filter(f => /^(boom-party|paintball|open|scene)-/.test(f) && f.endsWith('.js'));
    expect(later.length).toBeGreaterThan(1);
    expect(later.filter(f => !/\.[0-9a-f]{12}\.js$/.test(f))).toEqual([]);
    expect(await g.page.evaluate(() => [...document.styleSheets].every(s => s.cssRules.length > 0))).toBe(true);
    expect(map ? g.problems : forgive(g)).toEqual([]);
    if (!map) g.problems.length = 0;
  });
  test(`an admin's browser with ${lack} works at any depth`, async ({ visit }) => {
    const g = await visit();
    await older(g, map);
    await g.page.goto('/admin/rooms/ABCD');
    await expect(g.page.locator('#password')).toBeVisible();
    expect(await g.page.evaluate(() => (window as any).starts)).toBe(1);
    expect(forgive(g)).toEqual([]);
  });
}
