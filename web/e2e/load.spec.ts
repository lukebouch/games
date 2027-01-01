// Games load when they are picked. What happens when that is slow, or goes wrong.
import { readFileSync, readdirSync } from 'node:fs';
import { MAPS as ISLANDS } from '../games/splashdown/maps.ts';
import { FILES } from '../games/paintball/maps/files.ts';
import { canPlay, LARGE, MAP_NAMES, TEAM_BATTLE } from '../games/paintball/rules.ts';
import {
  create,
  drawn,
  endMatch,
  expect,
  hit,
  hold,
  join,
  pick,
  settings,
  start,
  test,
  told,
  until,
  watch,
  type Guest,
} from './kit.ts';

const GAME = /\/assets\/boom-party-.*\.js$/;
/** Holds up a game's files until told to let them through. */
async function slow(g: Guest, what = GAME) {
  let go = () => {};
  const until = new Promise<void>(done => {
    go = done;
  });
  await g.page.route(what, async r => {
    await until;
    await r.continue();
  });
  return () => go();
}
const loading = (g: Guest) => g.page.locator('#stage .loading');
/** Complaints that the test brings about itself. */
const forgive = (g: Guest) => {
  const all = g.problems.splice(0);
  expect(
    all.every(p => /Failed to load resource|Failed to fetch|TypeError|is gone|sabotage/.test(p)),
    all.join(),
  ).toBe(true);
};

test('the lobby brings no game with it, and a pick brings one to everybody', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  const got: string[] = [];
  for (const g of [host, guest])
    g.page.on('request', r => {
      if (r.url().includes('/assets/')) got.push(r.url());
    });
  await join(guest, await create(host));
  expect(got.filter(u => /boom-party|arena/.test(u))).toEqual([]);
  got.length = 0;
  await pick(host, 'Boom Party');
  for (const g of [host, guest]) await expect(g.page.locator('#howto')).toContainText('How to play Boom Party');
  expect(got.some(u => GAME.test(u))).toBe(true);
  expect(got.filter(u => /arena/.test(u))).toEqual([]);
});

test('a match that starts first is caught up on, and missed by nobody', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  const fan = await visit('Fan');
  const go = [await slow(guest), await slow(fan)];
  await join(guest, await create(host));
  await watch(fan, host.code);
  await pick(host, 'Boom Party');
  await start(host, [host, guest, fan]);
  await drawn(host);
  for (const g of [guest, fan]) await expect(loading(g)).toHaveText('Loading Boom Party…');
  for (const g of go) g();
  for (const g of [guest, fan]) {
    await drawn(g);
    await expect(loading(g)).toHaveCount(0);
  }
  await expect(guest.page.locator('#howto')).toContainText('How to play Boom Party');
});

test('a rematch that starts while it loads is the one played, and still is after a reconnect', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  const go = await slow(guest);
  const sent: unknown[] = [];
  guest.page.on('websocket', ws =>
    ws.on('framesent', f => {
      const m = JSON.parse(String(f.payload));
      if (m.t === 'input') sent.push(m.match);
    }),
  );
  await join(guest, await create(host));
  await pick(host, 'Boom Party');
  await start(host, [host, guest]);
  await endMatch(host);
  await start(host, [host, guest]);
  await expect(loading(guest)).toBeVisible();
  go();
  const drives = async () => {
    await drawn(guest);
    const at = sent.length;
    await until(
      guest,
      s => sent.length > at && s.own?.ack > 0,
      () => hold(guest, ['KeyD'], 100),
    );
  };
  await drives();
  guest.room = guest.last = null;
  await guest.page.evaluate(() => (window as any).dropAll());
  await told(guest, () => guest.room && guest.last, 'back');
  await drives();
  expect([...new Set(sent)]).toEqual([2]);
});

test('one that takes very long comes back in afresh', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  const go = await slow(guest);
  await join(guest, await create(host));
  await pick(host, 'Boom Party');
  await start(host, [host, guest]);
  const id = guest.id;
  const first = guest.sock;
  await told(guest, () => guest.views > 330, 'more views than are kept', 40_000);
  go();
  await drawn(guest);
  expect([guest.id, guest.sock === first]).toEqual([id, false]);
});

