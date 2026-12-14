// Where each tumbleweed of a level is at a time: node weeds.ts LEVEL.json t...
import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const { hash } = await import(`${P}/land.ts`);
const w = buildLevel(JSON.parse(readFileSync(process.argv[2], 'utf8')));
for (const t of process.argv.slice(3).map(Number)) for (const b of w.boxes.filter((b: any) => b.emit === 'tumbleweed')) {
  const east = b.x1 - b.x0 > b.z1 - b.z0, l = east ? b.x1 - b.x0 : b.z1 - b.z0, seed = hash(Math.round(b.x0), Math.round(b.z0), 9);
  const lap = l + 20 + 30 * seed, d = (t * 2.2 + 0.7 * Math.sin(t * 0.8 + seed * 9) + seed * lap + 1) % lap;
  console.log(`t ${t}: run from ${b.x0},${b.z0} ${east ? 'east' : 'south'} l ${l}: ${d > l ? 'away' : `at ${(east ? b.x0 + d : (b.x0 + b.x1) / 2).toFixed(1)}, ${(east ? (b.z0 + b.z1) / 2 : b.z0 + d).toFixed(1)}`} (y ${b.y0})`);
}
