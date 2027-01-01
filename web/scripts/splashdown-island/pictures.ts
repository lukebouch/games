// node scripts/splashdown-island/pictures.ts [island|cinder|parrot]
// The 21:9 settings pictures, as the game sees each island from the air. Run after rebuilding the islands.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAPS } from '../../games/splashdown/maps.ts';
import type { View } from '../../games/splashdown/picture.ts';
import { folder, onPage, web } from '../browser.ts';

const views: Record<(typeof MAPS)[number]['file'], View> = {
  island: { from: [380, 222, 388], to: [103, 5, 98], fov: 37 },
  cinder: { from: [247, 216, -25], to: [-4, 37, -22], fov: 38 },
  parrot: { from: [-357, 189, 49], to: [-68, 2, -43], fov: 36 },
};

const out = folder(join(web, 'games/splashdown/pictures'));
const only = process.argv.slice(2);
await onPage(
  {
    name: 'splashdown-settings',
    files: ['games/splashdown/picture.ts'],
    ready: 'drawView',
    strict: true,
    size: [1008, 432],
  },
  async page => {
    for (const [map, { file }] of MAPS.entries()) {
      if (only.length && !only.includes(file)) continue;
      await page.evaluate(`window.drawView(${JSON.stringify({ ...views[file], map, lighting: 'High' })})`);
      const png = (await page.locator('canvas:visible').screenshot({ timeout: 120_000 })).toString('base64');
      const picture = await page.evaluate(async png => {
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + png)).blob());
        const c = document.createElement('canvas');
        c.width = image.width;
        c.height = image.height;
        c.getContext('2d')!.drawImage(image, 0, 0);
        return c.toDataURL('image/webp', 0.69).split(',')[1];
      }, png);
      writeFileSync(join(out, file + '.webp'), Buffer.from(picture, 'base64'));
      console.log(file, Math.round((picture.length * 0.75) / 1024), 'KiB');
    }
  },
);
