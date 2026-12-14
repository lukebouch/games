import { readFileSync, readdirSync } from 'node:fs';
const D = '/tmp/gold-rush-gulch/review-play/data/';
const z = (a: number, b: number) => (a - b) / Math.sqrt(a + b);
const p2 = (zv: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(zv)), d = 0.3989423 * Math.exp(-zv * zv / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return 2 * p; };
const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length, sd = (l: number[]) => { const m = mean(l); return Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / (l.length - 1)); };
for (const [title, re] of [['Gold Rush Gulch as built (red west)', /^g9-(normal-[ab]|more-\d+)\.json$/], ['team labels swapped (red east)', /^g9-swap-\d+\.json$/]] as const) {
  console.log(`\n${title}`);
  for (const mode of [0, 2]) {
    let r = 0, b = 0, n = 0; const diff: number[] = [], held = [0, 0]; let ticks = 0, name = '';
    for (const f of readdirSync(D).filter(f => re.test(f))) { const d = JSON.parse(readFileSync(D + f, 'utf8')); const m = d.modes[mode]; if (!m) continue; name = m.name; for (const g of m.matches) { n++; if (g.won === 0) r++; else if (g.won === 1) b++; diff.push(g.score[0] - g.score[1]); if (g.hill) { held[0] += g.hill.held[0]; held[1] += g.hill.held[1]; ticks += g.playTicks; } } }
    const zv = z(r, b);
    console.log(`  ${name}: n=${n}; red wins ${r}, blue ${b}, drawn ${n - r - b}: red ${(r / (r + b) * 100).toFixed(1)}% of decided (z ${zv.toFixed(2)}, two-sided p ${p2(zv).toFixed(3)}); mean margin red-blue ${mean(diff).toFixed(2)} +-${(1.96 * sd(diff) / Math.sqrt(n)).toFixed(2)}${ticks ? `; hill held red ${(held[0] / ticks * 100).toFixed(1)}%, blue ${(held[1] / ticks * 100).toFixed(1)}%` : ''}`);
  }
}
