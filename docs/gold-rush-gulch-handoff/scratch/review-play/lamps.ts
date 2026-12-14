import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import * as G from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/rules.ts';
import * as N from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/night.ts';
const w = worldOf(9) as any, L = w.lamps as any[];
console.log('lamp fields', Object.keys(L[0]).join(' '), '| night exports', Object.keys(N).join(' '), '| LAMP_NEAR', (G as any).LAMP_NEAR);
const lone = L.filter(a => !L.some(b => Math.hypot(a.x + b.x, a.z + b.z) < 0.6 && Math.abs(a.y - b.y) < 0.6));
console.log(`lamps ${L.length}; without a twin within 0.6 m: ${lone.length} (west ${lone.filter(l => l.x < 0).length}, east ${lone.filter(l => l.x > 0).length}); of those below ground ${lone.filter(l => l.y < -0.3).length}`);
// Standing places within LAMP_NEAR of a lamp (the game's "glows" distance), by side and level.
const n = buildNav(w), reach = flood(n, w.spawns.map((s: any) => nodeAt(n, s.x, s.y, s.z))), R = (G as any).LAMP_NEAR ?? 4.5;
const lit = { west: [0, 0, 0], east: [0, 0, 0] }, all = { west: [0, 0, 0], east: [0, 0, 0] };
for (let i = 0; i < n.x.length; i++) if (reach[i] && !n.off[i] && n.x[i] !== 0) {
  const k = n.x[i] < 0 ? 'west' : 'east', lv = n.y[i] < -1.3 ? 0 : n.y[i] > 1.3 ? 2 : 1; all[k][lv]++;
  if (L.some(l => Math.hypot(l.x - n.x[i], l.y - (n.y[i] + 1), l.z - n.z[i]) < R)) lit[k][lv]++;
}
for (const k of ['west', 'east'] as const) console.log(k, ['below ground', 'ground', 'high'].map((s, i) => `${s}: ${(lit[k][i] / 4).toFixed(0)} of ${(all[k][i] / 4).toFixed(0)} m2 within ${R} m of a lamp (${(lit[k][i] / all[k][i] * 100).toFixed(1)}%)`).join('; '));
import { regionOf } from './lib.ts';
{
  const by = new Map<string, [number, number]>();
  for (let i = 0; i < n.x.length; i++) if (reach[i] && !n.off[i] && n.y[i] > 1.3) {
    const k = regionOf(w, n.x[i] < 0 ? n.x[i] : -n.x[i], n.y[i], n.x[i] < 0 ? n.z[i] : -n.z[i]), r = by.get(k) ?? [0, 0];
    if (L.some(l => Math.hypot(l.x - n.x[i], l.y - (n.y[i] + 1), l.z - n.z[i]) < R)) r[n.x[i] < 0 ? 0 : 1] += 0.25; by.set(k, r);
  }
  console.log('lit high places by region (named as the west twin): west m2 / east m2'); for (const [k, r] of [...by].sort((a, b) => Math.abs(b[1][0] - b[1][1]) - Math.abs(a[1][0] - a[1][1])).slice(0, 8)) console.log(`  ${k.padEnd(30)} ${r[0].toFixed(0).padStart(5)} ${r[1].toFixed(0).padStart(5)}`);
  const lw = lone.filter(l => l.y > 1.5); console.log('untwinned lamps above 1.5 m:', lw.map(l => `(${l.x.toFixed(0)}, ${l.y.toFixed(1)}, ${l.z.toFixed(0)})`).join(' '));
}
