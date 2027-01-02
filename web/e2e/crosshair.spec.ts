import { create, expect, pick, start, test } from './kit.ts';

for (const [game, cls] of [
  ['Paintball', 'pb'],
  ['Splashdown', 'sd'],
]) {
  test(game + ' shows and keeps a custom crosshair without moving the edges of the spread', async ({ visit }) => {
    const g = await visit('Lee');
    const { page } = g;
    await create(g);
    await pick(g, game);
    await start(g);
    const menu = page.locator('.' + cls + '-menu');
    await menu.getByRole('button', { name: 'Settings' }).click({ timeout: 60000 });
    const box = page.locator('#options');
    const color = box.getByRole('combobox', { name: 'Crosshair color' });
    const bold = box.getByRole('checkbox', { name: 'Bold crosshair' });
    const sample = box.locator('.aim-sample .aim-cross').first();
    const edges = () =>
      sample.evaluate(root => {
        const r = root.getBoundingClientRect();
        const x = r.x + r.width / 2,
          y = r.y + r.height / 2;
        const [a, b, c, d] = Array.from(root.querySelectorAll('s'), e => e.getBoundingClientRect());
        return [y - a.bottom, b.left - x, c.top - y, x - d.right];
      });
    await expect(color).toHaveValue('White');
    await expect(bold).not.toBeChecked();
    expect(await edges()).toEqual([2, 2, 2, 2]);
    await color.selectOption('Lime');
    await bold.check();
    await expect(sample.locator('s').first()).toHaveCSS('background-color', 'rgb(163, 255, 53)');
    await expect(sample.locator('s').first()).toHaveCSS('width', '8px');
    expect(await edges()).toEqual([2, 2, 2, 2]);
    await page.reload();
    await page.locator('#enter').click();
    await menu.locator('.go').first().click({ timeout: 60000 });
    const arm = page.locator('.' + cls + '-cross s').first();
    await expect(arm).toBeVisible();
    await expect(arm).toHaveCSS('background-color', 'rgb(163, 255, 53)');
    await expect(arm).toHaveCSS('width', '8px');
  });
}
