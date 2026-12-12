import { create, expect, pick, start, test, told } from './kit.ts';

test('Iron Tide fills the game area and fires from the helm', async ({ visit }) => {
  const g = await visit('Captain', { viewport: { width: 1120, height: 700 } });
  await create(g);
  await pick(g, 'Iron Tide');
  await start(g);
  const canvas = g.page.locator('#stage canvas').first();
  await expect(canvas).toBeVisible();
  expect(await canvas.evaluate(c => c.clientWidth / innerWidth)).toBeGreaterThan(0.96);
  await told(g, g => g.last?.view.phase === 'play', 'under way');
  await g.page.keyboard.down('Space');
  await told(g, g => g.last?.view.shots.some((s: { id: number }) => s.id === g.id), 'a volley from the player');
  await g.page.keyboard.up('Space');
});
