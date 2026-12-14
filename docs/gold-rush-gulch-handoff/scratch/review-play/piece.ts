// The solid boxes one piece makes: node piece.ts '{"piece":"wagon","x":0,"z":0}'
import { buildLevel } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/level.ts';
const p = JSON.parse(process.argv[2]);
const w = buildLevel({ name: 't', w: 40, d: 40, pieces: [p] } as any) as any;
let x0 = 9, x1 = -9, y1 = 0, z0 = 9, z1 = -9, n = 0;
for (const b of w.boxes) if (!b.deco) { n++; x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1); z0 = Math.min(z0, b.z0); z1 = Math.max(z1, b.z1); y1 = Math.max(y1, b.y1); console.log(' ', [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1].map(v => v.toFixed(2)).join(' '), b.see ? 'see' : '', b.off ? 'off' : ''); }
console.log(p.piece, 'solid boxes', n, 'of', w.boxes.length, 'x', x0.toFixed(2), x1.toFixed(2), 'z', z0.toFixed(2), z1.toFixed(2), 'top', y1.toFixed(2));
