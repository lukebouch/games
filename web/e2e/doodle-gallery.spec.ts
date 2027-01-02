import { readFile } from 'node:fs/promises';
import { create, expect, join, pick, settings, start, test, told, watch, type Guest } from './kit.ts';

async function turn(artist: Guest, guesser: Guest, draw: boolean) {
  await told(artist, g => g.last?.view.phase === 'choose' && g.last.view.drawer === g.id, 'choosing a word');
  await artist.page.locator('.dd-choice-btn').first().click();
  await told(artist, g => g.last?.own.word && g.last.view.phase === 'play', 'the drawer knows the word');
  const word = artist.last!.own.word as string;
  if (draw) {
    await artist.page.locator('.dd-canvas').click();
    await told(guesser, g => g.last?.view.phase === 'play' && g.last.view.draw.length, 'saw the mark');
  }
  const input = guesser.page.locator('.dd-input');
  await input.fill(word);
  await input.press('Enter');
  await told(guesser, g => g.last?.view.phase === 'reveal', 'saw the answer');
  return word;
}

test('the gallery only contains pictures revealed here, and goes away on rematch', async ({ visit }) => {
  const a = await visit('Jo');
  const b = await visit('Lee');
  await join(b, await create(a));
  await pick(a, 'Doodle Dash');
  await settings(a);
  const rules = a.page.locator('#settings');
  await rules.getByLabel('Robots').selectOption('0');
  await rules.getByLabel('Rounds').selectOption('2');
  await start(a, [a, b]);
  const first = await turn(a, b, true);
  await turn(b, a, false);
  await expect(a.page.locator('#endaction, .dd-gallery')).toHaveCount(0);
  const late = await visit('Sam', { hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } });
  await watch(late, a.code);
  const third = await turn(a, b, true);
  const last = await turn(b, a, true);
  await told(a, g => g.room?.phase === 'ended', 'played all turns');
  await a.page.getByRole('button', { name: 'View drawings' }).click();
  const gallery = a.page.getByRole('dialog', { name: 'Match drawings' });
  await expect(gallery.locator('.dd-prints b')).toHaveText([first, third, last]);
  await expect(gallery.locator('.dd-prints small')).toHaveText(['Jo · Round 1', 'Jo · Round 2', 'Lee · Round 2']);
  const firstCard = gallery.locator('.dd-prints button').first();
  await firstCard.click();
  await expect(gallery.locator('h3')).toHaveText(first);
  await expect.poll(() => gallery.locator('.dd-sheet img').evaluate((e: HTMLImageElement) => e.naturalWidth)).toBe(800);
  await gallery.getByRole('button', { name: 'Next' }).click();
  await expect(gallery.locator('h3')).toHaveText(third);
  await a.page.keyboard.press('ArrowLeft');
  await expect(gallery.locator('.dd-count')).toHaveText('1 of 3');
  await a.page.keyboard.press('ArrowLeft');
  await expect(gallery.locator('h3')).toHaveText(last);
  const download = a.page.waitForEvent('download');
  await gallery.getByRole('button', { name: 'Save PNG' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(`doodle-dash-3-${last.replaceAll(' ', '-')}.png`);
  const bytes = await readFile(await file.path());
  expect(bytes.toString('ascii', 1, 4)).toBe('PNG');
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([800, 600]);
  await a.page.keyboard.press('Escape');
  await expect(gallery.locator('.dd-prints button').last()).toBeFocused();
  await a.page.keyboard.press('Escape');
  await expect(gallery).toHaveCount(0);

  await late.page.locator('#endaction').tap();
  await expect(late.page.locator('.dd-prints b')).toHaveText([third, last]);
  const cards = late.page.locator('.dd-prints button');
  await expect.poll(() => cards.evaluateAll(all => all.every(b => b.scrollHeight <= b.clientHeight + 1))).toBe(true);
  await cards.first().tap();
  await late.page.locator('.dd-pages').getByText('Next').tap();
  await expect(late.page.locator('.dd-caption h3')).toHaveText(last);
  await a.page.locator('#rematch').click();
  await expect(late.page.locator('.dd-gallery, #endaction')).toHaveCount(0);
  await expect(a.page.locator('#endaction')).toHaveCount(0);
});
