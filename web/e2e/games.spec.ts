import { GAMES, type Row } from './games.ts';
import {
  colors,
  create,
  drawn,
  endMatch,
  expect,
  join,
  pick,
  screen,
  start,
  test,
  told,
  until,
  watch,
  type Guest,
} from './kit.ts';

type How = 'keys' | 'touch' | 'pad';
/** `again` is the same match carrying on, so whatever gets a player ready is done already. */
async function play(row: Row, g: Guest, how: How, again = false) {
  const was = {};
  const act = row[how]!;
  if (!again) await row.ready?.(g, how);
  await told(g, () => g.last?.view.phase === row.play, `the match got to ${row.play}`, (row.wait ?? 8) * 1000 + 20_000);
  await until(
    g,
    (s, id) => row.heard(s, id, was),
    () => act(g, g.last!),
  );
}
const roomFor = async (row: Row, visit: (name?: string, o?: object) => Promise<Guest>, o: object = {}) => {
  const host = await visit('Host', o);
  const all = [host];
  const code = await create(host);
  while (all.length < (row.needs ?? 1)) {
    const g = await visit('Guest' + all.length);
    all.push(g);
    await join(g, code);
  }
  await told(host, () => host.room!.players.length === all.length, 'everyone is here');
  await pick(host, row.name);
  return all;
};

for (const row of GAMES)
  test.describe(row.name, () => {
    test('can be learned, played, watched, reloaded, ended and played again', async ({ visit }) => {
      const all = await roomFor(row, visit, { viewport: row.small });
      const [host] = all;
      for (const g of all) await expect(g.page.locator('#howto')).toContainText(`How to play ${row.name}`);
      const picture = host.page.locator('#howto canvas').first();
      await picture.scrollIntoViewIfNeeded();
      await expect.poll(() => colors(picture), { message: 'the tutorial has pictures' }).toBeGreaterThan(5);
      const fan = await visit('Fan', { viewport: row.small });
      await watch(fan, host.code);
      await start(host, [...all, fan]);
      expect(await host.page.locator('body').getAttribute('data-game')).toBe(row.id);
      for (const g of [host, fan]) await drawn(g);
      // It fills the window, with everything else over it.
      for (const g of [host, fan])
        expect(await g.page.locator('#stage').boundingBox()).toEqual({ x: 0, y: 0, ...g.page.viewportSize()! });
      await play(row, host, 'keys');
      await drawn(host);

      // Someone watching sees what everyone does, and has no say in it.
      await expect(screen(fan)).toHaveAttribute('data-watching', '');
      expect(fan.inputs).toEqual([]);
      expect(Object.keys(fan.last!.view).sort()).toEqual(expect.arrayContaining(['phase']));
      await fan.page.keyboard.press('KeyW');
      await fan.page.keyboard.press('Space');
      const n = fan.views;
      await told(fan, () => fan.views > n + 5, 'still being shown');
      expect(fan.inputs).toEqual([]);

      // A dropped connection carries on with the same screen, and what is done afterwards counts.
      await host.page.evaluate(() => {
        (window as any).shown = document.querySelector('#stage')!.firstElementChild;
      });
      const sock = host.sock;
      await host.page.evaluate(() => (window as any).dropAll());
      await told(host, () => host.sock !== sock, 'trying again');
      host.last = null;
      await told(host, () => host.last, 'back');
      expect(
        await host.page.evaluate(() => document.querySelector('#stage')!.firstElementChild === (window as any).shown),
        'the game is not opened afresh',
      ).toBe(true);
      await play(row, host, 'keys', true);

      // A reload comes back to the same seat and goes on with it.
      const id = host.id;
      const was = host.room!.matches;
      await host.page.reload();
      host.sock = host.room = host.last = null;
      host.id = 0;
      host.inputs.length = 0;
      await expect(host.page.locator('#room')).toHaveValue(host.code);
      await expect(host.page.locator('#name')).toHaveValue('Host');
      await host.page.locator('#enter').click();
      await told(host, () => host.last, 'shown the match again');
      expect([host.id, host.room!.host, host.room!.matches, host.room!.phase, host.room!.players.length]).toEqual([
        id,
        id,
        was,
        'match',
        all.length,
      ]);
      await drawn(host);

      await endMatch(host);
      for (const g of all) await expect(screen(g)).toHaveAttribute('data-screen', 'lobby');
      await expect(host.page.locator('#stage')).toBeEmpty();
      await start(host, [...all, fan]);
      expect(host.room!.matches).toBe(was + 1);
      for (const g of [host, fan]) await drawn(g);
      await endMatch(host);
    });
    if (row.touch)
      test('can be played by touch', async ({ visit }) => {
        const [host, ...rest] = await roomFor(row, visit, {
          hasTouch: true,
          isMobile: true,
          viewport: row.small ?? { width: 1000, height: 700 },
        });
        await start(host, [host, ...rest]);
        await drawn(host);
        await play(row, host, 'touch');
      });
    if (row.pad)
      test('can be played with a controller', async ({ visit }) => {
        const [host] = await roomFor(row, visit, { pad: true, viewport: row.small });
        await start(host);
        await drawn(host);
        await play(row, host, 'pad');
      });
  });
