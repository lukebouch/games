import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
const w = worldOf(9) as any, [x, z, r] = process.argv.slice(2).map(Number);
let x0 = 1e9, x1 = -1e9, y1 = 0, z0 = 1e9, z1 = -1e9, n = 0;
for (const b of w.boxes) if (!b.deco && (b.x0 + b.x1) / 2 > x - r && (b.x0 + b.x1) / 2 < x + r && (b.z0 + b.z1) / 2 > z - r && (b.z0 + b.z1) / 2 < z + r && b.y0 < 3 && b.y1 > 0.2) { n++; x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1); y1 = Math.max(y1, b.y1); console.log(' ', [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1].map(v => v.toFixed(2)).join(' '), b.see ? 'see' : '', b.off ? 'off' : ''); }
console.log('solid boxes', n, 'x', x0.toFixed(2), x1.toFixed(2), 'z', z0.toFixed(2), z1.toFixed(2), 'top', y1.toFixed(2));
