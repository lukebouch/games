import {
  colors,
  create,
  endMatch,
  expect,
  hold,
  join,
  pick,
  screen,
  settings,
  start,
  test,
  told,
  until,
} from './kit.ts';
import { GAMES } from './games.ts';

for (const game of GAMES)
  test('TV coverage of ' + game.name, async ({ visit }) => {
    const tv = await visit('TV', { viewport: { width: 960, height: 540 } });
    const host = await visit('Host');
    await tv.page.goto('/tv');
    const tiles = tv.page.locator('#paircode i');
    await expect(tiles.first()).not.toHaveText(' ');
    const code = await create(host);
    await host.page.locator('#cast').click();
    await host.page.locator('#tvcode').fill((await tiles.allTextContents()).join(''));
    await host.page.locator('#castform .go').click();
    await expect(screen(tv)).toHaveAttribute('data-screen', 'lobby');
    await pick(host, game.name);
    if (game.id === 'boom-party') {
      await settings(host);
      await host.page.getByLabel(/^Robots(?! are)/).selectOption('0');
    }
    if (game.id === 'moon-market') {
      // Neither player bids. Nothing on the stalls changes until the auction ends.
      await join(await visit('Sandy'), code);
      await settings(host);
      await host.page.getByLabel(/^Fill with robots/).selectOption('2');
      await host.page.getByLabel(/^Time to bid/).selectOption('25');
    }
    await start(host);
    if (game.small) await host.page.setViewportSize(game.small);
    const rail = tv.page.locator('#broadcast');
    await expect(rail).toHaveAttribute('data-show', game.id);
    if (game.id === 'doodle-dash') {
      await told(tv, () => tv.last?.view.phase === 'choose', 'TV reached word choice');
      expect(tv.last!.own.choices).toBeNull();
      await host.page.locator('.dd-choice-btn').first().click();
    }
    await expect(rail.locator('header small')).toHaveText('Live', { timeout: 60000 });
    if (game.id === 'moon-market') {
      await expect(rail.locator('h3')).toHaveText('Auction 1 of 7');
      expect(tv.last?.view.phase).toBe('bid');
    }
    await told(tv, () => tv.last?.view.phase === game.play, 'TV reached active play', 60000);
    await expect(rail.locator('strong').first()).toBeVisible();
    await expect(host.page.locator('#broadcast')).toHaveCount(0);
    if (process.env.TV_SHOTS) await tv.page.screenshot({ path: test.info().outputPath(game.id + '.png') });
    expect(tv.inputs).toHaveLength(0);
    if (game.id === 'paintball' || game.id === 'splashdown') {
      await expect(rail.locator('svg[aria-label="Positions from above"]')).toBeVisible();
      await tv.page.keyboard.press('ArrowRight');
      await expect(rail.locator('h3')).toContainText('Player cam');
      await tv.page.keyboard.press('Space');
      await expect(rail.locator('h3')).toContainText('Field view');
      await tv.page.keyboard.press('Space');
      expect(tv.inputs).toHaveLength(0);
    }
    if (game.id === 'moving-day') {
      await expect(rail.locator('h3')).toHaveText(/\$[\d,]+ · [★☆]{5}/);
      await expect(rail).toContainText(/\d+\/\d+ packed/);
      await expect(rail).toContainText(/House −?\$/);
      await expect(rail).toContainText(/(cat|dog|goose) (loose|saved|lost)/);
      await expect(tv.page.locator('.md-clip')).toBeHidden();
      await expect(host.page.locator('.md-clip')).toBeVisible();
      const lot = await tv.page.locator('.md-street').boundingBox();
      expect(lot!.x + lot!.width).toBeLessThanOrEqual((await rail.boundingBox())!.x);
    }
    if (game.id === 'night-shift') {
      await expect(rail.locator('h3')).toContainText('Guard view');
      await expect(rail.locator('svg, canvas')).toHaveCount(0);
    }
    if (game.id === 'doodle-dash') {
      await expect(rail.locator('header')).toContainText(game.name);
      await expect(rail.locator('h3')).toHaveText('Host is drawing');
      await expect(rail.locator('.subject strong')).toHaveText('Host');
      await expect(rail.locator('.subject small')).toHaveText(/\d+ points?/);
      expect(tv.last!.own.word).toBeNull();
    }
    if (game.id === 'boom-party') {
      // A manual reload goes to the pairing screen. A dropped socket resumes this match.
      const socket = tv.sock;
      await tv.page.evaluate(() => (window as any).dropAll());
      await told(tv, () => tv.sock !== socket, 'TV reconnected');
      const views = tv.views;
      await told(tv, () => tv.views > views, 'TV received a fresh view');
      await expect(rail.locator('strong').first()).toHaveText('Host');
      await told(host, () => host.last!.view.phase === 'play', 'under way');
      await until(
        host,
        s => s.view.phase === 'over',
        () => hold(host, ['Space'], 100),
        20,
      );
      const film = rail.locator('.finish canvas');
      await expect(film).toBeVisible();
      expect(await colors(film)).toBeGreaterThan(5);
      await told(host, () => host.room!.phase === 'ended', 'a result');
      await host.page.locator('#rematch').click();
      await expect(rail.locator('header small')).toHaveText('Lineup');
      await expect(film).toHaveCount(0);
    }
    await endMatch(host);
    await expect(rail).toHaveCount(0);
  });
