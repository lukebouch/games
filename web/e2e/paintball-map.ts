import { canPlay, MAP_NAMES, TEAM_BATTLE } from '../games/paintball/rules.ts';
import { expect, hit, type Guest } from './kit.ts';

/** Steps the settings' pictures of the maps round to this one, the shorter way. */
export async function chooseMap(g: Guest, name: string) {
  const all = ['Surprise me', ...MAP_NAMES.filter((_, i) => canPlay(i, TEAM_BATTLE))];
  const shown = g.page.locator('#showcase h3');
  const from = all.indexOf((await shown.textContent())!);
  const to = all.indexOf(name);
  expect(from).toBeGreaterThanOrEqual(0);
  expect(to).toBeGreaterThanOrEqual(0);
  const ahead = (to - from + all.length) % all.length;
  const arrow = g.page.getByRole('button', { name: ahead <= all.length / 2 ? 'Next map' : 'Previous map' });
  for (let i = from; i !== to; i = (i + (ahead <= all.length / 2 ? 1 : -1) + all.length) % all.length)
    await hit(g, arrow);
  await expect(shown).toHaveText(name);
}
