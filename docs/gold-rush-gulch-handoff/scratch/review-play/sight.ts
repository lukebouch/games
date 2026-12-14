// What each perch sees and what sees it, from the real collision world. node sight.ts [map]
import { writeFileSync } from 'node:fs';
import { worldOf } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/maps/index.ts';
import { buildNav, flood, nodeAt } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/nav.ts';
import { baseAt, inZone, lieAt, sees } from '/Users/lukebouch/.t3/worktrees/games/t3-6df4333a-e9bc95fd5e4a8f64/games/paintball/world.ts';
import { layerOf, regionOf } from './lib.ts';
const id = +(process.argv[2] ?? 9), w = worldOf(id), n = buildNav(w), reach = flood(n, w.spawns.map(s => nodeAt(n, s.x, s.y, s.z)));
const f = (v: number, d = 1) => v.toFixed(d), EYE = 1.65;
const whole = (v: number, k: number) => Math.abs(v / k - Math.round(v / k)) < 1e-6;
const ok = (i: number) => reach[i] && !n.off[i] && !n.low[i] && !baseAt(w, n.x[i], n.y[i], n.z[i]);
const grid = (k: number) => { const l: number[] = []; for (let i = 0; i < n.x.length; i++) if (ok(i) && whole(n.x[i], k) && whole(n.z[i], k)) l.push(i); return l; };
/** An eye at node a sees a body at node b: its head or its middle. */
const see = (a: number, b: number, eye = EYE) => sees(w, n.x[a], n.y[a] + eye, n.z[a], n.x[b], n.y[b] + 1.5, n.z[b]) || sees(w, n.x[a], n.y[a] + eye, n.z[a], n.x[b], n.y[b] + 0.9, n.z[b]);
const dist = (a: number, b: number) => Math.hypot(n.x[a] - n.x[b], n.y[a] - n.y[b], n.z[a] - n.z[b]);
const T = grid(1), area = T.length;
console.log(`${w.name}: ${T.length} places to stand on a 1 m grid (about ${T.length} m2), of ${[...reach].filter((r, i) => r && ok(i)).length} nodes`);
const zone = T.filter(i => inZone(w.zone, n.x[i], n.y[i], n.z[i]));
const exits = [0, 1].map(side => { const b = w.bases.find(q => q.side === side)!; return T.filter(i => Math.max(b.x0 - n.x[i], 0, n.x[i] - b.x1) < 5 && Math.max(b.z0 - n.z[i], 0, n.z[i] - b.z1) < 5 && Math.abs(n.y[i] - b.y0) < 1.5); });
const stands = [0, 1].map(side => { const s = w.stands.find(q => q.side === side)!; return T.filter(i => Math.hypot(n.x[i] - s.x, n.z[i] - s.z) < 2.5 && Math.abs(n.y[i] - s.y) < 1); });
console.log(`hill ${zone.length} places; base exits ${exits.map(e => e.length)}; stands ${stands.map(e => e.length)}`);