test('changes of mind while a game loads leave the right one showing', async ({ visit }) => {
  const host = await visit('Host');
  const go = await slow(host);
  await create(host);
  await pick(host, 'Boom Party');
  await start(host);
  await expect(loading(host)).toBeVisible();
  // The connection goes and comes back while it loads.
  host.room = host.last = null;
  await host.page.evaluate(() => (window as any).dropAll());
  await told(host, () => host.room?.phase === 'match' && host.last, 'back');
  await expect(loading(host)).toBeVisible();
  await endMatch(host);
  await expect(host.page.locator('#stage')).toBeEmpty();
  await host.page.locator('#change').click();
  await pick(host, 'Night Shift');
  await expect(host.page.locator('#howto')).toContainText('How to play Night Shift');
  go();
  await host.page.waitForTimeout(800);
  await expect(host.page.locator('#howto')).toContainText('How to play Night Shift');
  await expect(host.page.locator('#stage')).toBeEmpty();
  await host.page.locator('#change').click();
  await pick(host, 'Boom Party');
  await expect(host.page.locator('#howto')).toContainText('How to play Boom Party');
  await start(host);
  await drawn(host);
});

test('one that did not arrive can be tried again', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await g.page.route(GAME, r => r.abort());
  await pick(g, 'Boom Party');
  const howto = g.page.locator('#howto');
  await expect(howto).toContainText('Boom Party didn’t load. Check your connection.');
  await g.page.unroute(GAME);
  await howto.getByRole('button', { name: 'Try again' }).click();
  await expect(howto).toContainText('How to play Boom Party');
  await start(g);
  await drawn(g);
  forgive(g);
});

test('a page older than the server is asked to reload', async ({ visit }) => {
  const g = await visit();
  await create(g);
  await g.page.route(GAME, r => r.fulfill({ status: 404, body: 'Not found' }));
  await pick(g, 'Boom Party');
  await start(g);
  await expect(loading(g)).toContainText('Bonus Room may have been updated.');
  forgive(g);
  await g.page.unroute(GAME);
  await g.page.locator('#stage').getByRole('button', { name: 'Reload page' }).click();
  await expect(g.page.locator('#room')).toHaveValue(g.code);
  g.last = null;
  await g.page.locator('#enter').click();
  await told(g, () => g.last, 'back in the match');
  await drawn(g);
});

test('half of a game that did not arrive can be tried again too', async ({ visit }) => {
  const g = await visit('Field', { viewport: { width: 500, height: 350 } });
  await create(g);
  await g.page.route(/arena-/, r => r.abort());
  await pick(g, 'Paintball');
  await expect(g.page.locator('#howto')).toContainText('How to play Paintball');
  await start(g);
  await expect(g.page.locator('#stage')).toContainText('The field didn’t load. Check your connection.');
  await g.page.unroute(/arena-/);
  await g.page.locator('#stage').getByRole('button', { name: 'Try again' }).click();
  await drawn(g);
  forgive(g);
});

/** Paintball's levels, by the file each is fetched as. */
const LEVEL = new RegExp(`/assets/(${FILES.join('|')})-[^/]*\\.json$`);
/** Which levels a page asks for, in order. */
const levelsFetched = (g: Guest, pattern = LEVEL) => {
  const got: string[] = [];
  g.page.on('request', r => {
    const m = r.url().match(pattern);
    if (m) got.push(m[1]);
  });
  return got;
};
/** Has the browser say that the device has this much memory, in GB. */
const remembers = (g: Guest, gb: number) =>
  g.page.addInitScript(
    value => Object.defineProperty(Navigator.prototype, 'deviceMemory', { configurable: true, get: () => value }),
    gb,
  );
/** Counts what `window.sabotage` breaks: working out any distance, or sorting a baked field into squares, once. */
const SABOTAGE = () => {
  const w = window as unknown as { sabotage: string; broken: number };
  w.broken = 0;
  const breaks = (what: string) => {
    if (w.sabotage !== what) return;
    w.sabotage = '';
    w.broken++;
    throw new Error('sabotage');
  };
  const { hypot } = Math;
  Math.hypot = (...all) => {
    breaks('making');
    return hypot(...all);
  };
  const { fill } = Int32Array.prototype;
  Int32Array.prototype.fill = function (...all) {
    if (this.length === 2048) breaks('putting up');
    return fill.apply(this, all);
  };
};
const sabotage = (g: Guest, what: string) =>
  g.page.evaluate(is => ((window as unknown as { sabotage: string }).sabotage = is), what);
