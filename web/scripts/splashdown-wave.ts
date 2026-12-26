// node scripts/splashdown-wave.ts <folder> <shots.json>
// Pictures of Splashdown's great wave from anywhere, at any second of it, without playing a match to get there.
// shots.json has { "from": 0 to 15, "size": 1, "lighting": "Auto", "shots": { "name": { "at": 45, "from": [x, y, z],
// "to": [x, y, z], "fov": 74 } } }, taken in the order of their seconds. SIZE is how big the pictures are, and COST=1
// says what each took to draw.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Shot } from '../games/splashdown/wave/pictures.ts';
import { folder, onPage, shoot, sizeOf, type Look } from './browser.ts';

const [dir, file] = process.argv.slice(2);
if (!dir || !file) {
  console.error('Say which folder to draw into, and which shots to take.');
  process.exit(1);
}
const out = folder(dir);
type Plan = { from?: number; size?: number; lighting?: string; shots: Record<string, Shot> };
const { from = 8, size = 1, lighting = 'Auto', shots } = JSON.parse(readFileSync(file, 'utf8')) as Plan;

const look: Look = {
  name: 'splashdown-wave',
  files: ['games/splashdown/wave/pictures.ts'],
  ready: 'wave',
  size: sizeOf(process.env.SIZE ?? '1280x800'),
  flags: ['--enable-unsafe-webgpu'],
  hears: message => ['error', 'warning'].includes(message.type()),
};
await onPage(look, async page => {
  await page.evaluate(`wave.open(${from}, ${size}, ${JSON.stringify(lighting)})`);
  for (const [name, shot] of Object.entries(shots).sort((a, b) => a[1].at - b[1].at)) {
    await page.evaluate(`wave.shoot(${JSON.stringify(shot)})`);
    const cost = process.env.COST ? JSON.stringify(await page.evaluate('wave.cost()')) : '';
    await shoot(page, join(out, `${name}.png`), cost);
  }
});
