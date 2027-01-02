import { create, expect, hold, join, pick, settings, start, test, told, watch, type Guest } from './kit.ts';
import type { View } from '../games/boom-party/rules.ts';

test('two teammates share a Boom Party win, including in the seats watching', async ({ visit }) => {
  const people = await Promise.all(
    ['June', 'Will', 'Amy', 'Tom'].map(name => visit(name, { viewport: { width: 800, height: 480 } })),
  );
  const [host, ...guests] = people;
  const fan = await visit('Fan');
  const code = await create(host);
  for (const g of guests) await join(g, code);
  await watch(fan, code);
  await pick(host, 'Boom Party');
  await settings(host);
  const rules = host.page.locator('#rules');
  await rules.getByLabel(/^Sides/).selectOption('1');
  await rules.getByLabel(/^Bomb fuse/).selectOption('2');
  const all = [...people, fan];
  await start(host, all);
  const view = (g: Guest): View => g.last!.view;
  const side = (g: Guest) => view(g).players.find(p => p.id === g.id)!.team!;
  for (const p of people) {
    await expect(p.page.locator('#hint')).toContainText('Team ' + side(p));
    await expect(p.page.locator('#title')).toContainText('Sun 2 · Moon 2');
  }
  expect(view(fan).players.map(p => p.team)).toEqual(view(host).players.map(p => p.team));
  await told(host, () => view(host).phase === 'play', 'the first round started');
  const moon = people.filter(p => side(p) === 'Moon');
  expect(moon).toHaveLength(2);
  // A tank starts in its own pocket. Stay put on a bomb each, well clear of the other tanks.
  await Promise.all(moon.map(g => hold(g, ['Space'], 180)));
  await told(fan, () => view(fan).winningTeam === 'Sun', 'both tanks on the last side won');
  expect(view(fan).players.filter(p => p.lives)).toHaveLength(2);
  for (const g of all) await expect(g.page.locator('#champ')).toHaveText('Team Sun wins!');
});