const broken = (g: Guest) => g.page.evaluate(() => (window as unknown as { broken: number }).broken);
const ISLAND_FILE = /\/assets\/island-[^/]*\.json$/;

test('Splashdown is played all the same where memory is short, with nothing got ready while the room waits', async ({
  visit,
}) => {
  const g = await visit();
  await remembers(g, 4);
  const got = levelsFetched(g, /\/assets\/(island)-[^/]*\.json$/);
  await create(g);
  await pick(g, 'Splashdown');
  await g.page.waitForTimeout(4000);
  expect(got).toEqual([]);
  await start(g);
  await drawn(g);
  expect(got).toEqual(['island']);
});
test('Splashdown is played all the same if the island can’t be fetched while the room waits', async ({ visit }) => {
  const g = await visit();
  await remembers(g, 8);
  let refused = 0;
  await g.page.route(ISLAND_FILE, r => (refused++ ? r.continue() : r.abort()));
  await create(g);
  await pick(g, 'Splashdown');
  await expect.poll(() => refused, { timeout: 20_000 }).toBe(1);
  await start(g);
  await drawn(g);
  forgive(g);
});
test('Splashdown is played all the same if getting the island ready breaks', async ({ visit }) => {
  const g = await visit();
  await remembers(g, 8);
  await g.page.addInitScript(SABOTAGE);
  await create(g);
  await pick(g, 'Splashdown');
  await g.page.waitForRequest(ISLAND_FILE);
  await sabotage(g, 'making');
  await expect.poll(() => broken(g), { timeout: 20_000 }).toBe(1);
  await start(g);
  await drawn(g);
  forgive(g);
});
test('Splashdown makes the island again if the one that was ready can’t be put up', async ({ visit }) => {
  const g = await visit();
  await remembers(g, 8);
  await g.page.addInitScript(SABOTAGE);
  await create(g);
  await pick(g, 'Splashdown');
  await (await g.page.waitForResponse(ISLAND_FILE)).finished();
  await g.page.waitForTimeout(2000);
  await sabotage(g, 'putting up');
  await start(g);
  await drawn(g);
  expect(await broken(g)).toBe(1);
  forgive(g);
});
test('Splashdown gets the island chosen, and the day it was dealt, while the room waits, even when the host switches for a rematch', async ({
  visit,
}) => {
  const g = await visit('Island hopper');
  await remembers(g, 8);
  const files = ISLANDS.map(m => m.file).join('|');
  const got = levelsFetched(g, new RegExp('/assets/(' + files + ')-[^/]*\\.json$'));
  // It starts on the first island, which is only fetched if a slow machine takes seconds to choose another.
  const chosen = () => got.filter(file => file !== ISLANDS[0].file);
  await create(g);
  await pick(g, 'Splashdown');
  const expected: string[] = [];
  for (const island of ISLANDS.slice(1)) {
    if (expected.length) await endMatch(g);
    await settings(g);
    await hit(g, g.page.getByRole('button', { name: 'Next map' }));
    await expect(g.page.locator('#showcase h3')).toHaveText(island.name);
    expected.push(island.file);
    await expect.poll(chosen, { timeout: 20_000 }).toEqual(expected);
    const { sky, dress } = g.room!.ahead as { sky: number; dress: number };
    await start(g);
    expect([g.last!.view.sky[0], g.last!.view.dress]).toEqual([sky, dress]);
    await drawn(g);
    await expect(g.page.locator('#place')).toHaveText(island.name, { timeout: 60_000 });
    expect(chosen()).toEqual(expected);
  }
});

test('Splashdown’s instruments wait until the island is in', async ({ visit }) => {
  const g = await visit('Listener');
  const bank = readdirSync(new URL('../games/splashdown/sound/bank', import.meta.url))
    .filter(f => f.endsWith('.mp3'))
    .map(f => f.slice(0, -4));
  const got = levelsFetched(g, new RegExp(`/assets/(${bank.join('|')})-[^/]*\\.mp3$`));
  const go = await slow(g, /\/assets\/arena-.*\.js$/);
  await create(g);
  await pick(g, 'Splashdown');
  await start(g);
  await g.page.waitForTimeout(1500);
  expect(got).toEqual([]);
  go();
  await drawn(g);
  await expect.poll(() => got.length).toBeGreaterThan(0);
});

