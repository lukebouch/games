// node scripts/splashdown-models.ts, or node scripts/splashdown-models.ts loot smock cards for only those pictures
// Draws Splashdown's plane, parachutes, loot, smock and how to play with games/splashdown/models-page.ts, to look at
// after changing them. The pictures go in node_modules/.cache/splashdown. LOUD=1 passes on all that the page logs.
import { join } from 'node:path';
import { cache, folder, onPage, shoot, type Look } from './browser.ts';

const out = folder(cache);
const only = process.argv.slice(2);
const wanted = (name: string) => !only.length || only.includes(name);
/** How many cards there are of how to play, and what part of the window one fills. */
const CARDS = 6;
const CARD = { x: 0, y: 0, width: 1280, height: 720 };

const look: Look = {
  name: 'splashdown-models',
  files: ['games/splashdown/models-page.ts'],
  ready: 'models',
  size: [1280, 800],
  patience: 60_000,
  hears: message => !!process.env.LOUD || message.type() === 'error',
};
await onPage(look, async page => {
  if (wanted('counts')) console.log('Boxes:', await page.evaluate(() => window.models!.counts()));
  for (const name of (await page.evaluate(() => window.models!.names)).filter(wanted)) {
    await page.evaluate(name => window.models!.show(name), name);
    await shoot(page.locator('canvas'), join(out, `models-${name}.png`));
  }
  if (!wanted('cards')) return;
  for (let i = 0; i < CARDS; i++) {
    await page.evaluate(i => window.models!.card(i), i);
    const path = join(out, `models-card-${i + 1}.png`);
    await page.screenshot({ path, clip: CARD });
    console.log(path);
  }
});
