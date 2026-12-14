// Open, level ground round a point: how far to the nearest solid thing at body height, on a grid round it.
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { groundAt, overlaps } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
const w = worldOf(9);
const clear = (x: number, z: number) => { for (let r = 0.5; r <= 8; r += 0.5) if (overlaps(w, x - r, 0.1, z - r, x + r, 1.8, z + r) || [[-r, -r], [r, -r], [-r, r], [r, r]].some(([a, b]) => Math.abs(groundAt(w, x + a, z + b)) > 0.01)) return r - 0.5; return 8; };
for (const a of process.argv.slice(2)) { const [x0, x1, z0, z1] = a.split(',').map(Number); console.log(`clear radius, x ${x0}..${x1} (columns) by z ${z0}..${z1} (rows)`); for (let z = z0; z <= z1; z += 2) { let l = `${String(z).padStart(4)} `; for (let x = x0; x <= x1; x += 2) l += clear(x, z).toFixed(0).padStart(2); console.log(l); } }
