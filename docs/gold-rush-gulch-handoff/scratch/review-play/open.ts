// How open a map is, by the same measure for any map: on a 2 m grid, what share of the map each place sees, the longest lines, and from where each side's way out of its base is seen.
import { writeFileSync } from 'node:fs';
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { baseAt, inZone, lieAt, sees } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
const id = +(process.argv[2] ?? 9), STEP = +(process.argv[3] ?? 2), w = worldOf(id), n = buildNav(w), reach = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)));
const f = (v: number, d = 1) => v.toFixed(d), EYE = 1.65;
const whole = (v: number, k: number) => Math.abs(v / k - Math.round(v / k)) < 1e-6;
const T: number[] = []; for (let i = 0; i < n.x.length; i++) if (reach[i] && !n.off[i] && !n.low[i] && !baseAt(w, n.x[i], n.y[i], n.z[i]) && whole(n.x[i], STEP) && whole(n.z[i], STEP)) T.push(i);
const N = T.length, seesN = new Uint32Array(N), far60 = new Uint32Array(N);
const see = (a: number, b: number) => sees(w, n.x[a], n.y[a] + EYE, n.z[a], n.x[b], n.y[b] + 1.5, n.z[b]) || sees(w, n.x[a], n.y[a] + EYE, n.z[a], n.x[b], n.y[b] + 0.9, n.z[b]);
const lines: [number, number, number][] = [];
const hist = [0, 0, 0, 0, 0, 0]; // pairs in sight by distance: <15, 15-36, 36-60, 60-90, 90-117, >117
let pairs = 0;
const vis: Uint8Array[] = T.map(() => new Uint8Array(N));
for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) {
  const A = T[a], B = T[b];
  if (!(see(A, B) || see(B, A))) continue;
  pairs++; seesN[a]++; seesN[b]++; vis[a][b] = vis[b][a] = 1;
  const d = Math.hypot(n.x[A] - n.x[B], n.y[A] - n.y[B], n.z[A] - n.z[B]);
  hist[d < 15 ? 0 : d < 36 ? 1 : d < 60 ? 2 : d < 90 ? 3 : d < 117 ? 4 : 5]++;
  if (d > 60) { far60[a]++; far60[b]++; }
  if (d > 100) lines.push([d, A, B]);
}
const pct = [...seesN].map(v => v / N * 100).sort((p, q) => p - q), q = (p: number) => pct[Math.min(N - 1, Math.floor(p * N))];
console.log(`${w.name} (${w.w} x ${w.d}): ${N} places on a ${STEP} m grid; pairs in sight ${pairs} of ${N * (N - 1) / 2} = ${f(pairs / (N * (N - 1) / 2) * 100)}%`);
console.log(`  share of the map a place sees: mean ${f(pct.reduce((a, b) => a + b, 0) / N)}%, median ${f(q(0.5))}%, 90th centile ${f(q(0.9))}%, most ${f(pct[N - 1])}%`);
console.log(`  pairs in sight by distance: <15 m ${f(hist[0] / pairs * 100)}%, 15-36 ${f(hist[1] / pairs * 100)}%, 36-60 ${f(hist[2] / pairs * 100)}%, 60-90 ${f(hist[3] / pairs * 100)}%, 90-117 ${f(hist[4] / pairs * 100)}%, >117 (past a Rifle's reach) ${f(hist[5] / pairs * 100)}%`);
console.log(`  mean area in sight further than 60 m, from a place: ${f([...far60].reduce((a, b) => a + b, 0) / N * STEP * STEP, 0)} m2 of ${N * STEP * STEP}`);
lines.sort((p, q) => q[0] - p[0]);
const at = (i: number) => `(${f(n.x[i], 0)}, ${f(n.y[i])}, ${f(n.z[i], 0)})`;
console.log(`  lines over 100 m: ${lines.length}; longest:`);
const shown: [number, number, number][] = [];
for (const l of lines) { if (shown.length >= 12) break; if (shown.some(s => Math.hypot(n.x[s[1]] - n.x[l[1]], n.z[s[1]] - n.z[l[1]]) < 16 && Math.hypot(n.x[s[2]] - n.x[l[2]], n.z[s[2]] - n.z[l[2]]) < 16)) continue; shown.push(l); console.log(`    ${f(l[0])} m ${at(l[1])} to ${at(l[2])}`); }
const top = [...seesN.keys()].sort((p, q) => seesN[q] - seesN[p]);
console.log('  places that see most:');
const shownT: number[] = [];
for (const i of top) { if (shownT.length >= 12) break; if (shownT.some(s => Math.hypot(n.x[T[s]] - n.x[T[i]], n.z[T[s]] - n.z[T[i]]) < 12)) continue; shownT.push(i); console.log(`    ${at(T[i])} sees ${f(seesN[i] / N * 100)}% (height over the land ${f(n.y[T[i]] - lieAt(w, n.x[T[i]], n.z[T[i]]))})`); }
// Each side's way out of its base: places within 5 m of its walls. From where are they seen, how far off, and is that on the other side's half?
for (const side of [0, 1]) {
  const b = w.bases.find(q => q.side === side); if (!b) continue;
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, other = w.bases.find(q => q.side !== side)!, ox = (other.x0 + other.x1) / 2, oz = (other.z0 + other.z1) / 2;
  const out = [...T.keys()].filter(i => Math.max(b.x0 - n.x[T[i]], 0, n.x[T[i]] - b.x1) < 5 && Math.max(b.z0 - n.z[T[i]], 0, n.z[T[i]] - b.z1) < 5 && Math.abs(n.y[T[i]] - b.y0) < 1.5);
  const bands = [0, 0, 0, 0, 0], theirs = [0, 0, 0, 0, 0]; let farthest = 0, farAt = -1; const worst: [number, number][] = [];
  for (let a = 0; a < N; a++) {
    if (out.includes(a)) continue;
    const c = out.filter(o => vis[a][o]).length; if (!c) continue;
    const d = Math.hypot(n.x[T[a]] - cx, n.z[T[a]] - cz), k = d < 25 ? 0 : d < 60 ? 1 : d < 90 ? 2 : d < 117 ? 3 : 4;
    bands[k]++;
    // Nearer the other side's base than this one's.
    if (Math.hypot(n.x[T[a]] - ox, n.z[T[a]] - oz) < d) theirs[k]++;
    if (d > farthest) { farthest = d; farAt = a; }
    if (d > 40) worst.push([c / out.length, a]);
  }
  console.log(`  ${side ? 'blue' : 'red'}'s way out (${out.length} places): seen from, m2 by distance: <25 m ${bands[0] * STEP * STEP}, 25-60 ${bands[1] * STEP * STEP}, 60-90 ${bands[2] * STEP * STEP}, 90-117 ${bands[3] * STEP * STEP}, >117 ${bands[4] * STEP * STEP}; of that on the other side's half: ${theirs.map(v => v * STEP * STEP).join(', ')}; farthest ${f(farthest)} m from ${farAt >= 0 ? at(T[farAt]) : '-'}`);
  worst.sort((p, q) => q[0] - p[0]);
  const s2: number[] = [];
  for (const [c, a] of worst) { if (s2.length >= 6) break; if (s2.some(s => Math.hypot(n.x[T[s]] - n.x[T[a]], n.z[T[s]] - n.z[T[a]]) < 14)) continue; s2.push(a); console.log(`    over 40 m off and sees ${f(c * 100, 0)}% of it: ${at(T[a])}, ${f(Math.hypot(n.x[T[a]] - cx, n.z[T[a]] - cz), 0)} m away`); }
}
// The hill: from how much of the map is a place on it seen, and where the free-for-all spawns stand in the ranking of exposure.
const zone = [...T.keys()].filter(i => inZone(w.zone, n.x[T[i]], n.y[T[i]], n.z[T[i]]));
if (zone.length) console.log(`  the hill (${zone.length} places): a place on it sees ${f(zone.reduce((s, i) => s + seesN[i], 0) / zone.length / N * 100)}% of the map on average`);
const sc = w.scattered.map(s => { let best = -1, d = 9; for (let i = 0; i < N; i++) { const e = Math.hypot(n.x[T[i]] - s.x, n.z[T[i]] - s.z) + Math.abs(n.y[T[i]] - s.y); if (e < d) { d = e; best = i; } } return best < 0 ? NaN : seesN[best] / N * 100; }).filter(v => !Number.isNaN(v));
if (sc.length) console.log(`  free-for-all spawns (${sc.length}): each sees ${f(Math.min(...sc))}% to ${f(Math.max(...sc))}% of the map, mean ${f(sc.reduce((a, b) => a + b, 0) / sc.length)}%`);
writeFileSync(`/tmp/gold-rush-gulch/review-play/data/open-${id}.json`, JSON.stringify({ step: STEP, x: T.map(i => n.x[i]), y: T.map(i => n.y[i]), z: T.map(i => n.z[i]), sees: [...seesN].map(v => v / N) }));
