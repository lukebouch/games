import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
const w = worldOf(9) as any, [x, z, r] = process.argv.slice(2).map(Number);
for (const b of w.boxes) if ((b.x0 + b.x1) / 2 > x - r && (b.x0 + b.x1) / 2 < x + r && (b.z0 + b.z1) / 2 > z - r && (b.z0 + b.z1) / 2 < z + r && b.y1 > 0.5 && (b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0) > 0.05) console.log(' ', [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1].map(v => v.toFixed(2)).join(' '), b.c, b.deco ? 'deco' : 'SOLID', b.off ? 'off' : '');
