import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const W = await import(`${P}/world.ts`);
const w = buildLevel(JSON.parse(readFileSync(process.argv[2] ?? '/tmp/gold-rush-gulch/yardB.json', 'utf8')));
// piece coords of the mill at (-14, 64) turn 2
for (let pz = 6.5; pz <= 16; pz += 1) { let s = `z ${pz.toFixed(1)}: `; for (let px = -12.5; px <= 12.5; px += 1) { const x = -14 - px, z = 64 - pz, q = w.water.find((q: any) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1); s += q ? 'w' : W.groundAt(w, x, z) > -3.9 ? '#' : '.'; } console.log(s); }
const x = -19.5, z = 52.2, q = w.water.filter((q: any) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
console.log('water at wheel', q, 'ground', W.groundAt(w, x, z), 'all water y', [...new Set(w.water.map((q: any) => q.y))]);
