import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
for (const f of process.argv.slice(2)) {
  const w = buildLevel(JSON.parse(readFileSync(f, 'utf8'))), nav = N.buildNav(w);
  const q = N.nodeAt(nav, w.zone.x, w.zone.y, w.zone.z);
  console.log(f, 'zone', w.zone, 'node', nav.x[q], nav.y[q], nav.z[q], 'cell', nav.cell);
  for (let dz = -1.5; dz <= 1.5; dz += nav.cell) { let s = ''; for (let dx = -1.5; dx <= 1.5; dx += nav.cell) { const [a, b] = N.columnAt(nav, dx, dz); let c = '.'; for (let i = a; i < b; i++) if (Math.abs(nav.y[i] - w.zone.y) < 1) c = '#'; s += c; } console.log(s); }
}
