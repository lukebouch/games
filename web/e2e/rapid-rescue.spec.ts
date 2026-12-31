import type { View } from '../games/rapid-rescue/rules.ts';
import { create, expect, join, pick, start, test, told, type Guest } from './kit.ts';

const view = (g: Guest) => g.last?.view as View | undefined;
const rower = (g: Guest, id: number) => view(g)?.players.find(p => p.id === id);

test('Rapid Rescue maps paddles to the screen even when a phone turns during a run', async ({ visit }) => {
  const portrait = { width: 320, height: 568 };
  const phone = await visit('Cedar', { viewport: portrait, hasTouch: true, isMobile: true });
  const crew = await visit('Moss');
  const code = await create(phone);
  await join(crew, code);
  await pick(phone, 'Rapid Rescue');
  await start(phone, [phone, crew]);
  const { page, id } = phone;
  await expect(page.locator('.rr-score')).toBeVisible();
  await expect(page.locator('.rr-track i')).toHaveCount(16);
  // Observe the second player's screen so we know the server applied both directions.
  await page.keyboard.down('ArrowRight');
  await told(crew, () => rower(crew, id)?.dx === 1, 'right steers across the river in portrait');
  await page.setViewportSize({ width: portrait.height, height: portrait.width });
  await told(
    crew,
    () => rower(crew, id)?.dy === 1 && rower(crew, id)?.dx === 0,
    'right paddles downstream in landscape',
  );
  await page.keyboard.up('ArrowRight');
  await told(crew, () => rower(crew, id)?.dy === 0, 'the paddler rests');
  // After keyboard play, the first touch brings the thumb controls back.
  await page.locator('.rr-field canvas').tap();
  await page.locator('.kit-press').tap();
  await told(crew, () => rower(crew, id)?.casts === 1, 'the touch button throws one ring');
  await crew.page.mouse.click(320, 270);
  await told(phone, () => rower(phone, crew.id)?.casts === 1, 'the other paddler can still throw');
  expect(view(phone)?.seed).toBe(view(crew)?.seed);
  expect(view(phone)?.raft.d).toBeGreaterThan(0);
});
