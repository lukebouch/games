// Lamps near either rock that have no twin at the mirrored place.
import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const w = buildLevel(JSON.parse(readFileSync(process.argv[2], 'utf8')));
const near = (l: any) => Math.abs(Math.abs(l.x) - 14) < 18 && Math.abs(Math.abs(l.z) - 60) < 16 && l.x * l.z < 0;
const twin = (l: any) => w.lamps.some((m: any) => Math.hypot(m.x + l.x, m.z + l.z, m.y - l.y) < 0.01 && m.i === l.i && !!m.night === !!l.night);
const lone = w.lamps.filter((l: any) => near(l) && !twin(l));
console.log(`${w.lamps.filter(near).length} lamps round the two rocks, ${lone.length} without a twin:`);
for (const l of lone) console.log(`  ${l.x.toFixed(1)}, ${l.y.toFixed(1)}, ${l.z.toFixed(1)}  strength ${l.i}${l.night ? ' (lantern)' : ''}`);
