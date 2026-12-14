import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
for (const f of process.argv.slice(2)) {
  const w = buildLevel(JSON.parse(readFileSync(f, 'utf8')));
  const solid = w.boxes.filter((b: any) => !b.deco).map((b: any) => [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1].map(v => v.toFixed(4)).join(',') + (b.off ? 'o' : '') + (b.see ? 's' : '')).sort();
  const axles = new Set(w.boxes.map((b: any) => b.axle).filter(Boolean)).size;
  console.log(f.split('/').pop(), 'solid', solid.length, createHash('sha1').update(solid.join('|')).digest('hex').slice(0, 12), 'boxes', w.boxes.length, 'axles', axles, 'lamps', w.lamps.length, 'smoke', w.boxes.filter((b: any) => b.emit === 'smoke').length);
}
