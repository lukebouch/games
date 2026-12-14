// Solid boxes in a rectangle: node boxes.ts LEVEL x0,z0,x1,z1 [y0,y1] [--all]
import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const [file, rect, ys] = process.argv.slice(2).filter(a => !a.startsWith('--')), all = process.argv.includes('--all');
const [x0, z0, x1, z1] = rect.split(',').map(Number), [y0, y1] = (ys ?? '-9,99').split(',').map(Number);
const w = buildLevel(JSON.parse(readFileSync(file, 'utf8')));
for (const b of w.boxes) if ((all || !b.deco) && b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1 && b.y1 > y0 && b.y0 < y1)
  console.log(`${b.deco ? 'deco ' : b.off ? 'off  ' : 'box  '} x ${b.x0.toFixed(2)}..${b.x1.toFixed(2)}  z ${b.z0.toFixed(2)}..${b.z1.toFixed(2)}  y ${b.y0.toFixed(2)}..${b.y1.toFixed(2)}  ${b.c}`);