/** Steps the settings' pictures of the maps round to this one, the shorter way. */
async function chooseMap(g: Guest, name: string) {
  const all = ['Surprise me', ...MAP_NAMES.filter((_, i) => canPlay(i, TEAM_BATTLE))];
  const shown = g.page.locator('#showcase h3');
  const from = all.indexOf((await shown.textContent())!);
  const to = all.indexOf(name);
  const ahead = (to - from + all.length) % all.length;
  const arrow = g.page.getByRole('button', { name: ahead <= all.length / 2 ? 'Next map' : 'Previous map' });
  for (let i = from; i !== to; i = (i + (ahead <= all.length / 2 ? 1 : -1) + all.length) % all.length)
    await hit(g, arrow);
  await expect(shown).toHaveText(name);
}

test('a paintball match fetches the level of its map with the field, and no other', async ({ visit }) => {
  const host = await visit('Host');
  const guest = await visit('Guest');
  const got = [levelsFetched(host), levelsFetched(guest)];
  await join(guest, await create(host));
  await pick(host, 'Paintball');
  await settings(host);
  await chooseMap(host, 'Mill Creek');
  // Everybody has the game once it is picked, so the level comes before the match does.
  await expect.poll(() => got).toEqual([['mill-creek'], ['mill-creek']]);
  await start(host, [host, guest]);
  for (const g of [host, guest]) {
    await drawn(g);
    await expect(g.page.locator('#place')).toHaveText('Mill Creek');
  }
  expect(got).toEqual([['mill-creek'], ['mill-creek']]);
});

test('a paintball match on another map than the settings named shows the one it is on', async ({ visit }) => {
  const g = await visit('Field', { viewport: { width: 500, height: 350 } });
  const got = levelsFetched(g);
  await create(g);
  await pick(g, 'Paintball');
  await settings(g);
  await chooseMap(g, 'Castle Creek');
  await expect.poll(() => got).toEqual(['castle-creek']);
  // A surprise for one without robots is never a large map, so the first view names another.
  await g.page.getByRole('combobox', { name: 'Robots', exact: true }).selectOption({ label: 'None' });
  await chooseMap(g, 'Surprise me');
  await start(g);
  const on = g.last!.view.map as number;
  expect(LARGE).not.toContain(on);
  await drawn(g);
  await expect(g.page.locator('#place')).toHaveText(MAP_NAMES[on]);
  expect(got).toEqual(['castle-creek', FILES[on]]);
});

test('a paintball level that did not arrive can be tried again', async ({ visit }) => {
  const g = await visit('Field', { viewport: { width: 500, height: 350 } });
  await create(g);
  await g.page.route(LEVEL, r => r.abort());
  await pick(g, 'Paintball');
  await settings(g);
  await chooseMap(g, 'Old Town');
  await start(g);
  await expect(g.page.locator('#stage')).toContainText('The field didn’t load. Check your connection.');
  await g.page.unroute(LEVEL);
  await g.page.locator('#stage').getByRole('button', { name: 'Try again' }).click();
  await drawn(g);
  await expect(g.page.locator('#place')).toHaveText('Old Town');
  forgive(g);
});

test('every paintball level is in the build, known to the game, and served compressed', async ({ visit }) => {
  const g = await visit();
  const dist = new URL('../dist/', import.meta.url);
  const built = readdirSync(new URL('assets/', dist));
  const chunks: Record<string, string[]> = JSON.parse(
    readFileSync(new URL('index.html', dist), 'utf8').match(/id="chunks">(.*?)<\/script>/s)![1],
  );
  const game = chunks['games/paintball/client.ts']
    .filter(f => f.endsWith('.js'))
    .map(f => readFileSync(new URL(f, dist), 'utf8'))
    .join('\n');
  for (const f of FILES) {
    const file = built.filter(b => b.startsWith(f + '-') && b.endsWith('.json'));
    expect(file, f).toHaveLength(1);
    expect(game).toContain(file[0]);
    const r = await g.page.request.get(`/assets/${file[0]}`, { headers: { 'accept-encoding': 'br' } });
    expect([r.status(), r.headers()['content-encoding'], r.headers()['cache-control']]).toEqual([
      200,
      'br',
      'public, max-age=31536000, immutable',
    ]);
    expect(await r.json()).toEqual(
      JSON.parse(readFileSync(new URL(`../games/paintball/levels/${f}.json`, import.meta.url), 'utf8')),
    );
  }
});
