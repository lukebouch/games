import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
const w = worldOf(9), n = buildNav(w), reach = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)));
// Around the trestle: every standing height, reached or not.
const by = new Map<string, number[]>();
for (let i = 0; i < n.x.length; i++) if (Math.abs(n.x[i]) <= 11 && Math.abs(n.z[i]) <= 6) { const k = `${n.y[i].toFixed(1)} ${reach[i] ? 'reached' : 'not reached'}${n.off[i] ? ' off' : ''}`; (by.get(k) ?? by.set(k, []).get(k)!).push(i); }
for (const [k, l] of [...by].sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))) console.log(k.padEnd(26), String(l.length).padStart(5), 'nodes; x', Math.min(...l.map(i => n.x[i])), '..', Math.max(...l.map(i => n.x[i])), 'z', Math.min(...l.map(i => n.z[i])), '..', Math.max(...l.map(i => n.z[i])));
console.log('boxes over the deck within 3 m of the middle, above 1.2 m:'); for (const b of w.boxes) if (!b.deco && b.x0 < 3 && b.x1 > -3 && b.z0 < 3 && b.z1 > -3 && b.y1 > 1.2 && b.y0 < 12) console.log(' ', [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1].map(v => v.toFixed(2)).join(' '), b.c, b.see ? 'see' : '', b.off ? 'off' : '');
console.log('zone', JSON.stringify(w.zone));
