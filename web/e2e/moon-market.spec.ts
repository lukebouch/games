import { create, expect, join, pick, settings, start, test, told, watch } from './kit.ts';
import type { Shopper } from '../games/moon-market/rules.ts';

test('Moon Market keeps revised bids private, then shows why two equal offers lost to a cheaper one', async ({
  visit,
}) => {
  const ann = await visit('Ann', { isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
  const ben = await visit('Ben');
  const cal = await visit('Cal');
  const tv = await visit('Fan');
  const code = await create(ann);
  await join(ben, code);
  await join(cal, code);
  await pick(ann, 'Moon Market');
  await settings(ann);
  await ann.page
    .locator('#settings')
    .getByLabel(/^Fill with robots/)
    .selectOption('2');
  await ann.page
    .locator('#settings')
    .getByLabel(/^Time to bid/)
    .selectOption('25');
  await watch(tv, code);
  await start(ann, [ann, ben, cal, tv]);

  const button = ann.page.locator('#mm-lock');
  await expect(button).toBeInViewport({ ratio: 1 });
  await ann.page.getByRole('button', { name: /^Grapes,/ }).tap();
  await button.tap();
  await expect(ann.page.locator('.mm-tip')).toContainText('Grapes for 3 coins');
  await ann.page.getByRole('button', { name: /^Pear,/ }).tap();
  await ann.page.getByRole('button', { name: 'Bid one more' }).tap();
  await expect(button).toHaveText('Change bid');
  await button.tap();
  await expect(ann.page.locator('.mm-tip')).toContainText('Pear for 4 coins');
  for (const g of [ben, tv]) {
    await told(g, () => g.last?.view.players[0].locked, 'a sealed bid');
    const p = g.last!.view.players[0];
    expect(p).toMatchObject({ coins: 9, sale: null, score: 0 });
    expect(p).not.toHaveProperty('bid');
    expect(g.last!.own?.bid ?? null).toBeNull();
    await expect(g.page.locator('.mm-tip')).not.toContainText('Pear');
  }
  await expect(tv.page.locator('.mm-stage button')).toHaveCount(0);
  for (const player of [ben, cal]) {
    await player.page.keyboard.press('Digit2');
    await player.page.keyboard.press(player === ben ? 'ArrowUp' : 'ArrowDown');
    await player.page.keyboard.press('Space');
  }
  await told(tv, () => tv.last?.view.phase === 'sold', 'the offers are public');
  const { players, stars } = tv.last!.view;
  expect(players.map((p: Shopper) => [p.sale?.result, p.coins, p.score])).toEqual([
    ['tie', 9, 0],
    ['tie', 9, 0],
    ['win', 7, stars[1]],
  ]);
  await expect(ann.page.locator('.mm-news')).toHaveText('Matching bids cancel');
  await expect(tv.page.locator('.mm-stall').nth(1)).toContainText('Cal');
  await expect(tv.page.locator('.mm-offer[data-result=tie]')).toHaveCount(2);
  await expect(tv.page.locator('.mm-offer[data-result=win]')).toContainText('+' + stars[1]);
  expect(tv.inputs).toEqual([]);
  await told(ann, () => ann.last?.view.round === 2, 'the following auction');
  expect(ann.last!.own.bid).toBeNull();
  await expect(button).toHaveText('Place bid');
});
