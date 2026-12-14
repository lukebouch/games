import { MAPS, worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildLevel } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/level.ts';
import { buildNav, nodeAt, path } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2);
for (const a of args.length ? args : ['0', '2', '7', '9']) {
  const w = /^\d+$/.test(a) ? worldOf(+a) : buildLevel(JSON.parse(readFileSync(a, 'utf8'))), n = buildNav(w);
  const len = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) => { const p = path(n, nodeAt(n, from.x, from.y, from.z), nodeAt(n, to.x, to.y, to.z)); if (!p) return NaN; let d = 0, q = from; for (const t of p) { d += Math.hypot(t.x - q.x, t.y - q.y, t.z - q.z); q = t; } return d; };
  const mean = (l: number[]) => l.reduce((s, v) => s + v, 0) / l.length;
  const red = w.spawns.filter(s => s.side === 0), st = [0, 1].map(s => w.stands.find(q => q.side === s)!);
  console.log(`${w.name} ${w.w}x${w.d}: spawn to hill ${mean(red.map(s => len(s, w.zone))).toFixed(0)} m; spawn to own stand ${mean(red.map(s => len(s, st[0]))).toFixed(0)} m; spawn to the other side's stand ${mean(red.map(s => len(s, st[1]))).toFixed(0)} m; stand to stand ${len(st[1], st[0]).toFixed(0)} m; own stand to the hill ${len(st[0], w.zone).toFixed(0)} m; straight line stand to stand ${Math.hypot(st[0].x - st[1].x, st[0].z - st[1].z).toFixed(0)} m`);
}