type Perch = { name: string; x0: number; x1: number; z0: number; z1: number; y0: number; y1: number };
const P = (name: string, x0: number, x1: number, z0: number, z1: number, y0: number, y1: number): Perch => ({ name, x0, x1, z0, z1, y0, y1 });
const twin = (p: Perch, name: string): Perch => ({ name, x0: -p.x1, x1: -p.x0, z0: -p.z1, z1: -p.z0, y0: p.y0, y1: p.y1 });
const west: [Perch, string][] = [
  [P('bell tower (W)', -60.6, -56.9, -1.6, 1.6, 7.2, 7.4), 'water tower (E)'],
  [P('saloon roof 6 m (W)', -26.6, -14.4, -17.1, -5.4, 5.9, 6.1), 'hotel roof 6 m (E)'],
  [P('saloon balcony 3 m (W)', -26.6, -14.4, -17.1, -5.4, 2.9, 3.1), 'hotel balcony 3 m (E)'],
  [P('barber+bank roofs 3 m (W, north row)', -54.1, -30.9, -16.1, -7.9, 2.9, 3.1), 'assay+gazette roofs 3 m (E, south row)'],
  [P('sheriff roof 3 m (W, south row)', -41.1, -30.9, 7.9, 16.1, 2.9, 3.1), 'store roof 3 m (E, north row)'],
  [P('doc roof 3 m (W, by gulch)', -25.1, -15.9, 7.9, 15.1, 2.9, 3.1), 'telegraph roof 3 m (E, by gulch)'],
  [P('livery roof 3 m (W)', -54.1, -45.9, 7.9, 14.1, 2.9, 3.1), 'smithy roof 3 m (E)'],
  [P('mesa walk NW (M1+M2)', -67.1, -9.9, -69.1, -51.9, 4.9, 5.1), 'mesa walk SE'],
  [P('falls rock (N, blue-side end)', 1.9, 31.1, -69.1, -58.9, 4.9, 5.1), 'mill rock (S, red-side end)'],
  [P('butte by plunge pool (W bank, N)', -18.1, -8.9, -47.6, -40.4, 3.9, 4.1), 'butte by mill pond (E bank, S)'],
  [P('barn hayloft 3 m (W home)', -84.1, -75.9, -31.1, -20.9, 2.9, 3.1), 'mess tent loft 3 m (E home)'],
  [P('windmill 5.3 m (W home)', -85.1, -82.9, 26.9, 30.1, 5.2, 5.4), 'claim lookout 5.3 m (E home)'],
  [P('Boot Hill knoll top (W)', -43.1, -36.9, 37.9, 42.1, 1.9, 2.1), 'mine knoll top (E)'],
];
const perches: Perch[] = [P('the hill, trestle deck', -4, 4, -4, 4, -0.5, 0.5), ...west.flatMap(([p, t]) => [p, twin(p, t)])];
const inP = (p: Perch, i: number) => n.x[i] >= p.x0 && n.x[i] <= p.x1 && n.z[i] >= p.z0 && n.z[i] <= p.z1 && n.y[i] >= p.y0 && n.y[i] <= p.y1;
const upSet = new Uint8Array(n.x.length); for (let i = 0; i < n.x.length; i++) if (reach[i] && n.y[i] - lieAt(w, n.x[i], n.z[i]) > 1.3) upSet[i] = 1;
const MOVES = ['walk', 'jump', 'drop', 'ladder', 'leap', 'lift'];
const rows: Record<string, unknown>[] = [];
for (const p of perches) {
  const own = T.filter(i => inP(p, i));
  if (!own.length) { console.log(`\n${p.name}: nowhere to stand in its box`); continue; }
  const seenBy = new Uint8Array(n.x.length), seesIt = new Uint8Array(n.x.length);
  let bestN = 0, best = own[0], sum = 0, far = 0, farAt = [0, 0], expSum = 0, expSumCrouch = 0, expBest = Infinity, expWorst = 0;
  const per: number[] = [];
  for (const a of own) {
    let c = 0, e = 0, ec = 0;
    for (const b of T) {
      if (inP(p, b)) continue;
      if (see(a, b)) { c++; seenBy[b] = 1; const d = dist(a, b); if (d > far) { far = d; farAt = [a, b]; } }
      // Someone standing at b sees the one on the perch, standing, and crouched.
      if (sees(w, n.x[b], n.y[b] + EYE, n.z[b], n.x[a], n.y[a] + 1.5, n.z[a]) || sees(w, n.x[b], n.y[b] + EYE, n.z[b], n.x[a], n.y[a] + 0.9, n.z[a])) { e++; seesIt[b] = 1; }
      if (sees(w, n.x[b], n.y[b] + EYE, n.z[b], n.x[a], n.y[a] + 1.0, n.z[a]) || sees(w, n.x[b], n.y[b] + EYE, n.z[b], n.x[a], n.y[a] + 0.6, n.z[a])) ec++;
    }
    per.push(c); sum += c; expSum += e; expSumCrouch += ec; expBest = Math.min(expBest, e); expWorst = Math.max(expWorst, e);
    if (c > bestN) { bestN = c; best = a; }
  }
  const union = T.filter(b => seenBy[b]).length, exposed = T.filter(b => seesIt[b]).length;
  const frac = (l: number[]) => l.length ? l.filter(b => seenBy[b]).length / l.length : 0;
  // What its best single place sees, by distance.
  const bands = [0, 0, 0, 0]; for (const b of T) if (!inP(p, b) && see(best, b)) { const d = dist(best, b); bands[d < 15 ? 0 : d < 36 ? 1 : d < 60 ? 2 : 3]++; }
  // Ways up: links into the high patch it belongs to, from lower down, gathered by place.
  const patch = new Set<number>(), q = [...own]; for (const i of own) patch.add(i);
  while (q.length) { const i = q.pop()!; for (let e = n.first[i]; e < n.first[i + 1]; e++) { const t = n.to[e]; if (n.kind[e] === 0 && upSet[t] && !patch.has(t)) { patch.add(t); q.push(t); } } }
  // Backwards too: nodes that walk into it.
  const ins: { x: number; z: number; kind: string }[] = [];
  for (let i = 0; i < n.x.length; i++) { if (!reach[i] || patch.has(i)) continue; for (let e = n.first[i]; e < n.first[i + 1]; e++) if (patch.has(n.to[e]) && n.kind[e] !== 4 && (n.kind[e] !== 2)) ins.push({ x: n.x[n.to[e]], z: n.z[n.to[e]], kind: MOVES[n.kind[e]] }); }
  const ways: { x: number; z: number; kinds: Set<string>; n: number }[] = [];
  for (const i of ins) { const g = ways.find(v => Math.hypot(v.x - i.x, v.z - i.z) < 4); if (g) { g.kinds.add(i.kind); g.n++; } else ways.push({ x: i.x, z: i.z, kinds: new Set([i.kind]), n: 1 }); }
  const regs: Record<string, number> = {}; if (id === 9) for (const b of T) if (seenBy[b]) { const k = regionOf(w, n.x[b], n.y[b], n.z[b]); regs[k] = (regs[k] ?? 0) + 1; }
  const row = {
    name: p.name, places: own.length, height: n.y[own[0]], unionPct: union / area * 100, bestPct: bestN / area * 100, meanPct: sum / own.length / area * 100,
    bestAt: [n.x[best], n.y[best], n.z[best]], bands, far, farFrom: [n.x[farAt[0]], n.y[farAt[0]], n.z[farAt[0]]], farTo: [n.x[farAt[1]], n.y[farAt[1]], n.z[farAt[1]]],
    hill: frac(zone) * 100, exits: exits.map(e => frac(e) * 100), stands: stands.map(e => frac(e) * 100),
    exposedPct: exposed / area * 100, exposedMeanPct: expSum / own.length / area * 100, crouchMeanPct: expSumCrouch / own.length / area * 100, exposedLeastPct: expBest / area * 100,
    ways: ways.map(v => `${[...v.kinds].join('/')} at (${f(v.x, 0)}, ${f(v.z, 0)})`), patch: patch.size, regs,
  };
  rows.push(row);
  console.log(`\n${p.name}: ${own.length} m2 at y ${f(row.height)}`);
  console.log(`  sees ${f(row.unionPct)}% of the map from all of it, ${f(row.bestPct)}% from its best place (${row.bestAt.map(v => f(v)).join(', ')}), ${f(row.meanPct)}% from a place on average; from the best place <15 m ${bands[0]}, 15-36 m ${bands[1]}, 36-60 m ${bands[2]}, >60 m ${bands[3]} m2`);
  console.log(`  longest line ${f(far)} m: (${row.farFrom.map(v => f(v)).join(', ')}) to (${row.farTo.map(v => f(v)).join(', ')})`);
  console.log(`  sees ${f(row.hill, 0)}% of the hill; red's way out ${f(row.exits[0], 0)}%, blue's ${f(row.exits[1], 0)}%; red's flag stand ${f(row.stands[0], 0)}%, blue's ${f(row.stands[1], 0)}%`);
  console.log(`  seen from ${f(row.exposedPct)}% of the map in all; a place on it from ${f(row.exposedMeanPct)}% standing, ${f(row.crouchMeanPct)}% crouched; its most hidden place from ${f(row.exposedLeastPct)}%`);
  console.log(`  ways up (${ways.length}): ${row.ways.join('; ')}`);
  if (id === 9) console.log(`  sees, m2: ${Object.entries(regs).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `${k} ${v}`).join(', ')}`);
}
writeFileSync(`/tmp/gold-rush-gulch/review-play/data/sight-${id}.json`, JSON.stringify(rows));
