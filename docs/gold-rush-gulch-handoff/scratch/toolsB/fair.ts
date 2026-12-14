import { readFileSync } from 'node:fs';
const P = '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball';
const { buildLevel } = await import(`${P}/level.ts`);
const N = await import(`${P}/nav.ts`);
for (const f of process.argv.slice(2)) {
  const w = buildLevel(JSON.parse(readFileSync(f, 'utf8'))), nav = N.buildNav(w);
  const at = (p: any) => N.nodeAt(nav, p.x, p.y, p.z);
  const len = (from: any, to: any) => { const p = N.path(nav, at(from), at(to)); if (!p) return NaN; let d = 0, q = from; for (const t of p) { d += Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z); q = t; } return d; };
  for (const [name, to] of [['z-1', { x: 0, y: 0, z: -1 }], ['z+1', { x: 0, y: 0, z: 1 }], ['x-1', { x: -1, y: 0, z: 0 }], ['x+1', { x: 1, y: 0, z: 0 }]] as const)
    console.log(f.split('/').pop(), name, [0, 1].map(side => w.spawns.filter((q: any) => q.side === side).map((q: any) => len(q, to).toFixed(2)).join(' ')).join('  |  '));
}
