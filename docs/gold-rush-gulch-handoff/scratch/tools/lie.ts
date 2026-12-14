// Prints the land's height over a rectangle, a character a metre: node lie.ts LEVEL x0,z0,x1,z1
import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const { groundAt } = await import(`${P}/world.ts`);
const [file, rect] = process.argv.slice(2), [x0, z0, x1, z1] = rect.split(',').map(Number);
const w = buildLevel(JSON.parse(readFileSync(file, 'utf8')));
console.log('     ' + Array.from({ length: x1 - x0 }, (_, i) => (x0 + i) % 5 === 0 ? String(Math.abs(x0 + i) % 100).padStart(2, '0')[0] : ' ').join(''));
for (let z = z0; z < z1; z++) console.log(String(z).padStart(4) + ' ' + Array.from({ length: x1 - x0 }, (_, i) => { const h = groundAt(w, x0 + i + 0.5, z + 0.5); return h < -0.1 ? '~' : '0123456789'[Math.round(h * 2)] ?? '+'; }).join(''));
